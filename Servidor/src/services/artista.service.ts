import prisma from '../lib/prisma.js';
import { callMusicApi } from './musicApiService.js';

export class AppError extends Error {
  statusCode: number;
  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
  }
}

// Mapea el registro crudo de la BD a la forma pública (la que ve el frontend).
// La BD usa id_artista / id_spotify por consistencia con el resto del schema;
// la API HTTP expone id / spotify_id según el enunciado.
export interface TopTrack {
  id: string;
  name: string;
  album: string;
  durationMs: number;
}

export interface ArtistaApi {
  id: number;
  spotify_id: string | null;
  nombre: string;
  imagen_url: string | null;
  popularidad: number | null;
  seguidores: number | null;
  generos: string | null;
  top_tracks?: TopTrack[];
}

export const toApiArtista = (a: {
  id_artista: number;
  id_spotify: string | null;
  nombre: string;
  imagen_url: string | null;
  popularidad: number | null;
  seguidores: number | null;
  generos: string | null;
}): ArtistaApi => ({
  id: a.id_artista,
  spotify_id: a.id_spotify,
  nombre: a.nombre,
  imagen_url: a.imagen_url,
  popularidad: a.popularidad,
  seguidores: a.seguidores,
  generos: a.generos,
});

export const buscarArtistasEnSpotify = async (q: string, limit: number) => {
  const params = new URLSearchParams({ q, limit: String(limit) });
  const response = await callMusicApi(`/music/search?${params.toString()}`);
  return response.data;
};

export const obtenerDetalleArtistaSpotify = async (spotifyId: string) => {
  const response = await callMusicApi(`/music/artists/${encodeURIComponent(spotifyId)}`);
  return response.data;
};

interface CrearArtistaManualData {
  nombre: string;
  imagen_url?: string | undefined;
}

export const crearArtistaManual = async (data: CrearArtistaManualData): Promise<ArtistaApi> => {
  const created = await prisma.artista.create({
    data: {
      nombre: data.nombre,
      imagen_url: data.imagen_url ?? null,
    },
  });
  return toApiArtista(created);
};
