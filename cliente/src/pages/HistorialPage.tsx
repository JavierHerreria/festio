import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Divider,
  MenuItem,
  Paper,
  Select,
  Typography,
} from '@mui/material';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import LocalPhoneOutlinedIcon from '@mui/icons-material/LocalPhoneOutlined';
import MailOutlineIcon from '@mui/icons-material/EmailOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import { QRCodeSVG } from 'qrcode.react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { getErrorMessage } from '../utils/errors';
import { formatMoney } from '../utils/format';
import Logo from '../components/Logo';
import UserMenu from '../components/UserMenu';
import RecargarSaldoDialog from '../components/RecargarSaldoDialog';
import type { CompraHistorico, EstadoFestival } from '../types/api';

type PerfilCliente = {
  correo: string;
  telefono: string | null;
  nombre: string | null;
  apellidos: string | null;
};

type EntradaItem = {
  id_entrada: number;
  codigo_qr: string;
  saldo: number;
  compra: CompraHistorico;
};

type FiltroEvento = 'todos' | 'futuros' | 'pasados';

const FILTRO_LABELS: Record<FiltroEvento, string> = {
  todos: 'Todos los eventos',
  futuros: 'Eventos futuros',
  pasados: 'Eventos pasados',
};

const formatFechaEvento = (iso: string): string => {
  const fecha = new Date(iso);
  const dia = fecha.getDate();
  const mes = fecha.toLocaleDateString('es-ES', { month: 'long' });
  const anio = fecha.getFullYear();
  const hora = String(fecha.getHours()).padStart(2, '0');
  const min = String(fecha.getMinutes()).padStart(2, '0');
  const mesCap = mes.charAt(0).toUpperCase() + mes.slice(1);
  return `${dia} de ${mesCap}, ${anio} - ${hora}:${min}h`;
};

// ─── Card de una entrada ──────────────────────────────────────────────────────

type EntradaCardProps = {
  entrada: EntradaItem;
  perfil: PerfilCliente;
  onRecargar: (entrada: EntradaItem) => void;
  onSolicitarReembolso: (entrada: EntradaItem) => void;
  reembolsoEnCurso: boolean;
};

// El backend rechaza recargas en festivales CANCELADO/FINALIZADO o
// compras REEMBOLSADAS. Reflejamos esa restricción en el front.
const ESTADOS_NO_RECARGABLES: EstadoFestival[] = ['CANCELADO', 'FINALIZADO'];

const EntradaCard = ({ entrada, perfil, onRecargar, onSolicitarReembolso, reembolsoEnCurso }: EntradaCardProps) => {
  const tipoAbono = entrada.compra.tipo_abono;
  const festival = tipoAbono?.festival ?? null;
  const nombreCompleto = [perfil.nombre, perfil.apellidos].filter(Boolean).join(' ') || '—';

  const compraReembolsada = entrada.compra.estado === 'REEMBOLSADA';
  const festivalNoRecargable = festival ? ESTADOS_NO_RECARGABLES.includes(festival.estado) : true;
  const recargaDisponible = !compraReembolsada && !festivalNoRecargable;
  const festivalCancelado = festival?.estado === 'CANCELADO';
  const puedeReembolso = entrada.compra.reembolsable;

  return (
    <Paper
      elevation={0}
      sx={{
        border: festivalCancelado ? '2px solid' : '1px solid',
        borderColor: festivalCancelado ? 'error.main' : 'divider',
        borderRadius: 3,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
      }}
    >
      {festivalCancelado && (
        <Box
          sx={{
            bgcolor: 'error.main',
            color: 'common.white',
            py: 0.5,
            textAlign: 'center',
            fontWeight: 700,
            fontSize: '0.8rem',
            letterSpacing: 1,
          }}
        >
          CANCELADO
        </Box>
      )}
      {/* Cabecera con QR */}
      <Box
        sx={{
          bgcolor: 'primary.main',
          py: 3,
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        <Box sx={{ p: 1.25, bgcolor: '#FFFFFF', borderRadius: 1 }}>
          <QRCodeSVG value={entrada.codigo_qr} size={130} level="M" />
        </Box>
      </Box>

      <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25, flex: 1 }}>
        {/* Tipo de abono */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <ConfirmationNumberOutlinedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            {tipoAbono?.tipo_abono ?? 'Abono'}
          </Typography>
        </Box>

        {/* Descripción del abono */}
        {tipoAbono?.descripcion && (
          <Typography variant="body2" color="text.secondary">
            {tipoAbono.descripcion}
          </Typography>
        )}

        {/* Datos del titular */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, mt: 0.5 }}>
          <RowIcon icon={<PersonOutlineOutlinedIcon fontSize="small" />} text={nombreCompleto} bold />
          <RowIcon icon={<LocalPhoneOutlinedIcon fontSize="small" />} text={perfil.telefono ?? '—'} />
          <RowIcon icon={<MailOutlineIcon fontSize="small" />} text={perfil.correo} />
        </Box>

        <Divider sx={{ my: 0.5 }} />

        {/* Datos del evento */}
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block' }}>
            Evento
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.75 }}>
            {festival?.nombre ?? 'Festival no disponible'}
          </Typography>
          {festival && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <RowIcon
                icon={<CalendarMonthOutlinedIcon fontSize="small" />}
                text={formatFechaEvento(festival.fecha_ini)}
              />
              <RowIcon
                icon={<LocationOnOutlinedIcon fontSize="small" />}
                text={festival.ubicacion ?? 'Por confirmar'}
              />
            </Box>
          )}
        </Box>

        {/* Saldo cashless + recargar */}
        <Box
          sx={{
            mt: 'auto',
            p: 1.25,
            bgcolor: 'background.default',
            borderRadius: 1.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.2 }}>
              Saldo cashless
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
              {formatMoney(entrada.saldo)}
            </Typography>
          </Box>
          <Button
            variant="contained"
            size="small"
            onClick={() => onRecargar(entrada)}
            disabled={!recargaDisponible}
          >
            Recargar
          </Button>
        </Box>

        {festivalCancelado && (
          <Button
            variant="outlined"
            color="error"
            size="small"
            fullWidth
            onClick={() => onSolicitarReembolso(entrada)}
            disabled={!puedeReembolso || reembolsoEnCurso}
          >
            {reembolsoEnCurso
              ? 'Tramitando…'
              : compraReembolsada
                ? 'Reembolso tramitado'
                : 'Solicitar reembolso'}
          </Button>
        )}
      </Box>
    </Paper>
  );
};

const RowIcon = ({ icon, text, bold = false }: { icon: React.ReactNode; text: string; bold?: boolean }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
    <Box sx={{ color: 'text.secondary', display: 'flex' }}>{icon}</Box>
    <Typography variant="body2" sx={{ fontWeight: bold ? 600 : 400, color: bold ? 'text.primary' : 'text.secondary' }}>
      {text}
    </Typography>
  </Box>
);

// ─── Página principal ────────────────────────────────────────────────────────

const HistorialPage = () => {
  const navigate = useNavigate();
  const [perfil, setPerfil] = useState<PerfilCliente | null>(null);
  const [compras, setCompras] = useState<CompraHistorico[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<FiltroEvento>('todos');
  // Momento con el que se separan los eventos futuros de los pasados
  const [ahora, setAhora] = useState(() => Date.now());
  const [entradaRecargar, setEntradaRecargar] = useState<EntradaItem | null>(null);
  const [reembolsando, setReembolsando] = useState<number | null>(null);
  const [reembolsoMsg, setReembolsoMsg] = useState<{ tipo: 'success' | 'error'; texto: string } | null>(null);

  useEffect(() => {
    const cargar = async (): Promise<void> => {
      try {
        const [perfilRes, historicoRes] = await Promise.all([
          api.get<PerfilCliente>('/usuarios/me'),
          api.get<{ compras: CompraHistorico[] }>('/abonos/historico'),
        ]);
        setPerfil(perfilRes.data);
        setCompras(historicoRes.data.compras ?? []);
      } catch (err) {
        setError(getErrorMessage(err, 'Error al cargar el histórico'));
      } finally {
        setCargando(false);
      }
    };

    void cargar();
  }, []);

  const solicitarReembolso = async (item: EntradaItem): Promise<void> => {
    const nombre = item.compra.tipo_abono?.festival?.nombre ?? 'este festival';
    const idCompra = item.compra.id_compra;
    setReembolsando(idCompra);
    setReembolsoMsg(null);
    try {
      await api.post(`/abonos/${idCompra}/devolucion`);
      setCompras((prev) =>
        prev.map((c) =>
          c.id_compra === idCompra ? { ...c, estado: 'REEMBOLSADA', reembolsable: false } : c,
        ),
      );
      setReembolsoMsg({ tipo: 'success', texto: `Reembolso tramitado para "${nombre}".` });
    } catch (err) {
      setReembolsoMsg({ tipo: 'error', texto: getErrorMessage(err, 'No se pudo tramitar el reembolso') });
    } finally {
      setReembolsando(null);
    }
  };


  // Aplana las compras en entradas individuales y las ordena por la fecha
  // de inicio del festival más próxima (asc). Las que no tengan festival
  // asociado quedan al final.
  const entradas = useMemo<EntradaItem[]>(() => {
    const items: EntradaItem[] = [];
    compras.forEach((compra) => {
      compra.entrada.forEach((e) => {
        items.push({ ...e, compra });
      });
    });
    const filtrados = items.filter((it) => {
      if (filtro === 'todos') return true;
      const fin = it.compra.tipo_abono?.festival?.fecha_fin;
      if (!fin) return false;
      const finTs = new Date(fin).getTime();
      return filtro === 'futuros' ? finTs >= ahora : finTs < ahora;
    });
    return filtrados.sort((a, b) => {
      const fa = a.compra.tipo_abono?.festival?.fecha_ini;
      const fb = b.compra.tipo_abono?.festival?.fecha_ini;
      if (!fa && !fb) return 0;
      if (!fa) return 1;
      if (!fb) return -1;
      return new Date(fa).getTime() - new Date(fb).getTime();
    });
  }, [compras, filtro, ahora]);

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: { xs: 3, md: 4 } }}>
      <Container maxWidth="lg">

        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 4 }}>
          <Logo size="sm" showSlogan={false} />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Button variant="outlined" size="small" onClick={() => navigate('/cliente')}
              sx={{ color: 'text.secondary', borderColor: 'divider' }}>
              ← Volver al catálogo
            </Button>
            <UserMenu variant="inline" />
          </Box>
        </Box>

        <Box sx={{ mb: 3, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 800, mb: 0.5 }}>
              Mis Entradas
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Historial completo de todas tus entradas y abonos adquiridos
              {!cargando && !error && (
                <>
                  {' · '}
                  <Box component="span" sx={{ fontWeight: 600 }}>
                    {entradas.length} entrada{entradas.length !== 1 ? 's' : ''}
                  </Box>
                </>
              )}
            </Typography>
          </Box>

          <Select
            value={filtro}
            onChange={(e) => { setFiltro(e.target.value as FiltroEvento); setAhora(Date.now()); }}
            size="small"
            sx={{ minWidth: 180, bgcolor: 'background.paper' }}
          >
            {(Object.keys(FILTRO_LABELS) as FiltroEvento[]).map((key) => (
              <MenuItem key={key} value={key}>{FILTRO_LABELS[key]}</MenuItem>
            ))}
          </Select>
        </Box>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {reembolsoMsg && (
          <Alert severity={reembolsoMsg.tipo} sx={{ mb: 2 }} onClose={() => setReembolsoMsg(null)}>
            {reembolsoMsg.texto}
          </Alert>
        )}

        {cargando && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        )}

        {!cargando && !error && entradas.length === 0 && (
          <Paper elevation={0} sx={{ p: 4, border: '1px dashed', borderColor: 'divider', textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              {filtro === 'todos'
                ? 'Todavía no has comprado ningún abono. Vuelve al catálogo para empezar.'
                : `No tienes entradas para ${FILTRO_LABELS[filtro].toLowerCase()}.`}
            </Typography>
          </Paper>
        )}

        {!cargando && !error && entradas.length > 0 && perfil && (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(2, 1fr)',
                md: 'repeat(3, 1fr)',
                lg: 'repeat(4, 1fr)',
              },
              gap: 2.5,
            }}
          >
            {entradas.map((e) => (
              <EntradaCard
                key={e.id_entrada}
                entrada={e}
                perfil={perfil}
                onRecargar={setEntradaRecargar}
                onSolicitarReembolso={(item) => { void solicitarReembolso(item); }}
                reembolsoEnCurso={reembolsando === e.compra.id_compra}
              />
            ))}
          </Box>
        )}
      </Container>

      <RecargarSaldoDialog
        entrada={
          entradaRecargar
            ? {
                id_entrada: entradaRecargar.id_entrada,
                codigo_qr: entradaRecargar.codigo_qr,
                saldo: entradaRecargar.saldo,
                abonoNombre: entradaRecargar.compra.tipo_abono?.tipo_abono ?? undefined,
              }
            : null
        }
        onClose={() => setEntradaRecargar(null)}
        onRecargado={(idEntrada, nuevoSaldo) => {
          setCompras((prev) =>
            prev.map((compra) => ({
              ...compra,
              entrada: compra.entrada.map((e) =>
                e.id_entrada === idEntrada ? { ...e, saldo: nuevoSaldo } : e,
              ),
            })),
          );
        }}
      />
    </Box>
  );
};

export default HistorialPage;
