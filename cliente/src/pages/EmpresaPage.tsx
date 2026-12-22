import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Select,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import SettingsIcon from '@mui/icons-material/Settings';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { useReinicio } from '../utils/useReinicio';
import { getErrorMessage, getFieldErrors } from '../utils/errors';
import { clearStoredSession, getStoredToken, setStoredSession, useStoredUser } from '../utils/auth';
import Logo from '../components/Logo';
import EstadoFestivalChip from '../components/EstadoFestivalChip';
import ConfirmDialog from '../components/ConfirmDialog';
import GestionarAbonosDialog from '../components/GestionarAbonosDialog';
import GestionarArtistasDialog from '../components/GestionarArtistasDialog';
import { VentasFestivalDialog, InformeGlobalDialog } from '../components/VentasDialog';
import ArtistasMiniPreview from '../components/ArtistasMiniPreview';
import UserMenu from '../components/UserMenu';
import { formatDate } from '../utils/format';
import type { FestivalPropio } from '../types/api';

type FiltroFecha = 'todos' | 'futuros' | 'pasados';

const FILTRO_LABELS: Record<FiltroFecha, string> = {
  todos: 'Todos',
  futuros: 'Futuros',
  pasados: 'Pasados',
};

type FiltroEstado = 'todos' | 'borradores' | 'disponibles' | 'cancelados';

const FILTRO_ESTADO_LABELS: Record<FiltroEstado, string> = {
  todos: 'Todos',
  borradores: 'Borradores',
  disponibles: 'Disponibles',
  cancelados: 'Cancelados',
};

const aplicarFiltro = (festivales: FestivalPropio[], filtro: FiltroFecha): FestivalPropio[] => {
  if (filtro === 'todos') return festivales;
  const ahora = new Date().setHours(0, 0, 0, 0);
  return festivales.filter((f) => {
    const fin = new Date(f.fecha_fin).getTime();
    return filtro === 'futuros' ? fin >= ahora : fin < ahora;
  });
};

const aplicarFiltroEstado = (
  festivales: FestivalPropio[],
  filtro: FiltroEstado,
): FestivalPropio[] => {
  if (filtro === 'todos') return festivales;
  if (filtro === 'borradores') return festivales.filter((f) => f.estado === 'BORRADOR');
  if (filtro === 'disponibles') return festivales.filter((f) => f.estado === 'ACTIVO');
  return festivales.filter((f) => f.estado === 'CANCELADO');
};

const diasHastaInicio = (fecha_ini: string): number =>
  (new Date(fecha_ini).getTime() - Date.now()) / (1000 * 60 * 60 * 24);

// Convierte un ISO string del backend al formato que espera el input datetime-local
const toDatetimeLocal = (iso: string): string => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// ─── Diálogo crear festival ───────────────────────────────────────────────────

type FestivalForm = {
  nombre: string;
  ubicacion: string;
  descripcion: string;
  aforo: string;
  fecha_ini: string;
  fecha_fin: string;
};
type FormErrors = Partial<Record<keyof FestivalForm, string>>;

const FORM_INICIAL: FestivalForm = {
  nombre: '', ubicacion: '', descripcion: '', aforo: '', fecha_ini: '', fecha_fin: '',
};

const validateForm = (form: FestivalForm): FormErrors => {
  const e: FormErrors = {};
  if (form.nombre.trim().length < 3) e.nombre = 'Mínimo 3 caracteres';
  if (form.ubicacion.trim().length < 3) e.ubicacion = 'Mínimo 3 caracteres';
  const aforo = Number(form.aforo);
  if (!form.aforo || !Number.isInteger(aforo) || aforo <= 0) e.aforo = 'Debe ser un número entero positivo';
  if (!form.fecha_ini) {
    e.fecha_ini = 'Indica la fecha y hora de inicio';
  } else if (new Date(form.fecha_ini) <= new Date()) {
    e.fecha_ini = 'Debe ser una fecha futura';
  }
  if (!form.fecha_fin) {
    e.fecha_fin = 'Indica la fecha y hora de fin';
  } else if (form.fecha_ini && new Date(form.fecha_fin) <= new Date(form.fecha_ini)) {
    e.fecha_fin = 'Debe ser posterior a la fecha de inicio';
  }
  return e;
};

type CrearFestivalDialogProps = {
  open: boolean;
  onClose: () => void;
  onCreado: (festival: FestivalPropio) => void;
};

const CrearFestivalDialog = ({ open, onClose, onCreado }: CrearFestivalDialogProps) => {
  const [form, setForm] = useState<FestivalForm>(FORM_INICIAL);
  const [errors, setErrors] = useState<FormErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const reset = (): void => { setForm(FORM_INICIAL); setErrors({}); setApiError(null); };
  const handleClose = (): void => { if (cargando) return; reset(); onClose(); };

  const onChange = (campo: keyof FestivalForm, valor: string): void => {
    setForm((prev) => ({ ...prev, [campo]: valor }));
    setErrors((prev) => { if (!(campo in prev)) return prev; const next = { ...prev }; delete next[campo]; return next; });
  };

  const onBlur = (campo: keyof FestivalForm): void => {
    const allErrs = validateForm(form);
    setErrors((prev) => {
      const next = { ...prev };
      if (allErrs[campo]) next[campo] = allErrs[campo];
      else delete next[campo];
      return next;
    });
  };

  const handleSubmit = async (): Promise<void> => {
    const errs = validateForm(form);
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    setCargando(true);
    setApiError(null);
    try {
      const body = {
        nombre: form.nombre.trim(),
        ubicacion: form.ubicacion.trim(),
        ...(form.descripcion.trim() && { descripcion: form.descripcion.trim() }),
        aforo: Number(form.aforo),
        fecha_ini: form.fecha_ini + ':00',
        fecha_fin: form.fecha_fin + ':00',
      };
      const res = await api.post<FestivalPropio>('/festivales', body);
      // El backend no devuelve los campos extra aún; los inicializamos a 0
      const nuevo: FestivalPropio = { ...res.data, num_artistas: 0, entradas_vendidas: 0, stock_total: 0 };
      reset();
      onCreado(nuevo);
    } catch (err) {
      const fieldErrs = getFieldErrors(err);
      if (fieldErrs) setErrors(fieldErrs);
      else setApiError(getErrorMessage(err, 'Error al crear el festival'));
    } finally {
      setCargando(false);
    }
  };

  const FULL = { gridColumn: '1 / -1' } as const;

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>Nuevo festival</DialogTitle>
      <DialogContent>
        {apiError && <Alert severity="error" sx={{ mb: 2 }}>{apiError}</Alert>}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2, mt: 0.5 }}>
          <TextField label="Nombre" required autoComplete="off" value={form.nombre}
            onChange={(e) => onChange('nombre', e.target.value)} onBlur={() => onBlur('nombre')}
            error={Boolean(errors.nombre)} helperText={errors.nombre} disabled={cargando} sx={FULL} />
          <TextField label="Ubicación" required autoComplete="off" value={form.ubicacion}
            onChange={(e) => onChange('ubicacion', e.target.value)} onBlur={() => onBlur('ubicacion')}
            error={Boolean(errors.ubicacion)} helperText={errors.ubicacion} disabled={cargando} sx={FULL} />
          <TextField label="Descripción" autoComplete="off" value={form.descripcion}
            onChange={(e) => onChange('descripcion', e.target.value)}
            disabled={cargando} multiline rows={2} sx={FULL} />
          <TextField label="Aforo" type="number" required autoComplete="off" value={form.aforo}
            onChange={(e) => onChange('aforo', e.target.value)} onBlur={() => onBlur('aforo')}
            error={Boolean(errors.aforo)} helperText={errors.aforo} disabled={cargando}
            slotProps={{ htmlInput: { min: 1, step: 1 } }} />
          <Box />
          <TextField label="Fecha y hora de inicio" type="datetime-local" required autoComplete="off" value={form.fecha_ini}
            onChange={(e) => onChange('fecha_ini', e.target.value)} onBlur={() => onBlur('fecha_ini')}
            error={Boolean(errors.fecha_ini)} helperText={errors.fecha_ini} disabled={cargando}
            slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label="Fecha y hora de fin" type="datetime-local" required autoComplete="off" value={form.fecha_fin}
            onChange={(e) => onChange('fecha_fin', e.target.value)} onBlur={() => onBlur('fecha_fin')}
            error={Boolean(errors.fecha_fin)} helperText={errors.fecha_fin} disabled={cargando}
            slotProps={{ inputLabel: { shrink: true } }} />
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={handleClose} disabled={cargando}>Cancelar</Button>
        <Button variant="contained" disabled={cargando} onClick={() => void handleSubmit()}>
          {cargando ? 'Creando…' : 'Crear festival'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// ─── Diálogo editar festival ──────────────────────────────────────────────────

type EditarFestivalDialogProps = {
  festival: FestivalPropio | null;
  onClose: () => void;
  onGuardado: (actualizado: FestivalPropio) => void;
};

const validateEditForm = (form: FestivalForm): FormErrors => {
  const e: FormErrors = {};
  if (form.nombre.trim().length < 3) e.nombre = 'Mínimo 3 caracteres';
  if (form.ubicacion.trim().length < 3) e.ubicacion = 'Mínimo 3 caracteres';
  const aforo = Number(form.aforo);
  if (!form.aforo || !Number.isInteger(aforo) || aforo <= 0) e.aforo = 'Debe ser un número entero positivo';
  if (!form.fecha_ini) e.fecha_ini = 'Indica la fecha y hora de inicio';
  if (!form.fecha_fin) {
    e.fecha_fin = 'Indica la fecha y hora de fin';
  } else if (form.fecha_ini && new Date(form.fecha_fin) <= new Date(form.fecha_ini)) {
    e.fecha_fin = 'Debe ser posterior a la fecha de inicio';
  }
  return e;
};

const EditarFestivalDialog = ({ festival, onClose, onGuardado }: EditarFestivalDialogProps) => {
  const [form, setForm] = useState<FestivalForm>(FORM_INICIAL);
  const [errors, setErrors] = useState<FormErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  // Poblar el formulario cada vez que se abre con un festival distinto
  useReinicio(festival?.id_festival ?? null, () => {
    if (!festival) return;
    setForm({
      nombre: festival.nombre,
      ubicacion: festival.ubicacion ?? '',
      descripcion: festival.descripcion ?? '',
      aforo: String(festival.aforo),
      fecha_ini: toDatetimeLocal(festival.fecha_ini),
      fecha_fin: toDatetimeLocal(festival.fecha_fin),
    });
    setErrors({});
    setApiError(null);
  });

  const handleClose = (): void => { if (cargando) return; onClose(); };

  const onChange = (campo: keyof FestivalForm, valor: string): void => {
    setForm((prev) => ({ ...prev, [campo]: valor }));
    setErrors((prev) => { if (!(campo in prev)) return prev; const next = { ...prev }; delete next[campo]; return next; });
  };

  const onBlur = (campo: keyof FestivalForm): void => {
    const allErrs = validateEditForm(form);
    setErrors((prev) => {
      const next = { ...prev };
      if (allErrs[campo]) next[campo] = allErrs[campo];
      else delete next[campo];
      return next;
    });
  };

  const handleSubmit = async (): Promise<void> => {
    if (!festival) return;
    const errs = validateEditForm(form);
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    setCargando(true);
    setApiError(null);
    try {
      const body = {
        nombre: form.nombre.trim(),
        ubicacion: form.ubicacion.trim(),
        descripcion: form.descripcion.trim() || undefined,
        aforo: Number(form.aforo),
        fecha_ini: form.fecha_ini + ':00',
        fecha_fin: form.fecha_fin + ':00',
      };
      const res = await api.patch(`/festivales/${festival.id_festival}`, body);
      const actualizado: FestivalPropio = {
        ...(res.data as FestivalPropio),
        num_artistas: festival.num_artistas,
        entradas_vendidas: festival.entradas_vendidas,
        stock_total: festival.stock_total,
      };
      onGuardado(actualizado);
    } catch (err) {
      const fieldErrs = getFieldErrors(err);
      if (fieldErrs) setErrors(fieldErrs);
      else setApiError(getErrorMessage(err, 'Error al guardar los cambios'));
    } finally {
      setCargando(false);
    }
  };

  const FULL = { gridColumn: '1 / -1' } as const;

  return (
    <Dialog open={Boolean(festival)} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>Modificar festival</DialogTitle>
      <DialogContent>
        {apiError && <Alert severity="error" sx={{ mb: 2 }}>{apiError}</Alert>}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2, mt: 0.5 }}>
          <TextField label="Nombre" required autoComplete="off" value={form.nombre}
            onChange={(e) => onChange('nombre', e.target.value)} onBlur={() => onBlur('nombre')}
            error={Boolean(errors.nombre)} helperText={errors.nombre} disabled={cargando} sx={FULL} />
          <TextField label="Ubicación" required autoComplete="off" value={form.ubicacion}
            onChange={(e) => onChange('ubicacion', e.target.value)} onBlur={() => onBlur('ubicacion')}
            error={Boolean(errors.ubicacion)} helperText={errors.ubicacion} disabled={cargando} sx={FULL} />
          <TextField label="Descripción" autoComplete="off" value={form.descripcion}
            onChange={(e) => onChange('descripcion', e.target.value)}
            disabled={cargando} multiline rows={2} sx={FULL} />
          <TextField label="Aforo" type="number" required autoComplete="off" value={form.aforo}
            onChange={(e) => onChange('aforo', e.target.value)} onBlur={() => onBlur('aforo')}
            error={Boolean(errors.aforo)} helperText={errors.aforo} disabled={cargando}
            slotProps={{ htmlInput: { min: 1, step: 1 } }} />
          <Box />
          <TextField label="Fecha y hora de inicio" type="datetime-local" required autoComplete="off" value={form.fecha_ini}
            onChange={(e) => onChange('fecha_ini', e.target.value)} onBlur={() => onBlur('fecha_ini')}
            error={Boolean(errors.fecha_ini)} helperText={errors.fecha_ini} disabled={cargando}
            slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label="Fecha y hora de fin" type="datetime-local" required autoComplete="off" value={form.fecha_fin}
            onChange={(e) => onChange('fecha_fin', e.target.value)} onBlur={() => onBlur('fecha_fin')}
            error={Boolean(errors.fecha_fin)} helperText={errors.fecha_fin} disabled={cargando}
            slotProps={{ inputLabel: { shrink: true } }} />
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={handleClose} disabled={cargando}>Cancelar</Button>
        <Button variant="contained" disabled={cargando} onClick={() => void handleSubmit()}>
          {cargando ? 'Guardando…' : 'Guardar cambios'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// ─── Card festival ────────────────────────────────────────────────────────────

type GearAction = 'artistas' | 'abonos' | 'ventas' | 'modificar' | 'cancelar';

type FestivalCardProps = {
  festival: FestivalPropio;
  accionando: boolean;
  artistasRefreshKey: number;
  onPublicar: () => void;
  onGearAction: (action: GearAction, festival: FestivalPropio) => void;
};

const FestivalCard = ({ festival, accionando, artistasRefreshKey, onPublicar, onGearAction }: FestivalCardProps) => {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  const dias = diasHastaInicio(festival.fecha_ini);
  const puedeEditar = dias > 3 && festival.estado !== 'CANCELADO' && festival.estado !== 'FINALIZADO';
  const puedeCancelar = dias > 3 && (festival.estado === 'BORRADOR' || festival.estado === 'ACTIVO');
  const tooltip3dias = 'No disponible: quedan 3 días o menos para el inicio';

  const closeMenu = (): void => setAnchor(null);

  const handleAction = (action: GearAction): void => {
    closeMenu();
    onGearAction(action, festival);
  };

  return (
    <Paper
      elevation={0}
      sx={{ p: 2.5, border: '1px solid', borderColor: 'divider', display: 'flex', flexDirection: 'column', gap: 1.5 }}
    >
      {/* Cabecera: nombre + estado + gear */}
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.3, flex: 1 }}>
          {festival.nombre}
        </Typography>
        <EstadoFestivalChip estado={festival.estado} />
        <Tooltip title="Configuración">
          <IconButton size="small" onClick={(e) => setAnchor(e.currentTarget)} sx={{ ml: 0.5 }}>
            <SettingsIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>

      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={closeMenu}>
        <MenuItem onClick={() => handleAction('artistas')}>
          <ListItemIcon>🎤</ListItemIcon>
          <ListItemText>Gestionar artistas</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => handleAction('abonos')}>
          <ListItemIcon>🎟️</ListItemIcon>
          <ListItemText>Gestionar abonos</ListItemText>
        </MenuItem>
        <Tooltip title={festival.estado === 'BORRADOR' ? 'No disponible en festivales en borrador' : ''} placement="left">
          <span>
            <MenuItem onClick={() => handleAction('ventas')} disabled={festival.estado === 'BORRADOR'}>
              <ListItemIcon>💵</ListItemIcon>
              <ListItemText>Gestión de ventas</ListItemText>
            </MenuItem>
          </span>
        </Tooltip>
        <Divider />
        <Tooltip title={!puedeEditar ? tooltip3dias : ''} placement="left">
          <span>
            <MenuItem onClick={() => handleAction('modificar')} disabled={!puedeEditar}>
              <ListItemIcon>✏️</ListItemIcon>
              <ListItemText>Modificar datos</ListItemText>
            </MenuItem>
          </span>
        </Tooltip>
        <Tooltip title={!puedeCancelar ? (!puedeEditar ? tooltip3dias : 'No se puede cancelar en este estado') : ''} placement="left">
          <span>
            <MenuItem onClick={() => handleAction('cancelar')} disabled={!puedeCancelar} sx={{ color: 'error.main' }}>
              <ListItemIcon sx={{ color: 'error.main' }}>🚫</ListItemIcon>
              <ListItemText>Cancelar festival</ListItemText>
            </MenuItem>
          </span>
        </Tooltip>
      </Menu>

      <Divider />

      {/* Datos con emoji */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: 1 }}>
        <DataItem emoji="📅" label="Fechas" value={`${formatDate(festival.fecha_ini)} → ${formatDate(festival.fecha_fin)}`} />
        <DataItem emoji="📍" label="Ubicación" value={festival.ubicacion ?? 'N/A'} />
        <DataItem emoji="👥" label="Aforo" value={festival.aforo.toLocaleString('es-ES')} />
        <DataItem emoji="🎟️" label="Entradas vendidas" value={`${festival.entradas_vendidas} / ${festival.stock_total}`} />
      </Box>

      {/* Preview artistas */}
      <Box>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.75 }}>
          🎤 ARTISTAS
        </Typography>
        <ArtistasMiniPreview
          idFestival={festival.id_festival}
          numArtistas={festival.num_artistas}
          refreshKey={artistasRefreshKey}
        />
      </Box>

      {/* Acción principal visible */}
      {festival.estado === 'BORRADOR' && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 0.5 }}>
          <Button variant="contained" size="small" disabled={accionando} onClick={onPublicar}>
            Publicar
          </Button>
        </Box>
      )}
    </Paper>
  );
};

type DataItemProps = { emoji: string; label: string; value: string };
const DataItem = ({ emoji, label, value }: DataItemProps) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
    <Box sx={{ fontSize: 18, lineHeight: 1 }}>{emoji}</Box>
    <Box>
      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500, display: 'block' }}>
        {label}
      </Typography>
      <Typography variant="body2">{value}</Typography>
    </Box>
  </Box>
);

// ─── Pantalla de verificación pendiente ───────────────────────────────────────

const PendienteDeVerificacion = ({ onLogout }: { onLogout: () => void }) => {
  const user = useStoredUser();

  // La sesión guarda el estado del último login. Se pregunta al servidor por si
  // la empresa ya está verificada, para no obligarla a volver a entrar.
  useEffect(() => {
    api
      .get<{ validada: boolean }>('/usuarios/me')
      .then((res) => {
        const token = getStoredToken();
        if (res.data.validada && token && user) {
          setStoredSession(token, { ...user, validada: true });
        }
      })
      .catch(() => { /* sigue pendiente */ });
  }, [user]);

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Container maxWidth="xs">
        <Box sx={{ display: 'flex', justifyContent: 'center', mb: 3 }}>
          <Logo size="md" showSlogan={false} />
        </Box>
        <Paper elevation={0} sx={{ p: 3, border: '1px solid', borderColor: 'divider', textAlign: 'center' }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>Cuenta pendiente de verificación</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Un administrador revisará tu solicitud antes de que puedas operar en la plataforma.
            Te notificaremos cuando sea aprobada.
          </Typography>
          <Button variant="outlined" size="small" onClick={onLogout}>Cerrar sesión</Button>
        </Paper>
      </Container>
    </Box>
  );
};

// ─── Página principal ─────────────────────────────────────────────────────────

const EmpresaPage = () => {
  const navigate = useNavigate();
  const user = useStoredUser();

  const [festivales, setFestivales] = useState<FestivalPropio[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<FiltroFecha>('todos');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('todos');
  const [accionando, setAccionando] = useState<number | null>(null);
  const [festivalaACancelar, setFestivalaACancelar] = useState<FestivalPropio | null>(null);
  const [festivalaEditar, setFestivalaEditar] = useState<FestivalPropio | null>(null);
  const [festivalAbonos, setFestivalAbonos] = useState<FestivalPropio | null>(null);
  const [festivalArtistas, setFestivalArtistas] = useState<FestivalPropio | null>(null);
  const [festivalVentas, setFestivalVentas] = useState<FestivalPropio | null>(null);
  const [informeGlobalAbierto, setInformeGlobalAbierto] = useState(false);
  const [artistasRefreshKeys, setArtistasRefreshKeys] = useState<Record<number, number>>({});
  const [dialogoCrearAbierto, setDialogoCrearAbierto] = useState(false);

  const handleLogout = (): void => { clearStoredSession(); navigate('/login'); };

  const validada = user?.validada;

  useEffect(() => {
    if (!validada) return;

    const cargar = async (): Promise<void> => {
      try {
        const res = await api.get<FestivalPropio[]>('/festivales/propios');
        const ahora = Date.now();
        const ordenados = [...res.data].sort(
          (a, b) =>
            Math.abs(new Date(a.fecha_ini).getTime() - ahora) -
            Math.abs(new Date(b.fecha_ini).getTime() - ahora),
        );
        setFestivales(ordenados);
      } catch (err) {
        setError(getErrorMessage(err, 'Error al cargar festivales'));
      } finally {
        setCargando(false);
      }
    };

    void cargar();
  }, [validada]);

  const handlePublicar = async (festival: FestivalPropio): Promise<void> => {
    setAccionando(festival.id_festival);
    try {
      await api.put(`/festivales/${festival.id_festival}/publicar`);
      setFestivales((prev) =>
        prev.map((f) => f.id_festival === festival.id_festival ? { ...f, estado: 'ACTIVO' } : f),
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Error al publicar festival'));
    } finally {
      setAccionando(null);
    }
  };

  const confirmarCancelar = async (): Promise<void> => {
    if (!festivalaACancelar) return;
    const festival = festivalaACancelar;
    setAccionando(festival.id_festival);
    try {
      await api.put(`/festivales/${festival.id_festival}/cancelar`);
      setFestivales((prev) =>
        prev.map((f) => f.id_festival === festival.id_festival ? { ...f, estado: 'CANCELADO' } : f),
      );
      setFestivalaACancelar(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Error al cancelar festival'));
      setFestivalaACancelar(null);
    } finally {
      setAccionando(null);
    }
  };

  const handleGearAction = (action: GearAction, festival: FestivalPropio): void => {
    if (action === 'cancelar') setFestivalaACancelar(festival);
    if (action === 'modificar') setFestivalaEditar(festival);
    if (action === 'abonos') setFestivalAbonos(festival);
    if (action === 'artistas') setFestivalArtistas(festival);
    if (action === 'ventas') setFestivalVentas(festival);
  };

  if (!user?.validada) return <PendienteDeVerificacion onLogout={handleLogout} />;

  const festivalesFiltrados = aplicarFiltroEstado(aplicarFiltro(festivales, filtro), filtroEstado);

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: { xs: 3, md: 4 } }}>
      <Container maxWidth="md">

        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 4 }}>
          <Logo size="sm" showSlogan={false} />
          <Typography variant="overline" color="text.secondary">Panel de promotora</Typography>
          <UserMenu variant="inline" />
        </Box>

        {/* Barra de título + controles */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2.5 }}>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            Mis festivales
            {!cargando && (
              <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1.5 }}>
                {festivalesFiltrados.length} resultado{festivalesFiltrados.length !== 1 ? 's' : ''}
              </Typography>
            )}
          </Typography>

          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
            <Select value={filtro} onChange={(e) => setFiltro(e.target.value as FiltroFecha)}
              size="small" sx={{ minWidth: 130, bgcolor: 'background.paper' }}>
              {(Object.keys(FILTRO_LABELS) as FiltroFecha[]).map((key) => (
                <MenuItem key={key} value={key}>{FILTRO_LABELS[key]}</MenuItem>
              ))}
            </Select>
            <Select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value as FiltroEstado)}
              size="small" sx={{ minWidth: 140, bgcolor: 'background.paper' }}>
              {(Object.keys(FILTRO_ESTADO_LABELS) as FiltroEstado[]).map((key) => (
                <MenuItem key={key} value={key}>{FILTRO_ESTADO_LABELS[key]}</MenuItem>
              ))}
            </Select>
            <Button
              variant="outlined"
              size="small"
              onClick={() => setInformeGlobalAbierto(true)}
              sx={{ color: 'text.secondary', borderColor: 'divider', whiteSpace: 'nowrap' }}
            >
              🪙 Informe global
            </Button>
            <Button variant="contained" size="small" onClick={() => setDialogoCrearAbierto(true)}>
              + Nuevo festival
            </Button>
          </Box>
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
              {filtro === 'todos' && filtroEstado === 'todos'
                ? 'Todavía no tienes ningún festival creado.'
                : 'No hay festivales que coincidan con los filtros.'}
            </Typography>
          </Paper>
        )}

        {!cargando && !error && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {festivalesFiltrados.map((festival) => (
              <FestivalCard
                key={festival.id_festival}
                festival={festival}
                accionando={accionando === festival.id_festival}
                artistasRefreshKey={artistasRefreshKeys[festival.id_festival] ?? 0}
                onPublicar={() => void handlePublicar(festival)}
                onGearAction={handleGearAction}
              />
            ))}
          </Box>
        )}
      </Container>

      <ConfirmDialog
        open={Boolean(festivalaACancelar)}
        title="Cancelar festival"
        body={`¿Seguro que quieres cancelar "${festivalaACancelar?.nombre}"? Esta acción no se puede deshacer.`}
        confirmLabel="Cancelar festival"
        confirmColor="error"
        loading={accionando === festivalaACancelar?.id_festival}
        onConfirm={() => void confirmarCancelar()}
        onCancel={() => setFestivalaACancelar(null)}
      />

      <EditarFestivalDialog
        festival={festivalaEditar}
        onClose={() => setFestivalaEditar(null)}
        onGuardado={(actualizado) => {
          setFestivales((prev) =>
            prev.map((f) => f.id_festival === actualizado.id_festival ? actualizado : f),
          );
          setFestivalaEditar(null);
        }}
      />

      <GestionarAbonosDialog
        festival={festivalAbonos}
        onClose={() => setFestivalAbonos(null)}
      />

      <GestionarArtistasDialog
        festival={festivalArtistas}
        festivales={festivales}
        onClose={() => setFestivalArtistas(null)}
        onCartelCambiado={(idFestival, delta) => {
          setFestivales((prev) =>
            prev.map((f) =>
              f.id_festival === idFestival
                ? { ...f, num_artistas: f.num_artistas + delta }
                : f,
            ),
          );
          setArtistasRefreshKeys((prev) => ({
            ...prev,
            [idFestival]: (prev[idFestival] ?? 0) + 1,
          }));
        }}
      />

      <CrearFestivalDialog
        open={dialogoCrearAbierto}
        onClose={() => setDialogoCrearAbierto(false)}
        onCreado={(festival) => {
          setFestivales((prev) => [...prev, festival]);
          setDialogoCrearAbierto(false);
        }}
      />

      <VentasFestivalDialog
        festival={festivalVentas}
        onClose={() => setFestivalVentas(null)}
      />

      <InformeGlobalDialog
        open={informeGlobalAbierto}
        onClose={() => setInformeGlobalAbierto(false)}
      />
    </Box>
  );
};

export default EmpresaPage;
