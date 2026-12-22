import { Prisma, EstadoCompra, EstadoFestival } from '@prisma/client';
import prisma from '../lib/prisma.js';

export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string
  ) {
    super(message);
  }
}

const ESTADOS_GESTION_PERMITIDOS: EstadoFestival[] = [
  EstadoFestival.BORRADOR,
  EstadoFestival.ACTIVO,
];

export interface CrearTipoAbonoInput {
  tipo_abono: string;
  descripcion?: string | undefined;
  precio: number;
  stock: number;
}

export interface ActualizarTipoAbonoInput {
  tipo_abono?: string | undefined;
  descripcion?: string | undefined;
  precio?: number | undefined;
  stock?: number | undefined;
}

const toNumber = (value: Prisma.Decimal): number => Number(value.toString());

// Compras que ocupan aforo: las vendidas y las reservadas mientras se cobran.
const abonosConCompras = {
  include: {
    compra: {
      where: { estado: { in: [EstadoCompra.APROBADA, EstadoCompra.PENDIENTE] } },
      select: { cantidad: true },
    },
  },
};

// El stock guardado son las unidades que quedan, así que al aforo hay que
// restarle también las ya vendidas, incluidas las del abono que se edita.
const stockMaximoDisponible = (
  aforo: number,
  abonos: { stock: number; id_tipo_abono: number; compra: { cantidad: number }[] }[],
  idExcluido?: number
): number => {
  const ocupado = abonos.reduce((sum, a) => {
    const vendidas = a.compra.reduce((s, c) => s + c.cantidad, 0);
    return sum + vendidas + (a.id_tipo_abono === idExcluido ? 0 : a.stock);
  }, 0);
  return Math.max(0, aforo - ocupado);
};

const cargarFestivalGestionable = async (
  id_festival: number,
  id_empresa: number
) => {
  const festival = await prisma.festival.findUnique({
    where: { id_festival },
    include: { abono: abonosConCompras },
  });

  if (!festival) throw new AppError(404, 'Festival no encontrado');
  if (festival.id_empresa !== id_empresa) {
    throw new AppError(403, 'El festival no pertenece a tu empresa');
  }
  if (!ESTADOS_GESTION_PERMITIDOS.includes(festival.estado)) {
    throw new AppError(
      409,
      'Solo se pueden gestionar abonos de festivales en BORRADOR o ACTIVO'
    );
  }

  return festival;
};

export const crearTipoAbono = async (
  id_empresa: number,
  id_festival: number,
  input: CrearTipoAbonoInput
) => {
  const festival = await cargarFestivalGestionable(id_festival, id_empresa);

  const maximo = stockMaximoDisponible(festival.aforo, festival.abono);
  if (input.stock > maximo) {
    throw new AppError(
      409,
      `Ese stock supera el aforo, el stock máximo actual es ${maximo}`
    );
  }

  const creado = await prisma.abono.create({
    data: {
      id_festival,
      tipo_abono: input.tipo_abono,
      descripcion: input.descripcion ?? 'Acceso al evento',
      precio: new Prisma.Decimal(input.precio),
      stock: input.stock,
    },
  });

  return { ...creado, precio: toNumber(creado.precio) };
};

export const listarTiposAbono = async (
  id_empresa: number,
  id_festival: number
) => {
  const festival = await prisma.festival.findUnique({
    where: { id_festival },
  });

  if (!festival) throw new AppError(404, 'Festival no encontrado');
  if (festival.id_empresa !== id_empresa) {
    throw new AppError(403, 'El festival no pertenece a tu empresa');
  }

  const abonos = await prisma.abono.findMany({
    where: { id_festival },
    orderBy: { id_tipo_abono: 'asc' },
  });

  return abonos.map((a) => ({ ...a, precio: toNumber(a.precio) }));
};

export const actualizarTipoAbono = async (
  id_empresa: number,
  id_tipo_abono: number,
  input: ActualizarTipoAbonoInput
) => {
  const abono = await prisma.abono.findUnique({
    where: { id_tipo_abono },
    include: {
      festival: { include: { abono: abonosConCompras } },
    },
  });

  if (!abono) throw new AppError(404, 'Tipo de abono no encontrado');
  if (abono.festival.id_empresa !== id_empresa) {
    throw new AppError(403, 'El abono no pertenece a tu empresa');
  }
  if (!ESTADOS_GESTION_PERMITIDOS.includes(abono.festival.estado)) {
    throw new AppError(
      409,
      'Solo se pueden gestionar abonos de festivales en BORRADOR o ACTIVO'
    );
  }

  if (input.stock !== undefined) {
    const maximo = stockMaximoDisponible(
      abono.festival.aforo,
      abono.festival.abono,
      id_tipo_abono
    );
    if (input.stock > maximo) {
      throw new AppError(
        409,
        `Ese stock supera el aforo, el stock máximo actual es ${maximo}`
      );
    }
  }

  const actualizado = await prisma.abono.update({
    where: { id_tipo_abono },
    data: {
      ...(input.tipo_abono !== undefined && { tipo_abono: input.tipo_abono }),
      ...(input.descripcion !== undefined && { descripcion: input.descripcion }),
      ...(input.precio !== undefined && {
        precio: new Prisma.Decimal(input.precio),
      }),
      ...(input.stock !== undefined && { stock: input.stock }),
    },
  });

  return { ...actualizado, precio: toNumber(actualizado.precio) };
};

export const eliminarTipoAbono = async (
  id_empresa: number,
  id_tipo_abono: number
) => {
  const abono = await prisma.abono.findUnique({
    where: { id_tipo_abono },
    include: {
      festival: true,
      // Una compra rechazada no es una venta y no impide borrar el tipo de abono.
      compra: {
        where: { estado: { not: EstadoCompra.RECHAZADA } },
        select: { id_compra: true },
      },
    },
  });

  if (!abono) throw new AppError(404, 'Tipo de abono no encontrado');
  if (abono.festival.id_empresa !== id_empresa) {
    throw new AppError(403, 'El abono no pertenece a tu empresa');
  }
  if (!ESTADOS_GESTION_PERMITIDOS.includes(abono.festival.estado)) {
    throw new AppError(
      409,
      'Solo se pueden gestionar abonos de festivales en BORRADOR o ACTIVO'
    );
  }
  if (abono.compra.length > 0) {
    throw new AppError(
      409,
      'No se puede eliminar un tipo de abono con compras asociadas'
    );
  }

  await prisma.abono.delete({ where: { id_tipo_abono } });
};
