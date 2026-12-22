import { Prisma, EstadoCompra, EstadoFestival } from '@prisma/client';
import prisma from '../lib/prisma.js';
import {
  chargePayment,
  refundPayment,
  type ApprovedPaymentResponse,
  type ChargePaymentResponse,
} from './payment.service.js';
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

export interface ComprarAbonoInput {
  id_tipo_abono: number;
  cantidad: number;
  cardHolder: string;
  cardNumber: string;
  expiryDate: string;
  cvv: string;
}

const toNumber = (value: Prisma.Decimal): number => Number(value.toString());

export const comprarAbono = async (
  idCliente: number,
  input: ComprarAbonoInput
) => {
  await aplicarFinalizacionLazy();
  const abono = await prisma.abono.findUnique({
    where: {
      id_tipo_abono: input.id_tipo_abono,
    },
    include: {
      festival: true,
    },
  });

  if (!abono) {
    throw new AppError(404, 'El abono indicado no existe');
  }

  if (abono.festival.estado !== EstadoFestival.ACTIVO) {
    throw new AppError(409, 'Solo se pueden comprar abonos de festivales activos');
  }

  const precioUnitario = toNumber(abono.precio);
  const compraTotal = Number((precioUnitario * input.cantidad).toFixed(2));

  // El orden importa: primero se reserva el stock y después se cobra. Así nadie
  // paga por una entrada que ya se ha llevado otro.
  const idCompra = await reservarCompra(idCliente, input, compraTotal);
  const pago = await cobrarCompra(idCompra, input, compraTotal);

  try {
    return await confirmarCompra(idCompra, input.cantidad, pago);
  } catch (error) {
    logger.error(
      { err: error, idCompra, idTransaccion: pago.transactionId },
      '[comprarAbono] Cobro aprobado, pero falló la confirmación. Se pide la devolución'
    );
    await compensarCobro(idCompra, pago);
    throw new AppError(
      500,
      'No se pudo completar la compra. Hemos solicitado la devolución del cobro.'
    );
  }
};

// Descuenta el stock y crea la compra PENDIENTE. La condición y el descuento van
// en la misma sentencia, así que dos compras a la vez no pueden llevarse la
// misma entrada.
const reservarCompra = (
  idCliente: number,
  input: ComprarAbonoInput,
  compraTotal: number
): Promise<number> =>
  prisma.$transaction(async (tx) => {
    const abonoActualizado = await tx.abono.updateMany({
      where: {
        id_tipo_abono: input.id_tipo_abono,
        stock: { gte: input.cantidad },
        festival: { estado: EstadoFestival.ACTIVO },
      },
      data: { stock: { decrement: input.cantidad } },
    });

    if (abonoActualizado.count !== 1) {
      throw new AppError(409, 'No hay stock suficiente para la cantidad solicitada');
    }

    const compra = await tx.compra.create({
      data: {
        id_cliente: idCliente,
        id_tipo_abono: input.id_tipo_abono,
        fecha: new Date(),
        cantidad: input.cantidad,
        compra_total: new Prisma.Decimal(compraTotal),
        estado: EstadoCompra.PENDIENTE,
      },
    });
    return compra.id_compra;
  });

// Cobra fuera de cualquier transacción, para no retener filas bloqueadas de la
// base de datos mientras responde la pasarela.
const cobrarCompra = async (
  idCompra: number,
  input: ComprarAbonoInput,
  compraTotal: number
): Promise<ApprovedPaymentResponse> => {
  let pago: ChargePaymentResponse;
  try {
    pago = await chargePayment({
      cardHolder: input.cardHolder,
      cardNumber: input.cardNumber,
      expiryDate: input.expiryDate,
      cvv: input.cvv,
      amount: compraTotal,
      currency: 'EUR',
    });
  } catch (error) {
    await rechazarCompra(idCompra);
    throw error;
  }

  if (pago.status === 'declined') {
    await rechazarCompra(idCompra);
    throw new AppError(402, 'La pasarela ha rechazado el pago');
  }
  return pago;
};

const confirmarCompra = (
  idCompra: number,
  cantidad: number,
  pago: ApprovedPaymentResponse
) =>
  prisma.$transaction(async (tx) => {
    await tx.compra.update({
      where: { id_compra: idCompra, estado: EstadoCompra.PENDIENTE },
      data: {
        estado: EstadoCompra.APROBADA,
        id_transaccion: pago.transactionId,
        cardlast4: pago.cardLast4,
      },
    });

    await tx.entrada.createMany({
      data: Array.from({ length: cantidad }, (_, index) => ({
        id_compra: idCompra,
        codigo_qr: `${pago.transactionId}-${index + 1}`,
        saldo: new Prisma.Decimal(0),
      })),
    });

    return tx.compra.findUniqueOrThrow({
      where: { id_compra: idCompra },
      include: {
        tipo_abono: { include: { festival: true } },
        entrada: true,
      },
    });
  });

// Pasa la compra de PENDIENTE a RECHAZADA y devuelve el stock reservado. Si esto
// falla solo se registra: quien llama ya tiene un error que comunicar.
const rechazarCompra = async (
  idCompra: number,
  datosCobro: { id_transaccion?: string; cardlast4?: string } = {}
): Promise<void> => {
  try {
    await prisma.$transaction(async (tx) => {
      const compra = await tx.compra.update({
        where: { id_compra: idCompra, estado: EstadoCompra.PENDIENTE },
        data: { estado: EstadoCompra.RECHAZADA, ...datosCobro },
      });

      await tx.abono.updateMany({
        where: { id_tipo_abono: compra.id_tipo_abono ?? -1 },
        data: { stock: { increment: compra.cantidad } },
      });
    });
  } catch (error) {
    logger.error(
      { err: error, idCompra },
      '[rechazarCompra] No se pudo liberar el stock. La compra sigue PENDIENTE'
    );
  }
};

// Devuelve un cobro que no se ha podido convertir en entradas. Si la devolución
// también falla, la compra queda PENDIENTE con su transacción para revisarla.
const compensarCobro = async (
  idCompra: number,
  pago: ApprovedPaymentResponse
): Promise<void> => {
  const datosCobro = {
    id_transaccion: pago.transactionId,
    cardlast4: pago.cardLast4,
  };

  try {
    await refundPayment(pago.transactionId);
  } catch (error) {
    logger.error(
      { err: error, idCompra, idTransaccion: pago.transactionId },
      '[compensarCobro] Falló la devolución. Hay un cobro sin entradas que revisar a mano'
    );
    try {
      await prisma.compra.update({ where: { id_compra: idCompra }, data: datosCobro });
    } catch (errorGuardado) {
      logger.error(
        { err: errorGuardado, idCompra, idTransaccion: pago.transactionId },
        '[compensarCobro] No se pudo guardar la transacción pendiente de revisar'
      );
    }
    throw new AppError(
      500,
      'No se pudo completar la compra ni devolver el cobro. Contacta con soporte.'
    );
  }

  await rechazarCompra(idCompra, datosCobro);
};

export const obtenerHistoricoAbonos = async (idCliente: number) => {
  const compras = await prisma.compra.findMany({
    where: {
      id_cliente: idCliente,
    },
    orderBy: {
      fecha: 'desc',
    },
    include: {
      tipo_abono: {
        include: {
          festival: true,
        },
      },
      entrada: true,
    },
  });

  return compras.map((c) => {
    const festival = c.tipo_abono?.festival ?? null;
    const reembolsable =
      c.estado === EstadoCompra.APROBADA &&
      festival?.estado === EstadoFestival.CANCELADO;

    return {
      id_compra: c.id_compra,
      fecha: c.fecha,
      cantidad: c.cantidad,
      compra_total: toNumber(c.compra_total),
      estado: c.estado,
      cardlast4: c.cardlast4,
      reembolsable,
      tipo_abono: c.tipo_abono
        ? {
            id_tipo_abono: c.tipo_abono.id_tipo_abono,
            tipo_abono: c.tipo_abono.tipo_abono,
            descripcion: c.tipo_abono.descripcion,
            precio: toNumber(c.tipo_abono.precio),
            festival: festival
              ? {
                  id_festival: festival.id_festival,
                  nombre: festival.nombre,
                  estado: festival.estado,
                  ubicacion: festival.ubicacion,
                  fecha_ini: festival.fecha_ini,
                  fecha_fin: festival.fecha_fin,
                }
              : null,
          }
        : null,
      entrada: c.entrada.map((e) => ({
        id_entrada: e.id_entrada,
        codigo_qr: e.codigo_qr,
        saldo: toNumber(e.saldo),
      })),
    };
  });
};
export const solicitarDevolucionAbono = async (
  idCliente: number,
  idCompra: number
) => {
  const compra = await prisma.compra.findUnique({
    where: {
      id_compra: idCompra,
    },
    include: {
      tipo_abono: {
        include: {
          festival: true,
        },
      },
      entrada: true,
    },
  });

  if (!compra) {
    throw new AppError(404, 'La compra indicada no existe');
  }

  if (compra.id_cliente !== idCliente) {
    throw new AppError(
      403,
      'No puedes solicitar la devolución de una compra que no es tuya'
    );
  }

  if (compra.estado !== EstadoCompra.APROBADA) {
    throw new AppError(409, 'Solo se pueden devolver compras aprobadas');
  }

  if (!compra.tipo_abono || !compra.tipo_abono.festival) {
    throw new AppError(409, 'La compra no tiene un abono o festival asociado');
  }

  if (compra.tipo_abono.festival.estado !== EstadoFestival.CANCELADO) {
    throw new AppError(
      409,
      'Solo se pueden devolver abonos de festivales cancelados'
    );
  }

  if (!compra.id_transaccion) {
    throw new AppError(409, 'La compra no tiene transacción asociada');
  }

  const idTipoAbono = compra.tipo_abono.id_tipo_abono;

  // Solo una petición puede reclamar la devolución: el cambio de estado exige
  // que la compra siga APROBADA. El stock se devuelve en la misma transacción,
  // así que tras el reembolso no queda nada pendiente de guardar.
  await cambiarEstadoDevolucion({
    idCompra,
    idTipoAbono,
    desde: EstadoCompra.APROBADA,
    hasta: EstadoCompra.REEMBOLSADA,
    stock: compra.cantidad,
  });

  try {
    await refundPayment(compra.id_transaccion);
  } catch (error) {
    logger.error(
      { err: error, idCompra },
      '[solicitarDevolucionAbono] Error en pasarela de devolución'
    );

    try {
      await cambiarEstadoDevolucion({
        idCompra,
        idTipoAbono,
        desde: EstadoCompra.REEMBOLSADA,
        hasta: EstadoCompra.APROBADA,
        stock: -compra.cantidad,
      });
    } catch (errorDeshacer) {
      logger.error(
        { err: errorDeshacer, idCompra, idTransaccion: compra.id_transaccion },
        '[solicitarDevolucionAbono] La compra consta como REEMBOLSADA, pero no se ha devuelto el dinero'
      );
      throw new AppError(
        500,
        'No se pudo tramitar la devolución. Contacta con soporte.'
      );
    }

    throw new AppError(
      502,
      'No se pudo tramitar la devolución con la pasarela externa. La compra no ha sido modificada.'
    );
  }

  return prisma.compra.findUniqueOrThrow({
    where: { id_compra: idCompra },
    include: {
      tipo_abono: { include: { festival: true } },
      entrada: true,
    },
  });
};

const cambiarEstadoDevolucion = ({
  idCompra,
  idTipoAbono,
  desde,
  hasta,
  stock,
}: {
  idCompra: number;
  idTipoAbono: number;
  desde: EstadoCompra;
  hasta: EstadoCompra;
  stock: number;
}): Promise<void> =>
  prisma.$transaction(async (tx) => {
    const cambio = await tx.compra.updateMany({
      where: { id_compra: idCompra, estado: desde },
      data: { estado: hasta },
    });

    if (cambio.count !== 1) {
      throw new AppError(409, 'Solo se pueden devolver compras aprobadas');
    }

    await tx.abono.update({
      where: { id_tipo_abono: idTipoAbono },
      data: { stock: { increment: stock } },
    });
  });
