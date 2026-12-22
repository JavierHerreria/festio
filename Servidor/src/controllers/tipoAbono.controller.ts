import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  crearTipoAbono,
  listarTiposAbono,
  actualizarTipoAbono,
  eliminarTipoAbono,
  AppError,
} from '../services/tipoAbono.service.js';
import { logger } from '../lib/logger.js';

const crearSchema = z
  .object({
    tipo_abono: z.string().min(1).max(100),
    descripcion: z.string().max(500).optional(),
    precio: z.number().positive('El precio debe ser positivo'),
    stock: z.number().int().nonnegative('El stock debe ser >= 0'),
  })
  .strict();

const actualizarSchema = z
  .object({
    tipo_abono: z.string().min(1).max(100).optional(),
    descripcion: z.string().max(500).optional(),
    precio: z.number().positive('El precio debe ser positivo').optional(),
    stock: z.number().int().nonnegative('El stock debe ser >= 0').optional(),
  })
  .strict();

const parseIdParam = (
  raw: unknown,
  nombre: string,
  res: Response
): number | null => {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    res.status(400).json({ error: `${nombre} inválido` });
    return null;
  }
  return n;
};

const handleErr = (error: unknown, res: Response, ctx: string): void => {
  if (error instanceof z.ZodError) {
    res.status(400).json({ error: error.flatten().fieldErrors });
    return;
  }
  if (error instanceof AppError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }
  logger.error({ error }, `[${ctx}]`);
  res.status(500).json({ error: 'Error interno del servidor' });
};

export const crearTipoAbonoController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id_festival = parseIdParam(req.params.id, 'id_festival', res);
    if (id_festival === null) return;

    const data = crearSchema.parse(req.body);
    const id_empresa = Number(req.usuario!.id);

    const abono = await crearTipoAbono(id_empresa, id_festival, data);
    res.status(201).json(abono);
  } catch (error) {
    handleErr(error, res, 'crearTipoAbonoController');
  }
};

export const listarTiposAbonoController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id_festival = parseIdParam(req.params.id, 'id_festival', res);
    if (id_festival === null) return;

    const id_empresa = Number(req.usuario!.id);
    const abonos = await listarTiposAbono(id_empresa, id_festival);
    res.status(200).json(abonos);
  } catch (error) {
    handleErr(error, res, 'listarTiposAbonoController');
  }
};

export const actualizarTipoAbonoController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id_tipo_abono = parseIdParam(req.params.idAbono, 'idAbono', res);
    if (id_tipo_abono === null) return;

    const data = actualizarSchema.parse(req.body);
    const id_empresa = Number(req.usuario!.id);

    const abono = await actualizarTipoAbono(id_empresa, id_tipo_abono, data);
    res.status(200).json(abono);
  } catch (error) {
    handleErr(error, res, 'actualizarTipoAbonoController');
  }
};

export const eliminarTipoAbonoController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id_tipo_abono = parseIdParam(req.params.idAbono, 'idAbono', res);
    if (id_tipo_abono === null) return;

    const id_empresa = Number(req.usuario!.id);
    await eliminarTipoAbono(id_empresa, id_tipo_abono);
    res.status(204).end();
  } catch (error) {
    handleErr(error, res, 'eliminarTipoAbonoController');
  }
};
