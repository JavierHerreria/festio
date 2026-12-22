import axios from 'axios';
import { logger } from '../lib/logger.js';

/**
 * API externa simulada, proporcionada por la asignatura durante el curso.
 * Las credenciales eran del grupo y no se incluyen en este repositorio, así
 * que las compras, las recargas y las devoluciones no funcionan sin configurar un servicio propio en .env.
 */
const rawBaseUrl =
  process.env.PAYMENT_API_BASE_URL ??
  process.env.MUSIC_API_BASE_URL ??
  '';

const API_BASE_URL = rawBaseUrl.replace(/\/$/, '');

const API_USERNAME =
  process.env.PAYMENT_API_USERNAME ?? process.env.MUSIC_API_USERNAME;

const API_PASSWORD =
  process.env.PAYMENT_API_PASSWORD ?? process.env.MUSIC_API_PASSWORD;

const DEFAULT_TOKEN_TTL_MS = 60 * 60 * 1000;
const EXPIRATION_SAFETY_MARGIN_MS = 60 * 1000;
const PAYMENT_API_TIMEOUT_MS = 5000;

/**
 * Error de la pasarela con status preservado para que los controllers puedan
 * mapearlo a una respuesta HTTP coherente en lugar de un 500 genérico.
 */
export class PaymentGatewayError extends Error {
  constructor(
    public status: number,
    message: string,
    public payload?: unknown
  ) {
    super(message);
  }
}

interface TokenState {
  token: string;
  expiresAt: number;
}

let tokenState: TokenState | null = null;

const isTokenValid = (): boolean => {
  if (!tokenState) return false;
  return Date.now() + EXPIRATION_SAFETY_MARGIN_MS < tokenState.expiresAt;
};

const requestNewToken = async (): Promise<TokenState> => {
  if (!API_USERNAME || !API_PASSWORD) {
    throw new Error('Faltan credenciales para la pasarela de pago');
  }

  const response = await axios.post(
    `${API_BASE_URL}/auth/login`,
    {
      username: API_USERNAME,
      password: API_PASSWORD,
    },
    {
      headers: { 'Content-Type': 'application/json' },
      validateStatus: () => true,
      timeout: PAYMENT_API_TIMEOUT_MS,
    }
  );

  if (response.status < 200 || response.status >= 300) {
    throw new Error('No se pudo autenticar contra la pasarela de pago');
  }

  const data = response.data ?? {};
  const accessToken: string | undefined =
    data.access_token ?? data.accessToken ?? data.token;

  if (!accessToken) {
    throw new Error('La pasarela no devolvió access_token');
  }

  const expiresInSec: number | undefined = data.expires_in ?? data.expiresIn;

  return {
    token: accessToken,
    expiresAt:
      Date.now() +
      (typeof expiresInSec === 'number'
        ? expiresInSec * 1000
        : DEFAULT_TOKEN_TTL_MS),
  };
};

const getPaymentToken = async (): Promise<string> => {
  if (isTokenValid()) {
    return tokenState!.token;
  }

  tokenState = await requestNewToken();
  return tokenState.token;
};

const invalidateToken = (): void => {
  tokenState = null;
};

export interface ChargePaymentInput {
  cardHolder: string;
  cardNumber: string;
  expiryDate: string;
  cvv: string;
  amount: number;
  currency?: string;
}

export interface ApprovedPaymentResponse {
  status: 'approved';
  transactionId: string;
  amount: number;
  currency: string;
  cardLast4: string;
  cardHolder: string;
  timestamp: string;
}

export interface DeclinedPaymentResponse {
  status: 'declined';
}

export type ChargePaymentResponse =
  | ApprovedPaymentResponse
  | DeclinedPaymentResponse;

const postCharge = async (input: ChargePaymentInput, token: string) =>
  axios.post(
    `${API_BASE_URL}/payments/charge`,
    {
      cardHolder: input.cardHolder,
      cardNumber: input.cardNumber,
      expiryDate: input.expiryDate,
      cvv: input.cvv,
      amount: input.amount,
      currency: input.currency ?? 'EUR',
    },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      timeout: PAYMENT_API_TIMEOUT_MS,
      validateStatus: () => true,
    }
  );

// Mapea un status no-2xx de la pasarela al status HTTP y mensaje que vamos
// a propagar al cliente. La pasarela puede devolver 422/429/503/504 como
// "gateway errors" aleatorios (~15% de las requests, según su doc).
const mapearErrorPasarela = (status: number, data: unknown): PaymentGatewayError => {
  if (status === 429) {
    return new PaymentGatewayError(429, 'La pasarela está saturada. Inténtalo en unos segundos.', data);
  }
  if (status === 422) {
    return new PaymentGatewayError(422, 'La pasarela ha bloqueado la operación por sospecha de fraude.', data);
  }
  if (status === 503 || status === 504) {
    return new PaymentGatewayError(
      503,
      'La pasarela de pago no está disponible ahora mismo. Inténtalo de nuevo en unos segundos.',
      data,
    );
  }
  return new PaymentGatewayError(
    502,
    `La pasarela de pago respondió con status ${status}.`,
    data,
  );
};

export const chargePayment = async (
  input: ChargePaymentInput
): Promise<ChargePaymentResponse> => {
  let token = await getPaymentToken();
  let response = await postCharge(input, token);

  // 401 → token cacheado expirado: lo invalidamos y reintentamos una sola vez.
  if (response.status === 401) {
    invalidateToken();
    token = await getPaymentToken();
    response = await postCharge(input, token);
  }

  if (response.status >= 200 && response.status < 300) {
    const data = response.data as ChargePaymentResponse;
    if (data.status !== 'approved' && data.status !== 'declined') {
      throw new PaymentGatewayError(
        502,
        'Respuesta inesperada de la pasarela de pago',
        response.data,
      );
    }
    return data;
  }

  logger.warn(
    { status: response.status, data: response.data },
    '[payment.service] La pasarela respondió con error en /payments/charge',
  );
  throw mapearErrorPasarela(response.status, response.data);
};
export interface RefundPaymentResponse {
  status: 'refunded';
  transactionId?: string;
  timestamp?: string;
}

export const refundPayment = async (
  transactionId: string
): Promise<RefundPaymentResponse> => {
  const token = await getPaymentToken();

  let response = await axios.post(
    `${API_BASE_URL}/payments/refund/${transactionId}`,
    {},
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      timeout: PAYMENT_API_TIMEOUT_MS,
      validateStatus: () => true,
    }
  );

  if (response.status === 401) {
    invalidateToken();
    const newToken = await getPaymentToken();

    response = await axios.post(
      `${API_BASE_URL}/payments/refund/${transactionId}`,
      {},
      {
        headers: {
          Authorization: `Bearer ${newToken}`,
          'Content-Type': 'application/json',
        },
        timeout: PAYMENT_API_TIMEOUT_MS,
        validateStatus: () => true,
      }
    );
  }

  if (response.status < 200 || response.status >= 300) {
  logger.error(
    {
      status: response.status,
      data: response.data,
    },
    '[payment.service] Error autenticando contra la pasarela'
  );

  throw new Error('No se pudo autenticar contra la pasarela de pago');
}

  const data = response.data as RefundPaymentResponse;

  if (data.status !== 'refunded') {
    throw new Error('Respuesta inesperada de la pasarela al solicitar devolución');
  }

  return data;
};