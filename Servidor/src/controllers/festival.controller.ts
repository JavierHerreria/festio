import type { Request, Response } from 'express';
import { z } from 'zod';
import { logger } from '../lib/logger.js';
import {
  createFestival,
  getAllFestivales,
  getFestivalById,
  getVentasFestivales,
  getFestivalesPropios,
  updateFestival,
  cancelarFestival,
  publicarFestival,
  addArtistaAFestival,
  getArtistasDelFestival,
  removeArtistaDelFestival,
  AppError,
  type FestivalFilters,
} from '../services/festival.service.js';

const festivalSchema = z.object({
  nombre: z.string().min(3, 'El nombre debe tener al menos 3 caracteres').max(150),
  ubicacion: z.string().min(3, 'La ubicación debe tener al menos 3 caracteres').max(255),
  descripcion: z.string().optional(),
  aforo: z.number().int().positive('El aforo debe ser un número positivo'),
  fecha_ini: z.iso.datetime({ offset: true, local: true, message: 'Formato de fecha-hora inválido (ISO 8601, p. ej. 2026-08-15T18:00:00)' }),
  fecha_fin: z.iso.datetime({ offset: true, local: true, message: 'Formato de fecha-hora inválido (ISO 8601, p. ej. 2026-08-17T03:00:00)' }),
}).refine(
  (data) => new Date(data.fecha_ini) > new Date(),
  { message: 'La fecha-hora de inicio debe ser futura', path: ['fecha_ini'] }
).refine(
  (data) => new Date(data.fecha_fin) > new Date(data.fecha_ini),
  { message: 'La fecha-hora de fin debe ser posterior a la de inicio', path: ['fecha_fin'] }
);

export const obtenerFestivalPorId = async (req: Request, res: Response): Promise<void> => {
  try {
    const id_festival = Number(req.params.id);
    const festival = await getFestivalById(id_festival);
    res.status(200).json(festival);
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
    } else {
  logger.error({ error }, '[obtenerFestivalPorId]');
  res.status(500).json({ error: 'Error interno del servidor' });
}
  }
};

const ESTADOS_PUBLICOS_VALIDOS = ['ACTIVO', 'CANCELADO', 'FINALIZADO'] as const;

export const obtenerFestivales = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const search =
      typeof req.query.search === 'string' && req.query.search.trim().length > 0
        ? req.query.search.trim()
        : undefined;

    const ubicacion =
      typeof req.query.ubicacion === 'string' &&
      req.query.ubicacion.trim().length > 0
        ? req.query.ubicacion.trim()
        : undefined;

    let estado: 'ACTIVO' | 'CANCELADO' | 'FINALIZADO' | undefined;

    if (
      typeof req.query.estado === 'string' &&
      req.query.estado.trim().length > 0
    ) {
      const estadoNormalizado = req.query.estado.trim().toUpperCase();

      if (
        !ESTADOS_PUBLICOS_VALIDOS.includes(
          estadoNormalizado as (typeof ESTADOS_PUBLICOS_VALIDOS)[number]
        )
      ) {
        res.status(400).json({
          error: `Estado inválido. Valores permitidos: ${ESTADOS_PUBLICOS_VALIDOS.join(
            ', '
          )}`,
        });
        return;
      }

      estado = estadoNormalizado as 'ACTIVO' | 'CANCELADO' | 'FINALIZADO';
    }

    let fechaDesde: Date | undefined;
    let fechaHasta: Date | undefined;

    if (
      typeof req.query.fechaDesde === 'string' &&
      req.query.fechaDesde.trim().length > 0
    ) {
      fechaDesde = new Date(req.query.fechaDesde);

      if (Number.isNaN(fechaDesde.getTime())) {
        res.status(400).json({
          error: 'fechaDesde debe tener un formato de fecha válido',
        });
        return;
      }
    }

    if (
      typeof req.query.fechaHasta === 'string' &&
      req.query.fechaHasta.trim().length > 0
    ) {
      fechaHasta = new Date(req.query.fechaHasta);

      if (Number.isNaN(fechaHasta.getTime())) {
        res.status(400).json({
          error: 'fechaHasta debe tener un formato de fecha válido',
        });
        return;
      }
    }

    if (fechaDesde && fechaHasta && fechaHasta < fechaDesde) {
      res.status(400).json({
        error: 'fechaHasta debe ser posterior o igual a fechaDesde',
      });
      return;
    }

    const filters: FestivalFilters = {
  search,
  ubicacion,
  estado,
  fechaDesde,
  fechaHasta,
};

const festivales = await getAllFestivales(filters);

    res.status(200).json(festivales);
  } catch (error) {
    logger.error({ error }, '[obtenerFestivales]');
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};
export const obtenerVentasFestivales = async (req: Request, res: Response): Promise<void> => {
  try {
    const id_empresa = Number(req.usuario!.id);
    const ventas = await getVentasFestivales(id_empresa);
    res.status(200).json(ventas);
  } catch (error) {
  logger.error({ error }, '[obtenerVentasFestivales]');
  res.status(500).json({ error: 'Error interno del servidor' });
}
};

const ESTADOS_FESTIVAL_VALIDOS = ['BORRADOR', 'ACTIVO', 'CANCELADO', 'FINALIZADO'] as const;

export const obtenerFestivalesPropios = async (req: Request, res: Response): Promise<void> => {
  try {
    const id_empresa = Number(req.usuario!.id);

    let estados: string[] | undefined;
    const raw = req.query.estado;
    if (typeof raw === 'string' && raw.trim().length > 0) {
      const candidatos = raw.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
      const invalidos = candidatos.filter(
        (c) => !ESTADOS_FESTIVAL_VALIDOS.includes(c as typeof ESTADOS_FESTIVAL_VALIDOS[number])
      );
      if (invalidos.length > 0) {
        res.status(400).json({
          error: `Estados inválidos: ${invalidos.join(', ')}. Valores permitidos: ${ESTADOS_FESTIVAL_VALIDOS.join(', ')}`,
        });
        return;
      }
      estados = candidatos;
    }

    const festivales = await getFestivalesPropios(id_empresa, estados);
    res.status(200).json(festivales);
  } catch (error) {
  logger.error({ error }, '[obtenerFestivalesPropios]');
  res.status(500).json({ error: 'Error interno del servidor' });
}
};

const updateFestivalSchema = z.object({
  nombre: z.string().min(3, 'El nombre debe tener al menos 3 caracteres').max(150).optional(),
  ubicacion: z.string().min(3, 'La ubicación debe tener al menos 3 caracteres').max(255).optional(),
  descripcion: z.string().optional(),
  aforo: z.number().int().positive('El aforo debe ser un número positivo').optional(),
  fecha_ini: z.iso.datetime({ offset: true, local: true, message: 'Formato de fecha-hora inválido (ISO 8601)' }).optional(),
  fecha_fin: z.iso.datetime({ offset: true, local: true, message: 'Formato de fecha-hora inválido (ISO 8601)' }).optional(),
}).refine(
  (data) => {
    if (data.fecha_ini && data.fecha_fin) {
      return new Date(data.fecha_fin) > new Date(data.fecha_ini);
    }
    return true;
  },
  { message: 'La fecha-hora de fin debe ser posterior a la de inicio', path: ['fecha_fin'] }
);

export const modificarFestival = async (req: Request, res: Response): Promise<void> => {
  try {
    const id_festival = Number(req.params.id);
    const id_empresa = Number(req.usuario!.id);
    const validatedData = updateFestivalSchema.parse(req.body);
    const festival = await updateFestival(id_festival, id_empresa, validatedData);
    res.status(200).json(festival);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: error.flatten().fieldErrors });
    } else if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
    } else {
  logger.error({ error }, '[modificarFestival]');
  res.status(500).json({ error: 'Error interno del servidor' });
}
  }
};

export const cancelFestival = async (req: Request, res: Response): Promise<void> => {
  try {
    const id_festival = Number(req.params.id);
    const id_empresa = Number(req.usuario!.id);
    const festival = await cancelarFestival(id_festival, id_empresa);
    res.status(200).json(festival);
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
    } else {
  logger.error({ error }, '[cancelFestival]');
  res.status(500).json({ error: 'Error interno del servidor' });
}
  }
};

export const publicarFestivalController = async (req: Request, res: Response): Promise<void> => {
  try {
    const id_festival = Number(req.params.id);
    if (!Number.isInteger(id_festival) || id_festival <= 0) {
      res.status(400).json({ error: 'id de festival inválido' });
      return;
    }
    const id_empresa = Number(req.usuario!.id);
    const festival = await publicarFestival(id_festival, id_empresa);
    res.status(200).json(festival);
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
    } else {
      logger.error({ error }, '[publicarFestivalController]');
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  }
};

export const crearFestival = async (req: Request, res: Response): Promise<void> => {
  try {
    const validatedData = festivalSchema.parse(req.body);
    const id_empresa = Number(req.usuario!.id);
    const festival = await createFestival(validatedData, id_empresa);
    res.status(201).json(festival);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: error.flatten().fieldErrors });
    } else {
  logger.error({ error }, '[crearFestival]');
  res.status(500).json({ error: 'Error interno del servidor' });
}
  }
};

const addArtistaSchema = z.union([
  z.object({
    artista_id: z.number().int().positive('artista_id debe ser un entero positivo'),
  }).strict(),
  z.object({
    spotify_id: z.string().min(1, 'spotify_id es requerido'),
    nombre: z.string().min(1, 'nombre es requerido').max(255),
    imagen_url: z.string().url('imagen_url debe ser una URL válida').max(2048).optional(),
    popularidad: z.number().int().min(0).max(100).optional(),
  }).strict(),
]);

export const agregarArtistaAFestival = async (req: Request, res: Response): Promise<void> => {
  try {
    const id_festival = Number(req.params.id);
    if (!Number.isInteger(id_festival) || id_festival <= 0) {
      res.status(400).json({ error: 'id de festival inválido' });
      return;
    }
    const id_empresa = Number(req.usuario!.id);
    const payload = addArtistaSchema.parse(req.body);
    const artista = await addArtistaAFestival(id_festival, id_empresa, payload);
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
    logger.error({ error }, '[agregarArtistaAFestival]');
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

export const obtenerArtistasDeFestival = async (req: Request, res: Response): Promise<void> => {
  try {
    const id_festival = Number(req.params.id);
    if (!Number.isInteger(id_festival) || id_festival <= 0) {
      res.status(400).json({ error: 'id de festival inválido' });
      return;
    }
    const artistas = await getArtistasDelFestival(id_festival);
    res.status(200).json(artistas);
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    logger.error({ error }, '[obtenerArtistasDeFestival]');
res.status(500).json({ error: 'Error interno del servidor' });
  }
};

export const quitarArtistaDeFestival = async (req: Request, res: Response): Promise<void> => {
  try {
    const id_festival = Number(req.params.id);
    const id_artista = Number(req.params.artistaId);
    if (!Number.isInteger(id_festival) || id_festival <= 0) {
      res.status(400).json({ error: 'id de festival inválido' });
      return;
    }
    if (!Number.isInteger(id_artista) || id_artista <= 0) {
      res.status(400).json({ error: 'artistaId inválido' });
      return;
    }
    const id_empresa = Number(req.usuario!.id);
    await removeArtistaDelFestival(id_festival, id_empresa, id_artista);
    res.status(204).end();
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    logger.error({ error }, '[quitarArtistaDeFestival]');
res.status(500).json({ error: 'Error interno del servidor' });
  }
};
