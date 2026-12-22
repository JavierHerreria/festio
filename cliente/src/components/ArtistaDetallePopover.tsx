import {
  Avatar,
  Box,
  Divider,
  LinearProgress,
  Popover,
  Typography,
} from '@mui/material';
import MusicNoteIcon from '@mui/icons-material/MusicNote';
import type { TopTrack } from '../types/api';

export type ArtistaDetalleInfo = {
  nombre: string;
  imagen_url?: string | null;
  popularidad?: number | null;
  seguidores?: number | null;
  generos?: string | null;
  top_tracks?: TopTrack[];
};

const formatDuracion = (ms: number): string => {
  const total = Math.round(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
};

const formatSeguidores = (n: number): string => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
};

type Props = {
  anchorEl: HTMLElement | null;
  artista: ArtistaDetalleInfo | null;
  onClose: () => void;
};

const ArtistaDetallePopover = ({ anchorEl, artista, onClose }: Props) => (
  <Popover
    open={Boolean(anchorEl && artista)}
    anchorEl={anchorEl}
    onClose={onClose}
    anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
    transformOrigin={{ vertical: 'top', horizontal: 'left' }}
    slotProps={{ paper: { sx: { p: 2, width: 280, maxHeight: 480, overflowY: 'auto' } } }}
  >
    {artista && (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>

        {/* Cabecera */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Avatar src={artista.imagen_url ?? undefined} sx={{ width: 56, height: 56, flexShrink: 0 }}>
            <MusicNoteIcon />
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
              {artista.nombre}
            </Typography>
            {artista.generos && (
              <Typography variant="caption" color="text.secondary">
                {artista.generos}
              </Typography>
            )}
          </Box>
        </Box>

        {(artista.popularidad != null || artista.seguidores != null) && <Divider />}

        {/* Stats */}
        {(artista.popularidad != null || artista.seguidores != null) && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {artista.popularidad != null && (
              <Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.25 }}>
                  <Typography variant="caption" color="text.secondary">Popularidad</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 600 }}>
                    {artista.popularidad} / 100
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={artista.popularidad}
                  sx={{ borderRadius: 1, height: 6 }}
                />
              </Box>
            )}
            {artista.seguidores != null && (
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="caption" color="text.secondary">Seguidores</Typography>
                <Typography variant="caption" sx={{ fontWeight: 600 }}>
                  {formatSeguidores(artista.seguidores)}
                </Typography>
              </Box>
            )}
          </Box>
        )}

        {/* Top tracks */}
        {artista.top_tracks && artista.top_tracks.length > 0 && (
          <>
            <Divider />
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.75 }}>
                TOP TRACKS
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                {artista.top_tracks.map((t, i) => (
                  <Box key={t.id ?? i} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="caption" color="text.disabled" sx={{ minWidth: 14, textAlign: 'right' }}>
                      {i + 1}
                    </Typography>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="caption" sx={{ fontWeight: 600, display: 'block' }} noWrap>
                        {t.name ?? '—'}
                      </Typography>
                      {t.album && (
                        <Typography variant="caption" color="text.secondary" noWrap>
                          {t.album}
                        </Typography>
                      )}
                    </Box>
                    {t.durationMs != null && (
                      <Typography variant="caption" color="text.disabled" sx={{ whiteSpace: 'nowrap' }}>
                        {formatDuracion(t.durationMs)}
                      </Typography>
                    )}
                  </Box>
                ))}
              </Box>
            </Box>
          </>
        )}
      </Box>
    )}
  </Popover>
);

export default ArtistaDetallePopover;
