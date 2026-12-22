import { obtenerModoApiExterna } from '../lib/env.js';
import type { PasarelaPago } from './externos/pagos.contrato.js';
import * as pagosReales from './externos/pagos.real.js';
import * as pagosSimulados from './externos/pagos.simulado.js';

export * from './externos/pagos.contrato.js';

// Único punto que elige la pasarela. El resto del código no sabe cuál está activa.
const pasarela = (): PasarelaPago =>
  obtenerModoApiExterna() === 'real' ? pagosReales : pagosSimulados;

export const chargePayment: PasarelaPago['chargePayment'] = (input) =>
  pasarela().chargePayment(input);

export const refundPayment: PasarelaPago['refundPayment'] = (transactionId) =>
  pasarela().refundPayment(transactionId);
