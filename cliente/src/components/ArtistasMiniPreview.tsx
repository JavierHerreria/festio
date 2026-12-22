import { useEffect, useState } from 'react';
import { Avatar, Box, CircularProgress, Popover, Typography } from '@mui/material';
import api from '../utils/api';
import { useReinicio } from '../utils/useReinicio';
import ArtistaDetallePopover, { type ArtistaDetalleInfo } from './ArtistaDetallePopover';
import type { ArtistaVinculado } from '../types/api';

const MAX_VISIBLE = 5;

type Props = {
  idFestival: number;
  numArtistas: number;
  /** Cambia este valor para forzar una recarga (p. ej. tras editar el cartel). */
  refreshKey?: number;
  /** Texto a mostrar cuando el festival no tiene artistas asignados. */
  emptyLabel?: string;
};

const ArtistasMiniPreview = ({ idFestival, numArtistas, refreshKey = 0, emptyLabel = 'Sin artistas' }: Props) => {
  const [artistas, setArtistas] = useState<ArtistaVinculado[]>([]);
  const [cargando, setCargando] = useState(false);

  const [detalleAnchor, setDetalleAnchor] = useState<HTMLElement | null>(null);
  const [artistaDetalle, setArtistaDetalle] = useState<ArtistaDetalleInfo | null>(null);

  const [listaAnchor, setListaAnchor] = useState<HTMLElement | null>(null);

  const hayArtistas = numArtistas > 0;

  useReinicio(hayArtistas ? `${idFestival}-${refreshKey}` : null, () => setCargando(true));

  useEffect(() => {
    if (!hayArtistas) return;

    const cargar = async (): Promise<void> => {
      try {
        const res = await api.get<ArtistaVinculado[]>(`/festivales/${idFestival}/artistas`);
        setArtistas(res.data);
      } catch {
        // silencioso
      } finally {
        setCargando(false);
      }
    };

    void cargar();
  }, [idFestival, refreshKey, hayArtistas]);

  const abrirDetalle = (e: React.MouseEvent<HTMLElement>, a: ArtistaVinculado): void => {
    e.stopPropagation();
    setArtistaDetalle(a);
    setDetalleAnchor(e.currentTarget);
  };

  if (numArtistas === 0) {
    return <Typography variant="caption" color="text.disabled">{emptyLabel}</Typography>;
  }

  if (cargando) {
    return <CircularProgress size={14} />;
  }

  const visibles = artistas.slice(0, MAX_VISIBLE);
  const restantes = artistas.length - visibles.length;

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, flexWrap: 'wrap' }}>
        {visibles.map((a) => (
          <Box
            key={a.id}
            onClick={(e) => abrirDetalle(e, a)}
            sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.25, maxWidth: 52, cursor: 'pointer' }}
          >
            <Avatar
              src={a.imagen_url ?? undefined}
              sx={{ width: 36, height: 36, fontSize: 14, transition: 'opacity 0.15s', '&:hover': { opacity: 0.8 } }}
            >
              {a.nombre.charAt(0).toUpperCase()}
            </Avatar>
            <Typography
              variant="caption"
              sx={{ fontSize: '0.6rem', lineHeight: 1.2, textAlign: 'center', color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 52 }}
            >
              {a.nombre}
            </Typography>
          </Box>
        ))}

        {restantes > 0 && (
          <Box
            onClick={(e) => { e.stopPropagation(); setListaAnchor(e.currentTarget); }}
            sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.25, maxWidth: 52, cursor: 'pointer' }}
          >
            <Avatar
              sx={{
                width: 36, height: 36, fontSize: 13, fontWeight: 700,
                bgcolor: 'action.selected', color: 'text.secondary',
                transition: 'opacity 0.15s', '&:hover': { opacity: 0.8 },
              }}
            >
              +{restantes}
            </Avatar>
            <Typography
              variant="caption"
              sx={{ fontSize: '0.6rem', lineHeight: 1.2, textAlign: 'center', color: 'text.secondary', whiteSpace: 'nowrap' }}
            >
              más
            </Typography>
          </Box>
        )}
      </Box>

      <ArtistaDetallePopover
        anchorEl={detalleAnchor}
        artista={artistaDetalle}
        onClose={() => { setDetalleAnchor(null); setArtistaDetalle(null); }}
      />

      <Popover
        open={Boolean(listaAnchor)}
        anchorEl={listaAnchor}
        onClose={() => setListaAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { sx: { p: 1.5, width: 260, maxHeight: 360, overflowY: 'auto' } } }}
      >
        <Typography variant="overline" color="text.secondary" sx={{ px: 0.5, display: 'block', mb: 0.5 }}>
          Todos los artistas ({artistas.length})
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
          {artistas.map((a) => (
            <Box
              key={a.id}
              onClick={() => { setArtistaDetalle(a); setDetalleAnchor(listaAnchor); setListaAnchor(null); }}
              sx={{
                display: 'flex', alignItems: 'center', gap: 1.5,
                px: 0.5, py: 0.75, borderRadius: 1, cursor: 'pointer',
                '&:hover': { bgcolor: 'action.hover' },
              }}
            >
              <Avatar src={a.imagen_url ?? undefined} sx={{ width: 32, height: 32, fontSize: 13, flexShrink: 0 }}>
                {a.nombre.charAt(0).toUpperCase()}
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{a.nombre}</Typography>
                {a.generos && (
                  <Typography variant="caption" color="text.secondary" noWrap>{a.generos}</Typography>
                )}
              </Box>
            </Box>
          ))}
        </Box>
      </Popover>
    </>
  );
};

export default ArtistasMiniPreview;
