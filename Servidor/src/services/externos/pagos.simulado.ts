import { randomUUID } from 'node:crypto';
import {
  PaymentGatewayError,
  type ChargePaymentInput,
  type ChargePaymentResponse,
  type RefundPaymentResponse,
} from './pagos.contrato.js';

/**
 * Pasarela simulada: no hace peticiones de red ni cobra nada. El resultado
 * depende solo del número de tarjeta, para poder probar cada caso. No guarda ni
 * registra el número completo ni el CVV.
 */
const TARJETA_APROBADA = '4242424242424242';
const TARJETA_SIN_SERVICIO = '4000000000000119';
// 4000000000000002 es la tarjeta de rechazo documentada, pero se rechaza
// igualmente cualquier otra que no sea una de las dos anteriores.

export const chargePayment = async (
  input: ChargePaymentInput
): Promise<ChargePaymentResponse> => {
  if (input.cardNumber === TARJETA_SIN_SERVICIO) {
    throw new PaymentGatewayError(
      503,
      'La pasarela de pago no está disponible ahora mismo. Inténtalo de nuevo en unos segundos.'
    );
  }

  if (input.cardNumber !== TARJETA_APROBADA) {
    return { status: 'declined' };
  }

  return {
    status: 'approved',
    transactionId: randomUUID(),
    amount: input.amount,
    currency: input.currency ?? 'EUR',
    cardLast4: input.cardNumber.slice(-4),
    cardHolder: input.cardHolder,
    timestamp: new Date().toISOString(),
  };
};

// Acepta cualquier identificador, incluidos los del seed (TXN-...), que no
// proceden de un cobro hecho por esta pasarela.
export const refundPayment = async (
  transactionId: string
): Promise<RefundPaymentResponse> => ({
  status: 'refunded',
  transactionId,
  timestamp: new Date().toISOString(),
});
