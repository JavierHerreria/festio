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

  if (abono.stock < input.cantidad) {
    throw new AppError(409, 'No hay stock suficiente para la cantidad solicitada');
  }

  const precioUnitario = toNumber(abono.precio);
  const compraTotal = Number((precioUnitario * input.cantidad).toFixed(2));

  const pago = await chargePayment({
    cardHolder: input.cardHolder,
    cardNumber: input.cardNumber,
    expiryDate: input.expiryDate,
    cvv: input.cvv,
    amount: compraTotal,
    currency: 'EUR',
  });

  if (pago.status === 'declined') {
    throw new AppError(402, 'La pasarela ha rechazado el pago');
  }

  const compra = await prisma.$transaction(async (tx) => {
    const abonoActualizado = await tx.abono.updateMany({
      where: {
        id_tipo_abono: input.id_tipo_abono,
        stock: {
          gte: input.cantidad,
        },
      },
      data: {
        stock: {
          decrement: input.cantidad,
        },
      },
    });

    if (abonoActualizado.count !== 1) {
      throw new AppError(409, 'No hay stock suficiente para completar la compra');
    }

    const nuevaCompra = await tx.compra.create({
      data: {
        id_cliente: idCliente,
        id_tipo_abono: input.id_tipo_abono,
        fecha: new Date(),
        cantidad: input.cantidad,
        compra_total: new Prisma.Decimal(compraTotal),
        estado: EstadoCompra.APROBADA,
        id_transaccion: pago.transactionId,
        cardlast4: pago.cardLast4,
      },
    });

    await tx.entrada.createMany({
      data: Array.from({ length: input.cantidad }, (_, index) => ({
        id_compra: nuevaCompra.id_compra,
        codigo_qr: `${pago.transactionId}-${index + 1}`,
        saldo: new Prisma.Decimal(0),
      })),
    });

    return tx.compra.findUniqueOrThrow({
      where: {
        id_compra: nuevaCompra.id_compra,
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
  });

  return compra;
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

  try {
  await refundPayment(compra.id_transaccion);
} catch (error) {
  logger.error(
    { error },
    '[solicitarDevolucionAbono] Error en pasarela de devolución'
  );

  throw new AppError(
    502,
    'No se pudo tramitar la devolución con la pasarela externa. La compra no ha sido modificada.'
  );
}

  const idTipoAbono = compra.tipo_abono.id_tipo_abono;

  const compraReembolsada = await prisma.$transaction(async (tx) => {
    const updatedCompra = await tx.compra.update({
      where: {
        id_compra: idCompra,
      },
      data: {
        estado: EstadoCompra.REEMBOLSADA,
      },
    });

    await tx.abono.update({
      where: {
        id_tipo_abono: idTipoAbono,
      },
      data: {
        stock: {
          increment: compra.cantidad,
        },
      },
    });

    return tx.compra.findUniqueOrThrow({
      where: {
        id_compra: updatedCompra.id_compra,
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
  });

  return compraReembolsada;
};