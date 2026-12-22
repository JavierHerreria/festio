import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  consultarSaldoPorQr,
  recargarSaldoPorQr,
  AppError,
} from '../services/entrada.service.js';
import { PaymentGatewayError } from '../services/payment.service.js';
import { logger } from '../lib/logger.js';

const recargaSchema = z
  .object({
    monto: z.number().positive('El monto debe ser positivo'),
    cardHolder: z.string().min(3, 'cardHolder es obligatorio').max(150),
    cardNumber: z.string().min(1, 'cardNumber codificado en Base64 es obligatorio'),
    expiryDate: z
      .string()
      .regex(/^(0[1-9]|1[0-2])\/\d{2}$/, 'expiryDate debe tener formato MM/YY'),
    cvv: z.string().min(1, 'cvv codificado en Base64 es obligatorio'),
  })
  .strict();

const decodeBase64Field = (value: string, fieldName: string): string => {
  try {
    const decoded = Buffer.from(value, 'base64').toString('utf8').trim();
    const reencoded = Buffer.from(decoded, 'utf8').toString('base64');

    if (reencoded.replace(/=+$/, '') !== value.replace(/=+$/, '')) {
      throw new Error('Base64 inválido');
    }

    return decoded;
  } catch {
    throw new AppError(
      400,
      `${fieldName} debe venir codificado correctamente en Base64`
    );
  }
};

const decodeAndValidateCardData = (cardNumberB64: string, cvvB64: string) => {
  const cardNumber = decodeBase64Field(cardNumberB64, 'cardNumber');
  const cvv = decodeBase64Field(cvvB64, 'cvv');

  if (!/^\d{13,19}$/.test(cardNumber)) {
    throw new AppError(
      400,
      'El número de tarjeta decodificado debe tener entre 13 y 19 dígitos'
    );
  }
  if (!/^\d{3,4}$/.test(cvv)) {
    throw new AppError(400, 'El CVV/CVC decodificado debe tener 3 o 4 dígitos');
  }

  return { cardNumber, cvv };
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
  if (error instanceof PaymentGatewayError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  logger.error({ err: error }, `[${ctx}]`);
  res.status(500).json({ error: 'Error interno del servidor' });
};

const extraerCodigoQr = (raw: unknown): string | null => {
  const valor = Array.isArray(raw) ? raw[0] : raw;
  if (typeof valor !== 'string' || valor.trim().length === 0) return null;
  return valor;
};

export const consultarSaldoController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const codigo = extraerCodigoQr(req.params.codigo);
    if (codigo === null) {
      res.status(400).json({ error: 'codigo de QR requerido' });
      return;
    }

    const id_cliente = Number(req.usuario!.id);
    const data = await consultarSaldoPorQr(codigo, id_cliente);
    res.status(200).json(data);
  } catch (error) {
    handleErr(error, res, 'consultarSaldoController');
  }
};

export const recargarSaldoController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const codigo = extraerCodigoQr(req.params.codigo);
    if (codigo === null) {
      res.status(400).json({ error: 'codigo de QR requerido' });
      return;
    }

    const id_cliente = Number(req.usuario!.id);
    const validated = recargaSchema.parse(req.body);
    const decoded = decodeAndValidateCardData(
      validated.cardNumber,
      validated.cvv
    );

    const data = await recargarSaldoPorQr(codigo, id_cliente, {
      monto: validated.monto,
      cardHolder: validated.cardHolder,
      expiryDate: validated.expiryDate,
      cardNumber: decoded.cardNumber,
      cvv: decoded.cvv,
    });

    res.status(200).json({
      mensaje: 'Saldo recargado correctamente',
      ...data,
    });
  } catch (error) {
    handleErr(error, res, 'recargarSaldoController');
  }
};
