import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  InputAdornment,
  Paper,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import PlaylistAddIcon from '@mui/icons-material/PlaylistAdd';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import MusicNoteIcon from '@mui/icons-material/MusicNote';
import api from '../utils/api';
import { useReinicio } from '../utils/useReinicio';
import { getErrorMessage } from '../utils/errors';
import ArtistaDetallePopover from './ArtistaDetallePopover';
import type { ArtistaDetalleInfo } from './ArtistaDetallePopover';
import type { ArtistaVinculado, FestivalPropio, ResultadoBusquedaArtista, TopTrack } from '../types/api';

// ─── Sub-diálogo: añadir a otros festivales ───────────────────────────────────

type OtrosFestivalesDialogProps = {
  artista: ResultadoBusquedaArtista | null;
  festivales: FestivalPropio[];
  festivalActualId: number;
  onClose: () => void;
  onCartelCambiado?: (idFestival: number, delta: number) => void;
};

const OtrosFestivalesDialog = ({
  artista,
  festivales,
  festivalActualId,
  onClose,
  onCartelCambiado,
}: OtrosFestivalesDialogProps) => {
  const [añadiendo, setAñadiendo] = useState<number | null>(null);
  const [estados, setEstados] = useState<Record<number, 'ok' | 'ya' | 'error'>>({});

  useReinicio(artista?.id_spotify ?? null, () => setEstados({}));

  const otros = festivales.filter(
    (f) =>
      f.id_festival !== festivalActualId &&
      (f.estado === 'BORRADOR' || f.estado === 'ACTIVO'),
  );

  const handleAñadir = async (festival: FestivalPropio): Promise<void> => {
    if (!artista) return;
    setAñadiendo(festival.id_festival);
    try {
      await api.post(`/festivales/${festival.id_festival}/artistas`, {
        spotify_id: artista.id_spotify,
        nombre: artista.nombre,
        ...(artista.imagen_url ? { imagen_url: artista.imagen_url } : {}),
        ...(artista.popularidad != null ? { popularidad: artista.popularidad } : {}),
      });
      setEstados((prev) => ({ ...prev, [festival.id_festival]: 'ok' }));
      onCartelCambiado?.(festival.id_festival, 1);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      setEstados((prev) => ({
        ...prev,
        [festival.id_festival]: status === 409 ? 'ya' : 'error',
      }));
    } finally {
      setAñadiendo(null);
    }
  };

  return (
    <Dialog open={Boolean(artista)} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle
        sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
      >
        <Box>
          Añadir a otros festivales
          {artista && (
            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 400 }}>
              {artista.nombre}
            </Typography>
          )}
        </Box>
        <IconButton size="small" onClick={onClose}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ pb: 3 }}>
        {otros.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
            No tienes otros festivales.
          </Typography>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {otros.map((festival) => {
              const estado = estados[festival.id_festival];
              return (
                <Box
                  key={festival.id_festival}
                  sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}
                >
                  <Typography
                    variant="body2"
                    sx={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                  >
                    {festival.nombre}
                  </Typography>
                  {estado === 'ok' ? (
                    <Typography variant="caption" color="success.main" sx={{ whiteSpace: 'nowrap' }}>
                      ✓ Añadido
                    </Typography>
                  ) : estado === 'ya' ? (
                    <Typography variant="caption" color="text.disabled" sx={{ whiteSpace: 'nowrap' }}>
                      Ya en cartel
                    </Typography>
                  ) : estado === 'error' ? (
                    <Typography variant="caption" color="error.main" sx={{ whiteSpace: 'nowrap' }}>
                      Error
                    </Typography>
                  ) : (
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={añadiendo === festival.id_festival}
                      onClick={() => void handleAñadir(festival)}
                      sx={{ minWidth: 80, whiteSpace: 'nowrap' }}
                    >
                      {añadiendo === festival.id_festival ? (
                        <CircularProgress size={14} />
                      ) : (
                        'Añadir'
                      )}
                    </Button>
                  )}
                </Box>
              );
            })}
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
};

// ─── Tarjeta de resultado de búsqueda ────────────────────────────────────────

type ResultadoCardProps = {
  resultado: ResultadoBusquedaArtista;
  yaEnCartel: boolean;
  añadiendo: boolean;
  onAñadir: () => void;
  onOtrosFestivales: () => void;
  onVerDetalle: (e: React.MouseEvent<HTMLElement>) => void;
};

const ResultadoCard = ({
  resultado,
  yaEnCartel,
  añadiendo,
  onAñadir,
  onOtrosFestivales,
  onVerDetalle,
}: ResultadoCardProps) => (
  <Paper
    elevation={0}
    sx={{
      display: 'flex',
      alignItems: 'center',
      gap: 1.5,
      p: 1.25,
      border: '1px solid',
      borderColor: 'divider',
      borderRadius: 1,
    }}
  >
    <Box
      onClick={onVerDetalle}
      sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1, minWidth: 0, cursor: 'pointer' }}
    >
      <Avatar
        src={resultado.imagen_url ?? undefined}
        sx={{ width: 48, height: 48, flexShrink: 0 }}
      >
        <MusicNoteIcon fontSize="small" />
      </Avatar>

      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.3 }} noWrap>
          {resultado.nombre}
        </Typography>
        {resultado.generos && (
          <Typography variant="caption" color="text.secondary" noWrap>
            {resultado.generos}
          </Typography>
        )}
        {resultado.popularidad != null && (
          <Typography variant="caption" color="text.disabled">
            Popularidad: {resultado.popularidad}/100
          </Typography>
        )}
      </Box>
    </Box>

    {yaEnCartel ? (
      <Chip label="En cartel" size="small" sx={{ bgcolor: '#E8F5E9', color: '#2E7D32', fontWeight: 600 }} />
    ) : (
      <Box sx={{ display: 'flex', gap: 0.5, flexShrink: 0 }}>
        <Tooltip title="Añadir a este festival">
          <span>
            <IconButton size="small" color="primary" disabled={añadiendo} onClick={onAñadir}>
              {añadiendo ? <CircularProgress size={16} /> : <AddIcon fontSize="small" />}
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title="Añadir a otros festivales">
          <IconButton size="small" onClick={onOtrosFestivales}>
            <PlaylistAddIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
    )}
  </Paper>
);

// ─── Fila de artista en cartel ────────────────────────────────────────────────

type ArtistaRowProps = {
  artista: ArtistaVinculado;
  quitando: boolean;
  onQuitar: () => void;
  onVerDetalle: (e: React.MouseEvent<HTMLElement>) => void;
};

const ArtistaRow = ({ artista, quitando, onQuitar, onVerDetalle }: ArtistaRowProps) => (
  <Box
    sx={{
      display: 'flex',
      alignItems: 'center',
      gap: 1.5,
      px: 1.5,
      py: 1,
      '&:hover': { bgcolor: 'action.hover' },
      borderRadius: 1,
    }}
  >
    <Box
      onClick={onVerDetalle}
      sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1, minWidth: 0, cursor: 'pointer' }}
    >
      <Avatar
        src={artista.imagen_url ?? undefined}
        sx={{ width: 36, height: 36, flexShrink: 0 }}
      >
        <MusicNoteIcon fontSize="small" />
      </Avatar>

      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
          {artista.nombre}
        </Typography>
        {artista.generos && (
          <Typography variant="caption" color="text.secondary" noWrap>
            {artista.generos}
          </Typography>
        )}
      </Box>
    </Box>

    {artista.popularidad != null && (
      <Typography variant="caption" color="text.disabled" sx={{ whiteSpace: 'nowrap' }}>
        {artista.popularidad}/100
      </Typography>
    )}

    <Tooltip title="Quitar del cartel">
      <span>
        <IconButton size="small" color="error" disabled={quitando} onClick={onQuitar}>
          {quitando ? <CircularProgress size={14} /> : <DeleteIcon fontSize="small" />}
        </IconButton>
      </span>
    </Tooltip>
  </Box>
);

// ─── Sub-diálogo: crear artista manual ───────────────────────────────────────

type CrearArtistaDialogProps = {
  open: boolean;
  onClose: () => void;
  onCreado: (artista: ArtistaVinculado) => void;
};

const CrearArtistaDialog = ({ open, onClose, onCreado }: CrearArtistaDialogProps) => {
  const [nombre, setNombre] = useState('');
  const [imagenUrl, setImagenUrl] = useState('');
  const [errors, setErrors] = useState<{ nombre?: string; imagen_url?: string }>({});
  const [enviando, setEnviando] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const reset = (): void => {
    setNombre('');
    setImagenUrl('');
    setErrors({});
    setApiError(null);
  };

  const handleClose = (): void => { if (enviando) return; reset(); onClose(); };

  const validate = (): boolean => {
    const e: typeof errors = {};
    if (!nombre.trim()) e.nombre = 'El nombre es obligatorio';
    if (imagenUrl.trim()) {
      try { new URL(imagenUrl.trim()); } catch { e.imagen_url = 'Debe ser una URL válida'; }
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (): Promise<void> => {
    if (!validate()) return;
    setEnviando(true);
    setApiError(null);
    try {
      const body: Record<string, string> = { nombre: nombre.trim() };
      if (imagenUrl.trim()) body['imagen_url'] = imagenUrl.trim();
      const res = await api.post<ArtistaVinculado>('/artistas', body);
      reset();
      onCreado(res.data);
    } catch (err) {
      setApiError(getErrorMessage(err, 'Error al crear el artista'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        Añadir artista manualmente
        <IconButton size="small" onClick={handleClose}><CloseIcon fontSize="small" /></IconButton>
      </DialogTitle>

      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '12px !important' }}>
        {apiError && <Alert severity="error">{apiError}</Alert>}

        <TextField
          label="Nombre artístico"
          required
          autoComplete="off"
          value={nombre}
          onChange={(e) => { setNombre(e.target.value); if (errors.nombre) setErrors((p) => ({ ...p, nombre: undefined })); }}
          onBlur={validate}
          error={Boolean(errors.nombre)}
          helperText={errors.nombre}
          disabled={enviando}
          autoFocus
        />

        <TextField
          label="URL de imagen (opcional)"
          autoComplete="off"
          value={imagenUrl}
          onChange={(e) => { setImagenUrl(e.target.value); if (errors.imagen_url) setErrors((p) => ({ ...p, imagen_url: undefined })); }}
          onBlur={validate}
          error={Boolean(errors.imagen_url)}
          helperText={errors.imagen_url ?? 'Foto de perfil del artista'}
          disabled={enviando}
        />
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={handleClose} disabled={enviando}>Cancelar</Button>
        <Button variant="contained" disabled={enviando} onClick={() => void handleSubmit()}>
          {enviando ? 'Creando…' : 'Crear y añadir'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// ─── Diálogo principal ────────────────────────────────────────────────────────

type Props = {
  festival: FestivalPropio | null;
  festivales: FestivalPropio[];
  onClose: () => void;
  onCartelCambiado?: (idFestival: number, delta: number) => void;
};

const DEBOUNCE_MS = 400;
const MIN_QUERY = 3;

// Adapta la respuesta cruda de la API externa a nuestro tipo interno.
// Los nombres de campo varían según la implementación del servidor de música.
const mapearResultados = (raw: unknown[]): ResultadoBusquedaArtista[] =>
  raw.map((item) => {
    const r = item as Record<string, unknown>;
    // id: puede venir como id_spotify, spotify_id, id, spotifyId...
    const id_spotify =
      (r['id_spotify'] ?? r['spotify_id'] ?? r['spotifyId'] ?? r['id'] ?? '') as string;
    // nombre: puede venir como nombre, name...
    const nombre = (r['nombre'] ?? r['name'] ?? '') as string;
    // imagen: puede ser string directa o array de objetos {url}
    let imagen_url: string | null = null;
    if (typeof r['imagen_url'] === 'string') imagen_url = r['imagen_url'];
    else if (typeof r['image_url'] === 'string') imagen_url = r['image_url'];
    else if (Array.isArray(r['images']) && r['images'].length > 0) {
      const img = (r['images'] as Record<string, unknown>[])[0];
      imagen_url = (img?.['url'] as string) ?? null;
    }
    // popularidad: puede ser número directo o anidado
    const popularidad =
      typeof r['popularidad'] === 'number'
        ? r['popularidad']
        : typeof r['popularity'] === 'number'
          ? r['popularity']
          : null;
    // seguidores
    const seguidores =
      typeof r['seguidores'] === 'number'
        ? r['seguidores']
        : typeof r['followers'] === 'number'
          ? r['followers']
          : typeof (r['followers'] as Record<string, unknown>)?.['total'] === 'number'
            ? ((r['followers'] as Record<string, unknown>)['total'] as number)
            : null;
    // géneros: puede ser string o array
    let generos: string | null = null;
    if (typeof r['generos'] === 'string') generos = r['generos'];
    else if (typeof r['genres'] === 'string') generos = r['genres'];
    else if (Array.isArray(r['genres'])) generos = (r['genres'] as string[]).join(', ');
    else if (Array.isArray(r['generos'])) generos = (r['generos'] as string[]).join(', ');

    const top_tracks = Array.isArray(r['topTracks'])
      ? (r['topTracks'] as TopTrack[])
      : Array.isArray(r['top_tracks'])
        ? (r['top_tracks'] as TopTrack[])
        : undefined;

    return { id_spotify, nombre, imagen_url, popularidad, seguidores, generos, top_tracks };
  });

const GestionarArtistasDialog = ({
  festival,
  festivales,
  onClose,
  onCartelCambiado,
}: Props) => {
  const [cartel, setCartel] = useState<ArtistaVinculado[]>([]);
  const [cargandoCartel, setCargandoCartel] = useState(false);
  const [errorCartel, setErrorCartel] = useState<string | null>(null);

  const [busqueda, setBusqueda] = useState('');
  const [resultados, setResultados] = useState<ResultadoBusquedaArtista[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [errorBusqueda, setErrorBusqueda] = useState<string | null>(null);

  const [añadiendo, setAñadiendo] = useState<string | null>(null);
  const [quitando, setQuitando] = useState<number | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  const [artistaOtrosFestivales, setArtistaOtrosFestivales] =
    useState<ResultadoBusquedaArtista | null>(null);

  const [crearArtistaAbierto, setCrearArtistaAbierto] = useState(false);

  const [popoverAnchor, setPopoverAnchor] = useState<HTMLElement | null>(null);
  const [artistaDetalle, setArtistaDetalle] = useState<ArtistaDetalleInfo | null>(null);

  const abrirDetalle = (e: React.MouseEvent<HTMLElement>, artista: ArtistaDetalleInfo): void => {
    e.stopPropagation();
    setArtistaDetalle(artista);
    setPopoverAnchor(e.currentTarget);
  };

  const handleArtistaCreado = async (artista: ArtistaVinculado): Promise<void> => {
    if (!festival) return;
    setCrearArtistaAbierto(false);
    setErrorAccion(null);
    try {
      await api.post(`/festivales/${festival.id_festival}/artistas`, { artista_id: artista.id });
      setCartel((prev) => [...prev, artista]);
      onCartelCambiado?.(festival.id_festival, 1);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      setErrorAccion(
        status === 409
          ? `"${artista.nombre}" ya está en el cartel`
          : getErrorMessage(err, 'Error al añadir el artista al festival'),
      );
    }
  };

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const open = Boolean(festival);

  const idFestival = festival?.id_festival ?? null;

  useReinicio(idFestival, () => {
    setBusqueda('');
    setResultados([]);
    setErrorBusqueda(null);
    setErrorAccion(null);
    setCargandoCartel(true);
    setErrorCartel(null);
  });

  useEffect(() => {
    if (idFestival === null) return;

    const cargarCartel = async (): Promise<void> => {
      try {
        const res = await api.get<ArtistaVinculado[]>(`/festivales/${idFestival}/artistas`);
        setCartel(res.data);
      } catch (err) {
        setErrorCartel(getErrorMessage(err, 'Error al cargar el cartel'));
      } finally {
        setCargandoCartel(false);
      }
    };

    void cargarCartel();
  }, [idFestival]);

  const handleBusquedaChange = (valor: string): void => {
    setBusqueda(valor);
    setErrorBusqueda(null);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (valor.trim().length < MIN_QUERY) { setResultados([]); return; }
    debounceRef.current = setTimeout(() => void buscar(valor.trim()), DEBOUNCE_MS);
  };

  const buscar = async (q: string): Promise<void> => {
    setBuscando(true);
    setErrorBusqueda(null);
    try {
      const res = await api.get<unknown[]>(`/artistas/buscar?q=${encodeURIComponent(q)}&limit=10`);
      setResultados(mapearResultados(res.data));
    } catch (err) {
      setErrorBusqueda(getErrorMessage(err, 'Error al buscar artistas'));
      setResultados([]);
    } finally {
      setBuscando(false);
    }
  };

  const handleAñadir = async (resultado: ResultadoBusquedaArtista): Promise<void> => {
    if (!festival) return;
    setAñadiendo(resultado.id_spotify);
    setErrorAccion(null);
    try {
      const res = await api.post<ArtistaVinculado>(`/festivales/${festival.id_festival}/artistas`, {
        spotify_id: resultado.id_spotify,
        nombre: resultado.nombre,
        ...(resultado.imagen_url ? { imagen_url: resultado.imagen_url } : {}),
        ...(resultado.popularidad != null ? { popularidad: resultado.popularidad } : {}),
      });
      setCartel((prev) => [...prev, res.data]);
      onCartelCambiado?.(festival.id_festival, 1);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 409) {
        setErrorAccion(`"${resultado.nombre}" ya está en el cartel`);
      } else {
        setErrorAccion(getErrorMessage(err, 'Error al añadir el artista'));
      }
    } finally {
      setAñadiendo(null);
    }
  };

  const handleQuitar = async (artista: ArtistaVinculado): Promise<void> => {
    if (!festival) return;
    setQuitando(artista.id);
    setErrorAccion(null);
    try {
      await api.delete(`/festivales/${festival.id_festival}/artistas/${artista.id}`);
      setCartel((prev) => prev.filter((a) => a.id !== artista.id));
      onCartelCambiado?.(festival.id_festival, -1);
    } catch (err) {
      setErrorAccion(getErrorMessage(err, 'Error al quitar el artista'));
    } finally {
      setQuitando(null);
    }
  };

  const handleClose = (): void => {
    if (añadiendo || quitando) return;
    onClose();
  };

  const cartelSpotifyIds = new Set(cartel.map((a) => a.spotify_id).filter(Boolean));

  return (
    <>
      <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle
          sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Box>
            Gestionar artistas
            {festival && (
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 400 }}>
                {festival.nombre}
              </Typography>
            )}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Tooltip title="Añadir artista sin cuenta de Spotify">
              <Button
                size="small"
                variant="outlined"
                startIcon={<PersonAddIcon fontSize="small" />}
                onClick={() => setCrearArtistaAbierto(true)}
                sx={{ color: 'text.secondary', borderColor: 'divider', whiteSpace: 'nowrap' }}
              >
                Añadir manual
              </Button>
            </Tooltip>
            <IconButton size="small" onClick={handleClose}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>
        </DialogTitle>

        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pb: 3 }}>

          {/* Cartel actual */}
          <Box>
            <Typography variant="overline" color="text.secondary">
              En cartel ({cartel.length})
            </Typography>

            {cargandoCartel && (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
                <CircularProgress size={24} />
              </Box>
            )}

            {errorCartel && <Alert severity="error" sx={{ mt: 1 }}>{errorCartel}</Alert>}

            {!cargandoCartel && !errorCartel && cartel.length === 0 && (
              <Paper
                elevation={0}
                sx={{ p: 2, border: '1px dashed', borderColor: 'divider', textAlign: 'center', mt: 1 }}
              >
                <Typography variant="body2" color="text.secondary">
                  No hay artistas en el cartel aún.
                </Typography>
              </Paper>
            )}

            {!cargandoCartel && cartel.length > 0 && (
              <Paper
                elevation={0}
                sx={{ border: '1px solid', borderColor: 'divider', mt: 1, overflow: 'hidden' }}
              >
                {cartel.map((artista, i) => (
                  <Box key={artista.id}>
                    {i > 0 && <Divider />}
                    <ArtistaRow
                      artista={artista}
                      quitando={quitando === artista.id}
                      onQuitar={() => void handleQuitar(artista)}
                      onVerDetalle={(e) => abrirDetalle(e, artista)}
                    />
                  </Box>
                ))}
              </Paper>
            )}
          </Box>

          <Divider />

          {/* Búsqueda */}
          <Box>
            <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
              Buscar artistas
            </Typography>

            <TextField
              fullWidth
              size="small"
              placeholder="Mínimo 3 caracteres…"
              type="search"
              autoComplete="off"
              value={busqueda}
              onChange={(e) => handleBusquedaChange(e.target.value)}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      {buscando ? <CircularProgress size={16} /> : <SearchIcon fontSize="small" />}
                    </InputAdornment>
                  ),
                },
              }}
            />

            {errorBusqueda && <Alert severity="error" sx={{ mt: 1 }}>{errorBusqueda}</Alert>}
            {errorAccion && <Alert severity="warning" sx={{ mt: 1 }}>{errorAccion}</Alert>}

            {resultados.length > 0 && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1.5 }}>
                {resultados.map((r) => (
                  <ResultadoCard
                    key={r.id_spotify}
                    resultado={r}
                    yaEnCartel={cartelSpotifyIds.has(r.id_spotify)}
                    añadiendo={añadiendo === r.id_spotify}
                    onAñadir={() => void handleAñadir(r)}
                    onOtrosFestivales={() => setArtistaOtrosFestivales(r)}
                    onVerDetalle={(e) => abrirDetalle(e, r)}
                  />
                ))}
              </Box>
            )}

            {busqueda.trim().length >= MIN_QUERY && !buscando && resultados.length === 0 && !errorBusqueda && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5, textAlign: 'center' }}>
                No se encontraron resultados.
              </Typography>
            )}
          </Box>
        </DialogContent>
      </Dialog>

      <CrearArtistaDialog
        open={crearArtistaAbierto}
        onClose={() => setCrearArtistaAbierto(false)}
        onCreado={(artista) => void handleArtistaCreado(artista)}
      />

      <OtrosFestivalesDialog
        artista={artistaOtrosFestivales}
        festivales={festivales}
        festivalActualId={festival?.id_festival ?? -1}
        onClose={() => setArtistaOtrosFestivales(null)}
        onCartelCambiado={onCartelCambiado}
      />

      <ArtistaDetallePopover
        anchorEl={popoverAnchor}
        artista={artistaDetalle}
        onClose={() => { setPopoverAnchor(null); setArtistaDetalle(null); }}
      />
    </>
  );
};

export default GestionarArtistasDialog;
