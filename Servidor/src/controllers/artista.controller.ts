import type { Request, Response } from 'express';
import { z } from 'zod';
import { buscarArtistasEnSpotify, obtenerDetalleArtistaSpotify, crearArtistaManual, AppError } from '../services/artista.service.js';
import { logger } from '../lib/logger.js';

const buscarSchema = z.object({
  q: z.string().min(3, 'El parámetro q debe tener al menos 3 caracteres'),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'limit debe ser >= 1')
    .max(10, 'limit no puede ser mayor que 10')
    .default(10),
});

export const buscarArtistas = async (req: Request, res: Response): Promise<void> => {
  try {
    const { q, limit } = buscarSchema.parse(req.query);
    const resultados = await buscarArtistasEnSpotify(q, limit);
    res.status(200).json(resultados);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: error.flatten().fieldErrors });
      return;
    }
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    const anyErr = error as any;
    if (anyErr?.statusCode) {
      logger.error(
  {
    statusCode: anyErr.statusCode,
    message: anyErr.message,
    responseData: anyErr.responseData,
  },
  '[buscarArtistas] Error consultando la API de música'
);

res.status(502).json({
  error: 'Error consultando la API de música',
});
return;
    }
    logger.error(
  {
    message: anyErr?.message,
    code: anyErr?.code,
    cause: anyErr?.cause?.message ?? anyErr?.cause,
    stack: anyErr?.stack,
  },
  '[buscarArtistas] Error inesperado'
);

res.status(500).json({
  error: 'Error interno del servidor',
});
  }
};

const detalleSchema = z.object({
  spotifyId: z.string().min(1, 'spotifyId es requerido'),
});

export const obtenerDetalleArtista = async (req: Request, res: Response): Promise<void> => {
  try {
    const { spotifyId } = detalleSchema.parse(req.params);
    const detalle = await obtenerDetalleArtistaSpotify(spotifyId);
    res.status(200).json(detalle);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: error.flatten().fieldErrors });
      return;
    }
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    const anyErr = error as any;
    if (anyErr?.statusCode === 404) {
      res.status(404).json({ error: 'Artista no encontrado en Spotify' });
      return;
    }
    if (anyErr?.statusCode) {
      logger.error(
  {
    statusCode: anyErr.statusCode,
    message: anyErr.message,
    responseData: anyErr.responseData,
  },
  '[obtenerDetalleArtista] Error consultando la API de música'
);

res.status(502).json({
  error: 'Error consultando la API de música',
});
return;
    }
    logger.error(
  {
    message: anyErr?.message,
    code: anyErr?.code,
    cause: anyErr?.cause?.message ?? anyErr?.cause,
    stack: anyErr?.stack,
  },
  '[obtenerDetalleArtista] Error inesperado'
);

res.status(500).json({
  error: 'Error interno del servidor',
});
  }
};

const crearArtistaSchema = z.object({
  nombre: z.string().min(1, 'El nombre es requerido').max(255),
  imagen_url: z.string().url('imagen_url debe ser una URL válida').max(2048).optional(),
});

export const crearArtista = async (req: Request, res: Response): Promise<void> => {
  try {
    const data = crearArtistaSchema.parse(req.body);
    const artista = await crearArtistaManual(data);
    res.status(201).json(artista);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: error.flatten().fieldErrors });
      return;
    }
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    logger.error({ error }, '[crearArtista] Error inesperado');

res.status(500).json({
  error: 'Error interno del servidor',
});
  }
};
