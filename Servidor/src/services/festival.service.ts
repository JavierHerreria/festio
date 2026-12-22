import prisma from '../lib/prisma.js';
import { toApiArtista, type ArtistaApi } from './artista.service.js';
import { callMusicApi } from './musicApiService.js';
import { logger } from '../lib/logger.js';


export class AppError extends Error {
  statusCode: number;
  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
  }
}

interface CreateFestivalData {
  nombre: string;
  ubicacion: string;
  descripcion?: string | undefined;
  aforo: number;
  fecha_ini: string;
  fecha_fin: string;
}

/**
 * Marca como FINALIZADO los festivales en estado ACTIVO cuya fecha_fin ya haya
 * pasado. BORRADOR y CANCELADO no cambian de estado automáticamente.
 */
export const aplicarFinalizacionLazy = async (): Promise<void> => {
  await prisma.festival.updateMany({
    where: {
      estado: 'ACTIVO',
      fecha_fin: { lt: new Date() },
    },
    data: { estado: 'FINALIZADO' },
  });
};

export const getVentasFestivales = async (id_empresa: number) => {
  await aplicarFinalizacionLazy();
  const festivales = await prisma.festival.findMany({
    where: {
      id_empresa,
      estado: { not: 'BORRADOR' },
    },
    include: {
      abono: {
        include: {
          compra: {
            where: { estado: { in: ['APROBADA', 'REEMBOLSADA'] } },
            include: { entrada: true },
          },
        },
      },
    },
    orderBy: { fecha_ini: 'asc' },
  });

  const festivalesData = festivales.map((festival) => {
    const abonos = festival.abono.map((abono) => {
      const comprasAprobadas = abono.compra.filter((c) => c.estado === 'APROBADA');
      const comprasReembolsadas = abono.compra.filter((c) => c.estado === 'REEMBOLSADA');

      const abonosVendidos = comprasAprobadas.reduce((sum, c) => sum + c.cantidad, 0);
      const abonosReembolsados = comprasReembolsadas.reduce((sum, c) => sum + c.cantidad, 0);
      const recaudado = comprasAprobadas.reduce((sum, c) => sum + Number(c.compra_total), 0);
      const reembolsado = comprasReembolsadas.reduce((sum, c) => sum + Number(c.compra_total), 0);
      const entradasGeneradas = comprasAprobadas.reduce((sum, c) => sum + c.entrada.length, 0);

      const vendidosBrutos = abonosVendidos + abonosReembolsados;
      // abono.stock son las unidades que quedan: ya tiene descontadas las ventas
      // y sumadas las devoluciones.
      const restantesNetos = abono.stock;
      const restantesBrutos = Math.max(0, abono.stock - abonosReembolsados);

      return {
        id_tipo_abono: abono.id_tipo_abono,
        tipo_abono: abono.tipo_abono,
        precio: Number(abono.precio),
        stockBruto: `${vendidosBrutos}/${restantesBrutos}`,
        stockNeto: `${abonosVendidos}/${restantesNetos}`,
        abonosVendidos,
        abonosReembolsados,
        recaudado,
        reembolsado,
        entradasGeneradas,
      };
    });

    const totalAbonosVendidos = abonos.reduce((sum, a) => sum + a.abonosVendidos, 0);
    const totalAbonosReembolsados = abonos.reduce((sum, a) => sum + a.abonosReembolsados, 0);
    const totalRecaudado = abonos.reduce((sum, a) => sum + a.recaudado, 0);
    const totalReembolsado = abonos.reduce((sum, a) => sum + a.reembolsado, 0);
    const totalBruto = totalRecaudado + totalReembolsado;
    const totalEntradasGeneradas = abonos.reduce((sum, a) => sum + a.entradasGeneradas, 0);
    const porcentajeOcupacion =
      festival.aforo > 0
        ? Math.round((totalAbonosVendidos / festival.aforo) * 10000) / 100
        : 0;

    return {
      id_festival: festival.id_festival,
      nombre: festival.nombre,
      estado: festival.estado,
      fecha_ini: festival.fecha_ini,
      fecha_fin: festival.fecha_fin,
      aforo: festival.aforo,
      porcentajeOcupacion,
      totalBruto,
      totalReembolsado,
      totalRecaudado,
      totalAbonosVendidos,
      totalAbonosReembolsados,
      totalEntradasGeneradas,
      abonos,
    };
  });

  const resumenGlobal = {
    totalBruto: festivalesData.reduce((sum, f) => sum + f.totalBruto, 0),
    totalReembolsado: festivalesData.reduce((sum, f) => sum + f.totalReembolsado, 0),
    totalRecaudado: festivalesData.reduce((sum, f) => sum + f.totalRecaudado, 0),
    totalAbonosVendidos: festivalesData.reduce((sum, f) => sum + f.totalAbonosVendidos, 0),
    totalAbonosReembolsados: festivalesData.reduce((sum, f) => sum + f.totalAbonosReembolsados, 0),
    totalEntradasGeneradas: festivalesData.reduce((sum, f) => sum + f.totalEntradasGeneradas, 0),
  };

  return { resumenGlobal, festivales: festivalesData };
};

export const getFestivalById = async (id_festival: number) => {
  await aplicarFinalizacionLazy();
  const festival = await prisma.festival.findUnique({
    where: { id_festival },
    include: {
      abono: {
        select: {
          id_tipo_abono: true,
          tipo_abono: true,
          descripcion: true,
          precio: true,
          stock: true,
        },
      },
      festival_artista: {
        include: { artista: true },
        orderBy: { id_artista: 'asc' },
      },
    },
  });
  if (!festival) throw new AppError('Festival no encontrado', 404);
  if (festival.estado === 'BORRADOR') throw new AppError('Festival no encontrado', 404);

  const { festival_artista, abono, ...rest } = festival;
  return {
    ...rest,
    abonos: abono.map((a) => ({ ...a, precio: Number(a.precio) })),
    artistas: festival_artista.map((fa) => toApiArtista(fa.artista)),
  };
};

export interface FestivalFilters {
  search?: string | undefined;
  ubicacion?: string | undefined;
  estado?: 'ACTIVO' | 'CANCELADO' | 'FINALIZADO' | undefined;
  fechaDesde?: Date | undefined;
  fechaHasta?: Date | undefined;
}

export const getAllFestivales = async (filters: FestivalFilters = {}) => {
  await aplicarFinalizacionLazy();
  const { search, ubicacion, estado, fechaDesde, fechaHasta } = filters;

  const raw = await prisma.festival.findMany({
    where: {
      estado: estado ?? { not: 'BORRADOR' },
      ...(search
        ? {
            OR: [
              {
                nombre: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
              {
                descripcion: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
            ],
          }
        : {}),
      ...(ubicacion
        ? {
            ubicacion: {
              contains: ubicacion,
              mode: 'insensitive',
            },
          }
        : {}),
      ...((fechaDesde || fechaHasta)
        ? {
            fecha_ini: {
              ...(fechaDesde ? { gte: fechaDesde } : {}),
              ...(fechaHasta ? { lte: fechaHasta } : {}),
            },
          }
        : {}),
    },
    orderBy: {
      fecha_ini: 'asc',
    },
    include: {
      empresa: { select: { razon_social: true } },
      festival_artista: {
        include: { artista: { select: { id_artista: true, nombre: true, imagen_url: true } } },
        orderBy: { id_artista: 'asc' },
      },
    },
  });

  return raw.map(({ empresa, festival_artista, ...festival }) => ({
    ...festival,
    empresa: { razon_social: empresa.razon_social },
    artistas: festival_artista.map((fa) => ({
      id: fa.artista.id_artista,
      nombre: fa.artista.nombre,
      imagen_url: fa.artista.imagen_url,
    })),
  }));
};

export const getFestivalesPropios = async (id_empresa: number, estados?: string[]) => {
  await aplicarFinalizacionLazy();
  const raw = await prisma.festival.findMany({
    where: {
      id_empresa,
      ...(estados && estados.length > 0 ? { estado: { in: estados as any } } : {}),
    },
    orderBy: { fecha_ini: 'asc' },
    include: {
      _count: { select: { festival_artista: true } },
      abono: {
        select: {
          stock: true,
          compra: {
            where: { estado: { in: ['APROBADA', 'PENDIENTE'] } },
            select: { cantidad: true, estado: true },
          },
        },
      },
    },
  });

  return raw.map(({ _count, abono, ...festival }) => ({
    ...festival,
    num_artistas: _count.festival_artista,
    entradas_vendidas: abono.reduce(
      (sum, a) =>
        sum + a.compra.reduce((s, c) => s + (c.estado === 'APROBADA' ? c.cantidad : 0), 0),
      0,
    ),
    // Lo que queda más lo vendido y lo reservado por compras en curso
    stock_total: abono.reduce(
      (sum, a) => sum + a.stock + a.compra.reduce((s, c) => s + c.cantidad, 0),
      0,
    ),
  }));
};

interface UpdateFestivalData {
  nombre?: string | undefined;
  ubicacion?: string | undefined;
  descripcion?: string | undefined;
  aforo?: number | undefined;
  fecha_ini?: string | undefined;
  fecha_fin?: string | undefined;
}

export const updateFestival = async (id_festival: number, id_empresa: number, data: UpdateFestivalData) => {
  const festival = await prisma.festival.findUnique({ where: { id_festival } });

  if (!festival) throw new AppError('Festival no encontrado', 404);
  if (festival.id_empresa !== id_empresa) throw new AppError('No tienes permiso para editar este festival', 403);
  if (festival.fecha_fin.getTime() < Date.now()) {
    throw new AppError('No se puede editar un festival ya finalizado', 400);
  }

  const diasRestantes = (festival.fecha_ini.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  if (diasRestantes <= 3) throw new AppError('No se puede editar un festival a menos de 3 días de su inicio', 400);

  return await prisma.festival.update({
    where: { id_festival },
    data: {
      ...(data.nombre !== undefined && { nombre: data.nombre }),
      ...(data.ubicacion !== undefined && { ubicacion: data.ubicacion }),
      ...(data.descripcion !== undefined && { descripcion: data.descripcion }),
      ...(data.aforo !== undefined && { aforo: data.aforo }),
      ...(data.fecha_ini && { fecha_ini: new Date(data.fecha_ini) }),
      ...(data.fecha_fin && { fecha_fin: new Date(data.fecha_fin) }),
    },
  });
};

export const publicarFestival = async (id_festival: number, id_empresa: number) => {
  await aplicarFinalizacionLazy();
  const festival = await prisma.festival.findUnique({ where: { id_festival } });

  if (!festival) throw new AppError('Festival no encontrado', 404);
  if (festival.id_empresa !== id_empresa) {
    throw new AppError('No tienes permiso para publicar este festival', 403);
  }
  if (festival.fecha_fin.getTime() < Date.now()) {
    throw new AppError('No se puede publicar un festival ya finalizado', 400);
  }
  if (festival.estado !== 'BORRADOR') {
    throw new AppError('Solo se pueden publicar festivales en BORRADOR', 409);
  }

  return await prisma.festival.update({
    where: { id_festival },
    data: { estado: 'ACTIVO' },
  });
};

export const cancelarFestival = async (id_festival: number, id_empresa: number) => {
  const festival = await prisma.festival.findUnique({ where: { id_festival } });

  if (!festival) throw new AppError('Festival no encontrado', 404);
  if (festival.id_empresa !== id_empresa) throw new AppError('No tienes permiso para cancelar este festival', 403);
  if (festival.fecha_fin.getTime() < Date.now()) {
    throw new AppError('No se puede cancelar un festival ya finalizado', 400);
  }

  const diasRestantes = (festival.fecha_ini.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  if (diasRestantes <= 3) throw new AppError('No se puede cancelar un festival a menos de 3 días de su inicio', 400);

  return await prisma.festival.update({
    where: { id_festival },
    data: { estado: 'CANCELADO' },
  });
};

export const createFestival = async (data: CreateFestivalData, id_empresa: number) => {
  return await prisma.festival.create({
    data: {
      nombre: data.nombre,
      ubicacion: data.ubicacion,
      descripcion: data.descripcion ?? null,
      aforo: data.aforo,
      fecha_ini: new Date(data.fecha_ini),
      fecha_fin: new Date(data.fecha_fin),
      id_empresa,
    },
  });
};

export type AddArtistaPayload =
  | { artista_id: number }
  | {
      spotify_id: string;
      nombre: string;
      imagen_url?: string | undefined;
      popularidad?: number | undefined;
    };

export const addArtistaAFestival = async (
  id_festival: number,
  id_empresa: number,
  payload: AddArtistaPayload
): Promise<ArtistaApi> => {
  // 1) Comprobar que el festival existe y pertenece a la empresa autenticada.
  const festival = await prisma.festival.findUnique({ where: { id_festival } });
  if (!festival) throw new AppError('Festival no encontrado', 404);
  if (festival.id_empresa !== id_empresa) {
    throw new AppError('No tienes permiso para gestionar artistas de este festival', 403);
  }

  // 2) Resolver el artista (existente por id, o upsert por spotify_id).
  let artista;
  if ('artista_id' in payload) {
    const found = await prisma.artista.findUnique({
      where: { id_artista: payload.artista_id },
    });
    if (!found) throw new AppError('Artista no encontrado', 404);
    artista = found;
  } else {
    artista = await prisma.artista.upsert({
      where: { id_spotify: payload.spotify_id },
      create: {
        id_spotify: payload.spotify_id,
        nombre: payload.nombre,
        imagen_url: payload.imagen_url ?? null,
        popularidad: payload.popularidad ?? null,
      },
      update: {}, // si ya existía, se reutiliza tal cual está
    });
  }

  // 3) Crear la relación. Si ya existía, Prisma lanza P2002 → 409.
  try {
    await prisma.festival_artista.create({
      data: {
        id_festival,
        id_artista: artista.id_artista,
      },
    });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      throw new AppError('Este artista ya está añadido al festival', 409);
    }
    throw err;
  }

  return toApiArtista(artista);
};

// Cache en memoria para evitar pegar a la API externa en cada GET de cartel.
// Clave = id_artista local. Solo se cachea el resultado enriquecido.
const ARTIST_CACHE_TTL_MS = 30 * 60 * 1000;
const artistCache = new Map<number, { data: ArtistaApi; expiresAt: number }>();

// Mezcla los datos guardados en BD con los datos frescos de la API externa de Spotify.
// Persiste en BD lo nuevo que recibe (popularidad, seguidores, géneros, imagen) para
// que las siguientes lecturas tengan datos completos sin volver a llamar a la API.
// Si la API falla o no devuelve algún campo, se conserva lo de BD.
const enrichArtista = async (
  artistaBD: Parameters<typeof toApiArtista>[0]
): Promise<ArtistaApi> => {
  const cached = artistCache.get(artistaBD.id_artista);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  const base = toApiArtista(artistaBD);

  if (!artistaBD.id_spotify) {
    artistCache.set(artistaBD.id_artista, {
      data: base,
      expiresAt: Date.now() + ARTIST_CACHE_TTL_MS,
    });
    return base;
  }

  try {
    const response = await callMusicApi(
      `/music/artists/${encodeURIComponent(artistaBD.id_spotify)}`
    );
    const fresh = response.data as any;

    // Forma esperada: { id, name, genres[], followers, popularity, images[], topTracks[] }.
    // Algunos artistas no traen todos los campos (p. ej. Metallica viene sin popularity/
    // followers/genres), por eso se chequean uno a uno y se conserva BD si faltan.
    const updates: {
      nombre?: string;
      imagen_url?: string;
      popularidad?: number;
      seguidores?: number;
      generos?: string;
    } = {};

    if (typeof fresh?.name === 'string' && fresh.name !== base.nombre) {
      base.nombre = fresh.name;
      updates.nombre = fresh.name;
    }
    if (Array.isArray(fresh?.images) && fresh.images[0]?.url) {
      const img = fresh.images[0].url;
      if (img !== base.imagen_url) {
        base.imagen_url = img;
        updates.imagen_url = img;
      }
    }
    if (typeof fresh?.popularity === 'number') {
      base.popularidad = fresh.popularity;
      if (fresh.popularity !== artistaBD.popularidad) updates.popularidad = fresh.popularity;
    }
    if (typeof fresh?.followers === 'number') {
      base.seguidores = fresh.followers;
      if (fresh.followers !== artistaBD.seguidores) updates.seguidores = fresh.followers;
    }
    if (Array.isArray(fresh?.genres) && fresh.genres.length > 0) {
      const generos = fresh.genres.join(', ');
      base.generos = generos;
      if (generos !== artistaBD.generos) updates.generos = generos;
    }
    if (Array.isArray(fresh?.topTracks)) base.top_tracks = fresh.topTracks;

    if (Object.keys(updates).length > 0) {
      prisma.artista
        .update({ where: { id_artista: artistaBD.id_artista }, data: updates })
        .catch((error) =>
  logger.warn(
    {
      error,
      id_artista: artistaBD.id_artista,
    },
    '[enrichArtista] No se pudo persistir la actualización del artista'
  )
);
    }
  } catch (err) {
    logger.warn(
  {
    error: err,
    id_artista: artistaBD.id_artista,
    id_spotify: artistaBD.id_spotify,
  },
  '[enrichArtista] No se pudo enriquecer el artista con la API externa'
);
  }

  artistCache.set(artistaBD.id_artista, {
    data: base,
    expiresAt: Date.now() + ARTIST_CACHE_TTL_MS,
  });
  return base;
};

// Invalida la caché de un artista (úsalo cuando se modifique manualmente en BD).
export const invalidateArtistaCache = (id_artista: number): void => {
  artistCache.delete(id_artista);
};

export const removeArtistaDelFestival = async (
  id_festival: number,
  id_empresa: number,
  id_artista: number
): Promise<void> => {
  const festival = await prisma.festival.findUnique({ where: { id_festival } });
  if (!festival) throw new AppError('Festival no encontrado', 404);
  if (festival.id_empresa !== id_empresa) {
    throw new AppError('No tienes permiso para gestionar artistas de este festival', 403);
  }

  try {
    await prisma.festival_artista.delete({
      where: {
        id_festival_id_artista: { id_festival, id_artista },
      },
    });
  } catch (err: any) {
    if (err?.code === 'P2025') {
      throw new AppError('Este artista no está en el cartel del festival', 404);
    }
    throw err;
  }
};

export const getArtistasDelFestival = async (id_festival: number): Promise<ArtistaApi[]> => {
  const festival = await prisma.festival.findUnique({ where: { id_festival } });
  if (!festival) throw new AppError('Festival no encontrado', 404);

  const relaciones = await prisma.festival_artista.findMany({
    where: { id_festival },
    include: { artista: true },
    orderBy: { id_artista: 'asc' },
  });

  return await Promise.all(relaciones.map((r) => enrichArtista(r.artista)));
};
