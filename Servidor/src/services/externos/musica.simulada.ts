import { ARTISTAS_SIMULADOS } from './artistas.simulados.js';

const LIMITE_POR_DEFECTO = 10;
const RUTA_DETALLE = /^\/music\/artists\/([^/]+)$/;

// Quita mayúsculas y tildes para que "nandu" encuentre "Ñandú".
const normalizar = (texto: string): string =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

const errorMusica = (statusCode: number, mensaje: string): Error =>
  Object.assign(new Error(mensaje), { statusCode });

const buscar = (params: URLSearchParams) => {
  const q = normalizar(params.get('q') ?? '');
  const limit = Number(params.get('limit') ?? LIMITE_POR_DEFECTO);

  return ARTISTAS_SIMULADOS.filter((artista) =>
    [artista.name, ...artista.genres].some((texto) => normalizar(texto).includes(q))
  ).slice(0, limit);
};

const detalle = (id: string) => {
  const artista = ARTISTAS_SIMULADOS.find((a) => a.id === id);
  if (!artista) throw errorMusica(404, `No existe el artista simulado ${id}`);
  return artista;
};

/**
 * API de música simulada: responde a las mismas rutas que la real, con artistas
 * inventados y sin hacer peticiones de red.
 */
export const callMusicApi = async <T>(path: string): Promise<{ data: T }> => {
  const { pathname, searchParams } = new URL(path, 'http://simulada');

  if (pathname === '/music/search') {
    return { data: buscar(searchParams) as T };
  }

  const idCodificado = RUTA_DETALLE.exec(pathname)?.[1];
  if (idCodificado) {
    return { data: detalle(decodeURIComponent(idCodificado)) as T };
  }

  throw errorMusica(404, `Ruta no disponible en la API de música simulada: ${pathname}`);
};
