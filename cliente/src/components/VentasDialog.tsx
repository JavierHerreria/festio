import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  LinearProgress,
  Paper,
  Tooltip,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import DownloadIcon from '@mui/icons-material/Download';
import api from '../utils/api';
import { useReinicio } from '../utils/useReinicio';
import { getStoredToken, getStoredUser } from '../utils/auth';
import { getErrorMessage } from '../utils/errors';
import { formatMoney } from '../utils/format';
import type { FestivalPropio, VentasFestival, VentasResponse, ResumenGlobalVentas } from '../types/api';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const Stat = ({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: string;
  sub?: string;
  color?: string;
}) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
      {label}
    </Typography>
    <Typography variant="body1" sx={{ fontWeight: 700, color: color ?? 'text.primary' }}>
      {value}
    </Typography>
    {sub && (
      <Typography variant="caption" color="text.disabled">
        {sub}
      </Typography>
    )}
  </Box>
);

const StatGrid = ({ children }: { children: React.ReactNode }) => (
  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
      gap: 2,
    }}
  >
    {children}
  </Box>
);

// ─── Sección de resumen de un festival ────────────────────────────────────────

const ResumenFestival = ({ data }: { data: VentasFestival }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>

    {/* Ocupación */}
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
          Ocupación del aforo
        </Typography>
        <Typography variant="caption" sx={{ fontWeight: 700 }}>
          {data.porcentajeOcupacion}%
        </Typography>
      </Box>
      <LinearProgress
        variant="determinate"
        value={Math.min(data.porcentajeOcupacion, 100)}
        sx={{ borderRadius: 1, height: 8 }}
      />
      <Typography variant="caption" color="text.disabled" sx={{ mt: 0.5, display: 'block' }}>
        {data.totalAbonosVendidos.toLocaleString('es-ES')} abonos vendidos de {data.aforo.toLocaleString('es-ES')} de aforo
      </Typography>
    </Box>

    <Divider />

    {/* KPIs económicos */}
    <StatGrid>
      <Stat
        label="Recaudación neta"
        value={formatMoney(data.totalRecaudado)}
        sub="Ventas activas"
        color="#2E7D32"
      />
      <Stat
        label="Reembolsado"
        value={formatMoney(data.totalReembolsado)}
        sub="Devuelto a clientes"
        color="#C76060"
      />
      <Stat
        label="Facturación bruta"
        value={formatMoney(data.totalBruto)}
        sub="Neta + reembolsada"
      />
      <Stat
        label="Abonos reembolsados"
        value={data.totalAbonosReembolsados.toLocaleString('es-ES')}
        sub="Cancelados por cliente"
        color="#C76060"
      />
    </StatGrid>

    {/* Desglose por tipo de abono */}
    {data.abonos.length > 0 && (
      <>
        <Divider />
        <Box>
          <Typography variant="overline" color="text.secondary">
            Desglose por tipo de abono
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
            {data.abonos.map((abono) => (
              <Paper
                key={abono.id_tipo_abono}
                elevation={0}
                sx={{ p: 1.5, border: '1px solid', borderColor: 'divider' }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {abono.tipo_abono}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatMoney(abono.precio)} / ud.
                    </Typography>
                  </Box>
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography variant="body2" sx={{ fontWeight: 700, color: '#2E7D32' }}>
                      {formatMoney(abono.recaudado)}
                    </Typography>
                    {abono.reembolsado > 0 && (
                      <Typography variant="caption" color="text.disabled">
                        −{formatMoney(abono.reembolsado)} reimb.
                      </Typography>
                    )}
                  </Box>
                </Box>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, 1fr)',
                    gap: 1,
                    pt: 1,
                    borderTop: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      Vendidos
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {abono.abonosVendidos}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      Stock neto
                    </Typography>
                    <Tooltip title="Vendidos / Disponibles (sin contar reembolsos)">
                      <Typography variant="body2" sx={{ fontWeight: 600, cursor: 'default' }}>
                        {abono.stockNeto}
                      </Typography>
                    </Tooltip>
                  </Box>
                </Box>
              </Paper>
            ))}
          </Box>
        </Box>
      </>
    )}
  </Box>
);

// ─── Sección de resumen global ────────────────────────────────────────────────

const ResumenGlobal = ({
  resumen,
  festivales,
}: {
  resumen: ResumenGlobalVentas;
  festivales: VentasFestival[];
}) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
    <StatGrid>
      <Stat label="Recaudación neta" value={formatMoney(resumen.totalRecaudado)} color="#2E7D32" />
      <Stat label="Reembolsado" value={formatMoney(resumen.totalReembolsado)} color="#C76060" />
      <Stat label="Facturación bruta" value={formatMoney(resumen.totalBruto)} />
      <Stat label="Abonos vendidos" value={resumen.totalAbonosVendidos.toLocaleString('es-ES')} />
      <Stat label="Abonos reembolsados" value={resumen.totalAbonosReembolsados.toLocaleString('es-ES')} color="#C76060" />
    </StatGrid>

    {festivales.length > 0 && (
      <>
        <Divider />
        <Box>
          <Typography variant="overline" color="text.secondary">
            Por festival
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
            {festivales.map((f) => (
              <Paper
                key={f.id_festival}
                elevation={0}
                sx={{ p: 1.5, border: '1px solid', borderColor: 'divider' }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 0.75 }}>
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {f.nombre}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {f.porcentajeOcupacion}% ocupación · {f.totalAbonosVendidos} abonos
                    </Typography>
                  </Box>
                  <Typography variant="body2" sx={{ fontWeight: 700, color: '#2E7D32', whiteSpace: 'nowrap' }}>
                    {formatMoney(f.totalRecaudado)}
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={Math.min(f.porcentajeOcupacion, 100)}
                  sx={{ borderRadius: 1, height: 5 }}
                />
              </Paper>
            ))}
          </Box>
        </Box>
      </>
    )}
  </Box>
);

const autorizadoComoEmpresa = (): boolean => {
  const token = getStoredToken();
  const user = getStoredUser();
  return Boolean(token) && user?.rol === 'EMPRESA';
};

// ─── Diálogo ventas de un festival ────────────────────────────────────────────

type VentasFestivalDialogProps = {
  festival: FestivalPropio | null;
  onClose: () => void;
};

export const VentasFestivalDialog = ({ festival, onClose }: VentasFestivalDialogProps) => {
  const [datos, setDatos] = useState<VentasFestival | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [descargando, setDescargando] = useState(false);

  const idFestival = festival?.id_festival ?? null;

  useReinicio(idFestival, () => {
    setCargando(true);
    setError(null);
  });

  useEffect(() => {
    if (idFestival === null) return;

    const cargar = async (): Promise<void> => {
      try {
        const res = await api.get<VentasResponse>('/festivales/ventas');
        const encontrado = res.data.festivales.find((f) => f.id_festival === idFestival) ?? null;
        setDatos(encontrado);
      } catch (err) {
        setError(getErrorMessage(err, 'Error al cargar las ventas'));
      } finally {
        setCargando(false);
      }
    };

    void cargar();
  }, [idFestival]);

  const handleDescargar = async (): Promise<void> => {
    if (!festival) return;
    if (!autorizadoComoEmpresa()) {
      setError('Necesitas iniciar sesión como empresa propietaria del festival para descargar el informe.');
      return;
    }
    setDescargando(true);
    setError(null);
    try {
      // Re-pedimos al servidor con el token; si está caducado o el rol no
      // es EMPRESA, el endpoint responderá 401/403 y no se descarga nada.
      const res = await api.get<VentasResponse>('/festivales/ventas');
      const fresco = res.data.festivales.find((f) => f.id_festival === festival.id_festival);
      if (!fresco) {
        setError('Este festival ya no tiene datos de ventas disponibles.');
        return;
      }
      const { exportarVentasFestival } = await import('../utils/excel');
      await exportarVentasFestival(fresco);
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo generar el Excel'));
    } finally {
      setDescargando(false);
    }
  };

  return (
    <Dialog open={Boolean(festival)} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle
        sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
      >
        <Box>
          💵 Gestión de ventas
          {festival && (
            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 400 }}>
              {festival.nombre}
            </Typography>
          )}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Button
            variant="outlined"
            size="small"
            startIcon={<DownloadIcon fontSize="small" />}
            onClick={() => void handleDescargar()}
            disabled={cargando || descargando || !datos}
          >
            {descargando ? 'Generando…' : 'Descargar Excel'}
          </Button>
          <IconButton size="small" onClick={onClose}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent sx={{ pb: 3 }}>
        {cargando && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        )}

        {error && <Alert severity="error">{error}</Alert>}

        {!cargando && !error && !datos && (
          <Paper
            elevation={0}
            sx={{ p: 3, border: '1px dashed', borderColor: 'divider', textAlign: 'center' }}
          >
            <Typography variant="body2" color="text.secondary">
              Este festival aún no tiene datos de ventas disponibles.
            </Typography>
            <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 0.5 }}>
              Los festivales en estado BORRADOR no generan ventas.
            </Typography>
          </Paper>
        )}

        {!cargando && datos && <ResumenFestival data={datos} />}
      </DialogContent>
    </Dialog>
  );
};

// ─── Diálogo informe económico global ─────────────────────────────────────────

type InformeGlobalDialogProps = {
  open: boolean;
  onClose: () => void;
};

export const InformeGlobalDialog = ({ open, onClose }: InformeGlobalDialogProps) => {
  const [datos, setDatos] = useState<VentasResponse | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [descargando, setDescargando] = useState(false);

  useReinicio(open ? 'abierto' : null, () => {
    setCargando(true);
    setError(null);
  });

  useEffect(() => {
    if (!open) return;

    const cargar = async (): Promise<void> => {
      try {
        const res = await api.get<VentasResponse>('/festivales/ventas');
        setDatos(res.data);
      } catch (err) {
        setError(getErrorMessage(err, 'Error al cargar el informe'));
      } finally {
        setCargando(false);
      }
    };

    void cargar();
  }, [open]);

  const handleDescargar = async (): Promise<void> => {
    if (!autorizadoComoEmpresa()) {
      setError('Necesitas iniciar sesión como empresa para descargar el informe.');
      return;
    }
    setDescargando(true);
    setError(null);
    try {
      const res = await api.get<VentasResponse>('/festivales/ventas');
      const fresco = res.data;
      if (fresco.festivales.length === 0) {
        setError('No hay festivales con datos de ventas que exportar.');
        return;
      }
      const { exportarVentasGlobal } = await import('../utils/excel');
      await exportarVentasGlobal(fresco.resumenGlobal, fresco.festivales);
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo generar el Excel'));
    } finally {
      setDescargando(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle
        sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
      >
        🪙 Informe económico global
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Button
            variant="outlined"
            size="small"
            startIcon={<DownloadIcon fontSize="small" />}
            onClick={() => void handleDescargar()}
            disabled={cargando || descargando || !datos || datos.festivales.length === 0}
          >
            {descargando ? 'Generando…' : 'Descargar Excel'}
          </Button>
          <IconButton size="small" onClick={onClose}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent sx={{ pb: 3 }}>
        {cargando && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        )}

        {error && <Alert severity="error">{error}</Alert>}

        {!cargando && datos && datos.festivales.length === 0 && (
          <Paper
            elevation={0}
            sx={{ p: 3, border: '1px dashed', borderColor: 'divider', textAlign: 'center' }}
          >
            <Typography variant="body2" color="text.secondary">
              Aún no hay festivales con datos de ventas.
            </Typography>
            <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 0.5 }}>
              Los festivales en estado BORRADOR no se incluyen en el informe.
            </Typography>
          </Paper>
        )}

        {!cargando && datos && datos.festivales.length > 0 && (
          <ResumenGlobal resumen={datos.resumenGlobal} festivales={datos.festivales} />
        )}
      </DialogContent>
    </Dialog>
  );
};
