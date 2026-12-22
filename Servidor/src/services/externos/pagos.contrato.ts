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

export interface RefundPaymentResponse {
  status: 'refunded';
  transactionId?: string;
  timestamp?: string;
}

export interface PasarelaPago {
  chargePayment: (input: ChargePaymentInput) => Promise<ChargePaymentResponse>;
  refundPayment: (transactionId: string) => Promise<RefundPaymentResponse>;
}
