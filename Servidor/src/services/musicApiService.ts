import type { AxiosRequestConfig } from 'axios';
import { obtenerModoApiExterna } from '../lib/env.js';
import * as musicaReal from './externos/musica.real.js';
import * as musicaSimulada from './externos/musica.simulada.js';

// Único punto que elige la API de música. El resto del código no sabe cuál está activa.
export const callMusicApi = async <T = any>(
  path: string,
  config: AxiosRequestConfig = {}
): Promise<{ data: T }> =>
  obtenerModoApiExterna() === 'real'
    ? musicaReal.callMusicApi<T>(path, config)
    : musicaSimulada.callMusicApi<T>(path);
