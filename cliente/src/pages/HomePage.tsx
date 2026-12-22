import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  MenuItem,
  Paper,
  Select,
  Tooltip,
  Typography,
} from '@mui/material';
import api from '../utils/api';
import { getErrorMessage } from '../utils/errors';
import { useStoredUser, type Rol } from '../utils/auth';
import ArtistasMiniPreview from '../components/ArtistasMiniPreview';
import ComprarEntradasDialog from '../components/ComprarEntradasDialog';
import type { FestivalPublico } from '../types/api';

const formatRangoFechas = (ini: string, fin: string): string => {
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };
  const fmt = (d: string) => {
    const partes = new Date(d)
      .toLocaleDateString('es-ES', opts)
      .replace('.', '')
      .split(' ');
    if (partes.length >= 2 && partes[1]) {
      partes[1] = partes[1].charAt(0).toUpperCase() + partes[1].slice(1);
    }
    return partes.join(' ');
  };
  return `${fmt(ini)} - ${fmt(fin)}`;
};

type DataItemProps = { emoji: string; label: string; children: React.ReactNode };
const DataItem = ({ emoji, label, children }: DataItemProps) => (
  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25 }}>
    <Box sx={{ fontSize: 18, lineHeight: 1.3, flexShrink: 0 }}>{emoji}</Box>
    <Box sx={{ minWidth: 0, flex: 1 }}>
      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500, display: 'block' }}>
        {label}
      </Typography>
      {typeof children === 'string'
        ? <Typography variant="body2" sx={{ fontWeight: 600 }}>{children}</Typography>
        : children}
    </Box>
  </Box>
);

type FestivalCardProps = {
  festival: FestivalPublico;
  rolUsuario: Rol | null;
  onComprar: () => void;
};

const FestivalCard = ({ festival, rolUsuario, onComprar }: FestivalCardProps) => {
  const cancelado = festival.estado === 'CANCELADO';
  const puedeComprar = rolUsuario === 'CLIENTE';
  const motivoBloqueo = !puedeComprar
    ? rolUsuario === null
      ? 'Inicia sesión como cliente para comprar entradas'
      : 'Sólo los clientes pueden comprar entradas'
    : '';
  return (
    <Paper
      elevation={0}
      sx={{
        p: 2.5,
        border: '1px solid',
        borderColor: cancelado ? 'error.main' : 'divider',
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        height: '100%',
        position: 'relative',
        opacity: cancelado ? 0.92 : 1,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.3, flex: 1 }}>
          {festival.nombre}
        </Typography>
        {cancelado && (
          <Box
            sx={{
              bgcolor: 'error.main',
              color: 'error.contrastText',
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.08em',
              px: 1,
              py: 0.4,
              borderRadius: 1,
              flexShrink: 0,
            }}
          >
            CANCELADO
          </Box>
        )}
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, flex: 1 }}>
        <DataItem emoji="📅" label="Fechas">
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {formatRangoFechas(festival.fecha_ini, festival.fecha_fin)}
          </Typography>
        </DataItem>

        <DataItem emoji="📍" label="Ubicación">
          {festival.ubicacion ?? 'Por confirmar'}
        </DataItem>

        <DataItem emoji="🏢" label="Empresa gestora">
          {festival.empresa.razon_social}
        </DataItem>

        <DataItem emoji="🎤" label="Artistas">
          <Box sx={{ mt: 0.5 }}>
            <ArtistasMiniPreview
              idFestival={festival.id_festival}
              numArtistas={festival.artistas.length}
              emptyLabel="Cartel secreto"
            />
          </Box>
        </DataItem>
      </Box>

      {cancelado ? (
        <Box
          sx={{
            mt: 1,
            p: 1.25,
            border: '1px solid',
            borderColor: 'error.main',
            borderRadius: 1.5,
            bgcolor: 'error.light',
            color: 'error.dark',
            textAlign: 'center',
          }}
        >
          <Typography variant="caption" sx={{ fontWeight: 600 }}>
            Puede solicitar la devolución desde su histórico de abonos
          </Typography>
        </Box>
      ) : (
        <Box sx={{ mt: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <Tooltip title={motivoBloqueo} placement="top" disableHoverListener={puedeComprar}>
            <span>
              <Button
                variant="contained"
                fullWidth
                onClick={onComprar}
                disabled={!puedeComprar}
              >
                Comprar entradas
              </Button>
            </span>
          </Tooltip>
          {!puedeComprar && (
            <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
              {motivoBloqueo}
            </Typography>
          )}
        </Box>
      )}
    </Paper>
  );
};

type FiltroEstado = 'todos' | 'disponibles' | 'cancelados';

const FILTRO_ESTADO_LABELS: Record<FiltroEstado, string> = {
  todos: 'Todos',
  disponibles: 'Disponibles',
  cancelados: 'Cancelados',
};

const HomePage = () => {
  const user = useStoredUser();
  const [festivales, setFestivales] = useState<FestivalPublico[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [festivalCompra, setFestivalCompra] = useState<FestivalPublico | null>(null);
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('todos');

  useEffect(() => {
    void cargar();
  }, []);

  const cargar = async (): Promise<void> => {
    setCargando(true);
    setError(null);
    try {
      const res = await api.get<FestivalPublico[]>('/festivales');
      const ahora = Date.now();
      const vigentes = res.data
        .filter((f) => f.estado === 'ACTIVO' || f.estado === 'CANCELADO')
        .filter((f) => new Date(f.fecha_fin).getTime() >= ahora)
        .sort((a, b) => new Date(a.fecha_ini).getTime() - new Date(b.fecha_ini).getTime());
      setFestivales(vigentes);
    } catch (err) {
      setError(getErrorMessage(err, 'Error al cargar festivales'));
    } finally {
      setCargando(false);
    }
  };

  const handleComprar = (festival: FestivalPublico): void => {
    if (user?.rol !== 'CLIENTE') return;
    setFestivalCompra(festival);
  };

  const festivalesFiltrados = festivales.filter((f) => {
    if (filtroEstado === 'todos') return true;
    if (filtroEstado === 'disponibles') return f.estado === 'ACTIVO';
    return f.estado === 'CANCELADO';
  });

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: { xs: 3, md: 4 } }}>
      <Container maxWidth="lg">
        <Box sx={{ mb: 4, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 800, mb: 0.5 }}>
              Festivales disponibles
            </Typography>
            {!cargando && !error && (
              <Typography variant="body2" color="text.secondary">
                {festivalesFiltrados.length} festival{festivalesFiltrados.length !== 1 ? 'es' : ''} próximo{festivalesFiltrados.length !== 1 ? 's' : ''}
              </Typography>
            )}
          </Box>
          <Select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value as FiltroEstado)}
            size="small"
            sx={{ minWidth: 140, bgcolor: 'background.paper' }}
          >
            {(Object.keys(FILTRO_ESTADO_LABELS) as FiltroEstado[]).map((key) => (
              <MenuItem key={key} value={key}>{FILTRO_ESTADO_LABELS[key]}</MenuItem>
            ))}
          </Select>
        </Box>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        {cargando && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        )}

        {!cargando && !error && festivalesFiltrados.length === 0 && (
          <Paper elevation={0} sx={{ p: 4, border: '1px dashed', borderColor: 'divider', textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              No hay festivales disponibles ahora mismo. Vuelve pronto.
            </Typography>
          </Paper>
        )}

        {!cargando && !error && festivalesFiltrados.length > 0 && (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' },
              gap: 2.5,
            }}
          >
            {festivalesFiltrados.map((f) => (
              <FestivalCard
                key={f.id_festival}
                festival={f}
                rolUsuario={user?.rol ?? null}
                onComprar={() => handleComprar(f)}
              />
            ))}
          </Box>
        )}
      </Container>

      <ComprarEntradasDialog
        festival={festivalCompra}
        onClose={() => setFestivalCompra(null)}
      />
    </Box>
  );
};

export default HomePage;
