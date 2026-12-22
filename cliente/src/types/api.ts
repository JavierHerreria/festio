/**
 * Tipos espejo de las respuestas del backend. Mantenlos en sync cuando cambien
 * los servicios de `Servidor/src/services/*`.
 */

export type EstadoFestival = 'BORRADOR' | 'ACTIVO' | 'CANCELADO' | 'FINALIZADO';

export type EstadoCompra = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'REEMBOLSADA';

export type Festival = {
  id_festival: number;
  id_empresa: number;
  nombre: string;
  descripcion: string | null;
  ubicacion: string | null;
  aforo: number;
  estado: EstadoFestival;
  fecha_ini: string;
  fecha_fin: string;
};

export type Abono = {
  id_tipo_abono: number;
  id_festival: number;
  tipo_abono: string;
  descripcion: string | null;
  precio: number;
  stock: number;
};

export type Artista = {
  id_artista: number;
  id_spotify?: string | null;
  nombre: string;
  popularidad?: number | null;
  imagen_url?: string | null;
  seguidores?: number | null;
  generos?: string | null;
  top_tracks?: unknown[];
};

export type FestivalPropio = Festival & {
  num_artistas: number;
  entradas_vendidas: number;
  stock_total: number;
};

export type FestivalPublico = Festival & {
  empresa: { razon_social: string };
  artistas: { id: number; nombre: string; imagen_url: string | null }[];
};

export type FestivalDetalle = Omit<Festival, never> & {
  abonos: Abono[];
  artistas: Artista[];
};

// Forma real que devuelve el backend en GET /festivales/:id/artistas
// (campo "id" en vez de "id_artista", "spotify_id" en vez de "id_spotify")
export type TopTrack = {
  id?: string;
  name?: string;
  album?: string;
  durationMs?: number;
};

export type ArtistaVinculado = {
  id: number;
  spotify_id?: string | null;
  nombre: string;
  imagen_url?: string | null;
  popularidad?: number | null;
  seguidores?: number | null;
  generos?: string | null;
  top_tracks?: TopTrack[];
};

export type ResultadoBusquedaArtista = {
  id_spotify: string;
  nombre: string;
  imagen_url?: string | null;
  popularidad?: number | null;
  seguidores?: number | null;
  generos?: string | null;
  top_tracks?: TopTrack[];
};

export type Entrada = {
  id_entrada: number;
  codigo_qr: string;
  saldo: number;
};

export type CompraHistorico = {
  id_compra: number;
  fecha: string;
  cantidad: number;
  compra_total: number;
  estado: EstadoCompra;
  cardlast4: string | null;
  reembolsable: boolean;
  tipo_abono: {
    id_tipo_abono: number;
    tipo_abono: string;
    descripcion: string | null;
    precio: number;
    festival: {
      id_festival: number;
      nombre: string;
      estado: EstadoFestival;
      ubicacion: string | null;
      fecha_ini: string;
      fecha_fin: string;
    } | null;
  } | null;
  entrada: Entrada[];
};

export type SaldoEntrada = {
  id_entrada: number;
  codigo_qr: string;
  saldo: number;
};

export type RecargaResultado = SaldoEntrada & {
  recargado: number;
  cardlast4: string;
};

export type ConfigServidor = {
  pagos_simulados: boolean;
};

export type ApiError = {
  error: string | Record<string, string[]>;
};

export type VentasAbono = {
  id_tipo_abono: number;
  tipo_abono: string;
  precio: number;
  stockBruto: string;
  stockNeto: string;
  abonosVendidos: number;
  abonosReembolsados: number;
  recaudado: number;
  reembolsado: number;
  entradasGeneradas: number;
};

export type VentasFestival = {
  id_festival: number;
  nombre: string;
  estado: EstadoFestival;
  fecha_ini: string;
  fecha_fin: string;
  aforo: number;
  porcentajeOcupacion: number;
  totalBruto: number;
  totalReembolsado: number;
  totalRecaudado: number;
  totalAbonosVendidos: number;
  totalAbonosReembolsados: number;
  totalEntradasGeneradas: number;
  abonos: VentasAbono[];
};

export type ResumenGlobalVentas = {
  totalBruto: number;
  totalReembolsado: number;
  totalRecaudado: number;
  totalAbonosVendidos: number;
  totalAbonosReembolsados: number;
  totalEntradasGeneradas: number;
};

export type VentasResponse = {
  resumenGlobal: ResumenGlobalVentas;
  festivales: VentasFestival[];
};
