import axios from 'axios';
import type { AxiosRequestConfig, AxiosResponse } from 'axios';
import { logger } from '../lib/logger.js';

/**
 * API externa simulada, proporcionada por la asignatura durante el curso.
 * Las credenciales eran del grupo y no se incluyen en este repositorio, así
 * que la búsqueda y el detalle de artistas no funcionan sin configurar un servicio propio en .env.
 */
const API_BASE_URL = process.env.MUSIC_API_BASE_URL ?? '';
const API_USERNAME = process.env.MUSIC_API_USERNAME;
const API_PASSWORD = process.env.MUSIC_API_PASSWORD;

if (!API_USERNAME || !API_PASSWORD) {
  throw new Error('Faltan variables de entorno MUSIC_API_USERNAME / MUSIC_API_PASSWORD');
}

// Margen de seguridad para considerar el token expirado antes de tiempo (60s)
const EXPIRATION_SAFETY_MARGIN_MS = 60 * 1000;
// TTL por defecto si la respuesta de login no incluye expires_in (1 hora)
const DEFAULT_TOKEN_TTL_MS = 60 * 60 * 1000;
const MUSIC_API_TIMEOUT_MS = 5000;

interface TokenState {
  token: string;
  expiresAt: number; // epoch ms
}

let tokenState: TokenState | null = null;

const isTokenValid = (): boolean => {
  if (!tokenState) return false;
  return Date.now() + EXPIRATION_SAFETY_MARGIN_MS < tokenState.expiresAt;
};

const requestNewToken = async (): Promise<TokenState> => {
  const response = await axios.post(
    `${API_BASE_URL}/auth/login`,
    { username: API_USERNAME, password: API_PASSWORD },
    { headers: { 'Content-Type': 'application/json' }, 
    timeout: MUSIC_API_TIMEOUT_MS }
  );

  const data = response.data ?? {};
  const accessToken: string | undefined = data.access_token ?? data.accessToken ?? data.token;
  if (!accessToken) {
    throw new Error('La API externa no devolvió access_token en /auth/login');
  }

  const expiresInSec: number | undefined = data.expires_in ?? data.expiresIn;
  const ttlMs = typeof expiresInSec === 'number' ? expiresInSec * 1000 : DEFAULT_TOKEN_TTL_MS;

  return {
    token: accessToken,
    expiresAt: Date.now() + ttlMs,
  };
};

export const getToken = async (): Promise<string> => {
  if (isTokenValid()) {
    return tokenState!.token;
  }
  tokenState = await requestNewToken();
  return tokenState.token;
};

const invalidateToken = (): void => {
  tokenState = null;
};

export const callMusicApi = async <T = any>(
  path: string,
  config: AxiosRequestConfig = {}
): Promise<AxiosResponse<T>> => {
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;

  const buildConfig = async (): Promise<AxiosRequestConfig> => {
    const token = await getToken();
    return {
      ...config,
      url,
      method: config.method ?? 'GET',
      headers: {
        ...(config.headers ?? {}),
        Authorization: `Bearer ${token}`,
      },
      // No tiramos excepción automáticamente para gestionar 401 nosotros
      validateStatus: () => true,
      timeout: MUSIC_API_TIMEOUT_MS,
    };
  };

  let response = await axios.request<T>(await buildConfig());

  if (response.status === 401) {
    invalidateToken();
    response = await axios.request<T>(await buildConfig());
  }

  if (response.status < 200 || response.status >= 300) {
  logger.error(
    {
      status: response.status,
      url,
      responseData: response.data,
    },
    '[musicApiService] Error en API musical externa'
  );

  const err: any = new Error(
    `Music API ${response.status} en ${url}: ${JSON.stringify(response.data)}`
  );
  err.statusCode = response.status;
  err.responseData = response.data;
  throw err;
}

  return response;
};
