import { Prisma, EstadoCompra, EstadoFestival } from '@prisma/client';
import prisma from '../lib/prisma.js';
import { chargePayment, refundPayment } from './payment.service.js';
import { aplicarFinalizacionLazy } from './festival.service.js';
import { logger } from '../lib/logger.js';

export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string
  ) {
    super(message);
  }
}

const toNumber = (v: Prisma.Decimal): number => Number(v.toString());

const cargarEntradaPorQr = async (codigo_qr: string, id_cliente: number) => {
  const entrada = await prisma.entrada.findUnique({
    where: { codigo_qr },
    include: {
      compra: {
        include: {
          tipo_abono: { include: { festival: true } },
        },
      },
    },
  });

  if (!entrada) throw new AppError(404, 'Entrada no encontrada');
  if (entrada.compra.id_cliente !== id_cliente) {
    throw new AppError(403, 'Esta entrada no pertenece a tu cuenta');
  }

  return entrada;
};

export const consultarSaldoPorQr = async (
  codigo_qr: string,
  id_cliente: number
) => {
  const entrada = await cargarEntradaPorQr(codigo_qr, id_cliente);

  return {
    id_entrada: entrada.id_entrada,
    codigo_qr: entrada.codigo_qr,
    saldo: toNumber(entrada.saldo),
  };
};

export interface RecargaInput {
  monto: number;
  cardHolder: string;
  cardNumber: string;
  expiryDate: string;
  cvv: string;
}

export const recargarSaldoPorQr = async (
  codigo_qr: string,
  id_cliente: number,
  input: RecargaInput
) => {
  await aplicarFinalizacionLazy();
  const entrada = await cargarEntradaPorQr(codigo_qr, id_cliente);

  if (entrada.compra.estado === EstadoCompra.REEMBOLSADA) {
    throw new AppError(
      409,
      'No se puede recargar saldo de una entrada reembolsada'
    );
  }

  const festival = entrada.compra.tipo_abono?.festival;
  if (!festival) {
    throw new AppError(409, 'La entrada no tiene festival asociado');
  }
  if (
    festival.estado === EstadoFestival.CANCELADO ||
    festival.estado === EstadoFestival.FINALIZADO
  ) {
    throw new AppError(
      409,
      'No se puede recargar saldo de un festival cancelado o finalizado'
    );
  }

  const pago = await chargePayment({
    cardHolder: input.cardHolder,
    cardNumber: input.cardNumber,
    expiryDate: input.expiryDate,
    cvv: input.cvv,
    amount: input.monto,
    currency: 'EUR',
  });

  if (pago.status === 'declined') {
    throw new AppError(402, 'La pasarela ha rechazado el pago');
  }

  let actualizada;
  try {
    actualizada = await prisma.entrada.update({
      where: { id_entrada: entrada.id_entrada },
      data: {
        saldo: { increment: new Prisma.Decimal(input.monto) },
      },
    });
  } catch (error) {
    logger.error(
      { err: error, idEntrada: entrada.id_entrada, idTransaccion: pago.transactionId },
      '[recargarSaldoPorQr] Cobro aprobado, pero falló la recarga. Se pide la devolución'
    );
    await devolverRecarga(entrada.id_entrada, pago.transactionId);
    throw new AppError(
      500,
      'No se pudo recargar el saldo. Hemos solicitado la devolución del cobro.'
    );
  }

  return {
    id_entrada: actualizada.id_entrada,
    codigo_qr: actualizada.codigo_qr,
    saldo: toNumber(actualizada.saldo),
    recargado: input.monto,
    cardlast4: pago.cardLast4,
  };
};

const devolverRecarga = async (
  idEntrada: number,
  idTransaccion: string
): Promise<void> => {
  try {
    await refundPayment(idTransaccion);
  } catch (error) {
    logger.error(
      { err: error, idEntrada, idTransaccion },
      '[devolverRecarga] Falló la devolución. Hay un cobro sin saldo que revisar a mano'
    );
    throw new AppError(
      500,
      'No se pudo recargar el saldo ni devolver el cobro. Contacta con soporte.'
    );
  }
};
