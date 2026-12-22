import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  comprarAbono,
  obtenerHistoricoAbonos,
  solicitarDevolucionAbono,
  AppError,
} from '../services/abono.service.js';
import { PaymentGatewayError } from '../services/payment.service.js';
import { logger } from '../lib/logger.js';


const compraAbonoSchema = z
  .object({
    id_tipo_abono: z
      .number()
      .int()
      .positive('id_tipo_abono debe ser un entero positivo'),

    cantidad: z
      .number()
      .int()
      .positive('cantidad debe ser un entero positivo'),

    cardHolder: z
      .string()
      .min(3, 'cardHolder es obligatorio')
      .max(150),

    cardNumber: z
      .string()
      .min(1, 'cardNumber codificado en Base64 es obligatorio'),

    expiryDate: z
      .string()
      .regex(/^(0[1-9]|1[0-2])\/\d{2}$/, 'expiryDate debe tener formato MM/YY'),

    cvv: z
      .string()
      .min(1, 'cvv codificado en Base64 es obligatorio'),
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
    throw new AppError(400, `${fieldName} debe venir codificado correctamente en Base64`);
  }
};

const decodeAndValidateCardData = (cardNumberBase64: string, cvvBase64: string) => {
  const cardNumber = decodeBase64Field(cardNumberBase64, 'cardNumber');
  const cvv = decodeBase64Field(cvvBase64, 'cvv');

  if (!/^\d{13,19}$/.test(cardNumber)) {
    throw new AppError(
      400,
      'El número de tarjeta decodificado debe tener entre 13 y 19 dígitos'
    );
  }

  if (!/^\d{3,4}$/.test(cvv)) {
    throw new AppError(
      400,
      'El CVV/CVC decodificado debe tener 3 o 4 dígitos'
    );
  }

  return {
    cardNumber,
    cvv,
  };
};

export const comprarAbonoController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idCliente = Number(req.usuario!.id);
    const validatedData = compraAbonoSchema.parse(req.body);

const decodedCardData = decodeAndValidateCardData(
  validatedData.cardNumber,
  validatedData.cvv
);

const compra = await comprarAbono(idCliente, {
  ...validatedData,
  cardNumber: decodedCardData.cardNumber,
  cvv: decodedCardData.cvv,
});

    res.status(201).json({
      mensaje: 'Compra realizada correctamente',
      compra,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        error: 'Datos de compra inválidos',
        detalles: error.flatten().fieldErrors,
      });
      return;
    }

    if (error instanceof AppError) {
      res.status(error.statusCode).json({
        error: error.message,
      });
      return;
    }

    if (error instanceof PaymentGatewayError) {
      res.status(error.status).json({ error: error.message });
      return;
    }

    logger.error({ err: error }, '[comprarAbonoController]');
    res.status(500).json({
      error: 'Error interno al procesar la compra',
    });
  }
};
export const obtenerHistoricoAbonosController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idCliente = Number(req.usuario!.id);

    const compras = await obtenerHistoricoAbonos(idCliente);

    res.status(200).json({
      mensaje: 'Histórico de abonos obtenido correctamente',
      compras,
    });
  } catch (error) {
    logger.error({ error }, '[obtenerHistoricoAbonosController]');
    res.status(500).json({
      error: 'Error interno al obtener el histórico de abonos',
    });
  }
};
export const solicitarDevolucionAbonoController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idCliente = Number(req.usuario!.id);
    const idCompra = Number(req.params.id);

    if (!Number.isInteger(idCompra) || idCompra <= 0) {
      res.status(400).json({
        error: 'El id de la compra debe ser un entero positivo',
      });
      return;
    }

    const compra = await solicitarDevolucionAbono(idCliente, idCompra);

    res.status(200).json({
      mensaje: 'Devolución tramitada correctamente',
      compra,
    });
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({
        error: error.message,
      });
      return;
    }

    if (
      typeof error === 'object' &&
      error !== null &&
      'statusCode' in error &&
      'message' in error
    ) {
      const appError = error as { statusCode: number; message: string };

      res.status(appError.statusCode).json({
        error: appError.message,
      });
      return;
    }

    logger.error({ error }, '[solicitarDevolucionAbonoController]');
    res.status(500).json({
      error: 'Error interno al tramitar la devolución',
    });
  }
};