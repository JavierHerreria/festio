import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Paper,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import CloseIcon from '@mui/icons-material/Close';
import api from '../utils/api';
import { useReinicio } from '../utils/useReinicio';
import { getErrorMessage } from '../utils/errors';
import ConfirmDialog from './ConfirmDialog';
import { formatMoney } from '../utils/format';
import type { Abono, FestivalPropio } from '../types/api';

// ─── Tipos locales ────────────────────────────────────────────────────────────

type AbonoForm = {
  tipo_abono: string;
  descripcion: string;
  precio: string;
  stock: string;
};

type FormErrors = Partial<Record<keyof AbonoForm, string>>;

const FORM_INICIAL: AbonoForm = { tipo_abono: '', descripcion: '', precio: '', stock: '' };

// ─── Validación ───────────────────────────────────────────────────────────────

const validateForm = (form: AbonoForm): FormErrors => {
  const e: FormErrors = {};
  if (!form.tipo_abono.trim()) e.tipo_abono = 'El nombre es obligatorio';
  const precio = Number(form.precio);
  if (!form.precio || isNaN(precio) || precio <= 0) e.precio = 'Debe ser un número positivo';
  const stock = Number(form.stock);
  if (!form.stock || !Number.isInteger(stock) || stock <= 0) e.stock = 'Debe ser un entero positivo';
  return e;
};

// ─── Fila de abono en la lista ────────────────────────────────────────────────

type AbonoRowProps = {
  abono: Abono;
  editandoId: number | null;
  onEditar: () => void;
  onEliminar: () => void;
};

const AbonoRow = ({ abono, editandoId, onEditar, onEliminar }: AbonoRowProps) => {
  const esEditando = editandoId === abono.id_tipo_abono;

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: '1fr auto auto auto',
        alignItems: 'center',
        gap: 1.5,
        px: 2,
        py: 1.25,
        bgcolor: esEditando ? 'action.hover' : 'transparent',
        borderRadius: 1,
        '&:hover': { bgcolor: 'action.hover' },
      }}
    >
      <Box>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {abono.tipo_abono}
        </Typography>
        {abono.descripcion && (
          <Typography variant="caption" color="text.secondary">
            {abono.descripcion}
          </Typography>
        )}
      </Box>

      <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>
        {formatMoney(abono.precio)}
      </Typography>

      <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
        {abono.stock.toLocaleString('es-ES')} ud.
      </Typography>

      <Box sx={{ display: 'flex', gap: 0.5 }}>
        <Tooltip title="Editar">
          <IconButton size="small" onClick={onEditar} color={esEditando ? 'primary' : 'default'}>
            <EditIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Eliminar">
          <IconButton size="small" onClick={onEliminar} color="error">
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
};

// ─── Diálogo principal ────────────────────────────────────────────────────────

type Props = {
  festival: FestivalPropio | null;
  onClose: () => void;
};

const GestionarAbonosDialog = ({ festival, onClose }: Props) => {
  const [abonos, setAbonos] = useState<Abono[]>([]);
  const [cargando, setCargando] = useState(false);
  const [errorLista, setErrorLista] = useState<string | null>(null);

  const [form, setForm] = useState<AbonoForm>(FORM_INICIAL);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [editandoId, setEditandoId] = useState<number | null>(null);

  const [abonoAEliminar, setAbonoAEliminar] = useState<Abono | null>(null);
  const [eliminando, setEliminando] = useState(false);

  const open = Boolean(festival);

  const idFestival = festival?.id_festival ?? null;

  useReinicio(idFestival, () => {
    setCargando(true);
    setErrorLista(null);
  });

  useEffect(() => {
    if (idFestival === null) return;

    const cargarAbonos = async (): Promise<void> => {
      try {
        const res = await api.get<Abono[]>(`/festivales/${idFestival}/abonos`);
        setAbonos(res.data);
      } catch (err) {
        setErrorLista(getErrorMessage(err, 'Error al cargar abonos'));
      } finally {
        setCargando(false);
      }
    };

    void cargarAbonos();
  }, [idFestival]);

  const resetForm = (): void => {
    setForm(FORM_INICIAL);
    setFormErrors({});
    setApiError(null);
    setEditandoId(null);
  };

  const startEditar = (abono: Abono): void => {
    setEditandoId(abono.id_tipo_abono);
    setForm({
      tipo_abono: abono.tipo_abono,
      descripcion: abono.descripcion ?? '',
      precio: String(abono.precio),
      stock: String(abono.stock),
    });
    setFormErrors({});
    setApiError(null);
  };

  const onChange = (campo: keyof AbonoForm, valor: string): void => {
    setForm((prev) => ({ ...prev, [campo]: valor }));
    setFormErrors((prev) => {
      if (!(campo in prev)) return prev;
      const next = { ...prev };
      delete next[campo];
      return next;
    });
  };

  const onBlur = (campo: keyof AbonoForm): void => {
    const allErrs = validateForm(form);
    setFormErrors((prev) => {
      const next = { ...prev };
      if (allErrs[campo]) next[campo] = allErrs[campo];
      else delete next[campo];
      return next;
    });
  };

  const handleSubmit = async (): Promise<void> => {
    if (!festival) return;
    const errs = validateForm(form);
    if (Object.keys(errs).length > 0) { setFormErrors(errs); return; }

    setEnviando(true);
    setApiError(null);
    try {
      const body = {
        tipo_abono: form.tipo_abono.trim(),
        ...(form.descripcion.trim() && { descripcion: form.descripcion.trim() }),
        precio: Number(form.precio),
        stock: Number(form.stock),
      };

      if (editandoId !== null) {
        const res = await api.patch<Abono>(`/abonos/${editandoId}`, body);
        setAbonos((prev) => prev.map((a) => (a.id_tipo_abono === editandoId ? res.data : a)));
      } else {
        const res = await api.post<Abono>(`/festivales/${festival.id_festival}/abonos`, body);
        setAbonos((prev) => [...prev, res.data]);
      }

      resetForm();
    } catch (err) {
      setApiError(getErrorMessage(err, editandoId ? 'Error al actualizar el abono' : 'Error al crear el abono'));
    } finally {
      setEnviando(false);
    }
  };

  const confirmarEliminar = async (): Promise<void> => {
    if (!abonoAEliminar) return;
    setEliminando(true);
    try {
      await api.delete(`/abonos/${abonoAEliminar.id_tipo_abono}`);
      setAbonos((prev) => prev.filter((a) => a.id_tipo_abono !== abonoAEliminar.id_tipo_abono));
      if (editandoId === abonoAEliminar.id_tipo_abono) resetForm();
      setAbonoAEliminar(null);
    } catch (err) {
      setApiError(getErrorMessage(err, 'Error al eliminar el abono'));
      setAbonoAEliminar(null);
    } finally {
      setEliminando(false);
    }
  };

  const handleClose = (): void => {
    if (enviando || eliminando) return;
    resetForm();
    onClose();
  };

  return (
    <>
      <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            Gestionar abonos
            {festival && (
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 400 }}>
                {festival.nombre}
              </Typography>
            )}
          </Box>
          <IconButton size="small" onClick={handleClose}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pb: 3 }}>

          {/* Lista de abonos existentes */}
          <Box>
            <Typography variant="overline" color="text.secondary">
              Abonos creados
            </Typography>

            {cargando && (
              <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
                Cargando…
              </Typography>
            )}

            {errorLista && <Alert severity="error" sx={{ mt: 1 }}>{errorLista}</Alert>}

            {!cargando && !errorLista && abonos.length === 0 && (
              <Paper elevation={0} sx={{ p: 2, border: '1px dashed', borderColor: 'divider', textAlign: 'center', mt: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Todavía no hay abonos. Crea el primero abajo.
                </Typography>
              </Paper>
            )}

            {!cargando && abonos.length > 0 && (
              <Paper elevation={0} sx={{ border: '1px solid', borderColor: 'divider', mt: 1, overflow: 'hidden' }}>
                {/* Cabecera de la tabla */}
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr auto auto auto', gap: 1.5, px: 2, py: 0.75, bgcolor: 'background.default' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>NOMBRE</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>PRECIO</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>STOCK</Typography>
                  <Box />
                </Box>
                <Divider />
                {abonos.map((abono, i) => (
                  <Box key={abono.id_tipo_abono}>
                    {i > 0 && <Divider />}
                    <AbonoRow
                      abono={abono}
                      editandoId={editandoId}
                      onEditar={() => startEditar(abono)}
                      onEliminar={() => setAbonoAEliminar(abono)}
                    />
                  </Box>
                ))}
              </Paper>
            )}
          </Box>

          <Divider />

          {/* Formulario crear / editar */}
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
              <Typography variant="overline" color="text.secondary">
                {editandoId ? 'Editar abono' : 'Nuevo abono'}
              </Typography>
              {editandoId && (
                <Button size="small" onClick={resetForm}>
                  Cancelar edición
                </Button>
              )}
            </Box>

            {apiError && <Alert severity="error" sx={{ mb: 1.5 }}>{apiError}</Alert>}

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <TextField
                label="Nombre del abono"
                required
                autoComplete="off"
                value={form.tipo_abono}
                onChange={(e) => onChange('tipo_abono', e.target.value)}
                onBlur={() => onBlur('tipo_abono')}
                error={Boolean(formErrors.tipo_abono)}
                helperText={formErrors.tipo_abono}
                disabled={enviando}
                sx={{ gridColumn: '1 / -1' }}
              />

              <TextField
                label="Descripción"
                autoComplete="off"
                value={form.descripcion}
                onChange={(e) => onChange('descripcion', e.target.value)}
                disabled={enviando}
                sx={{ gridColumn: '1 / -1' }}
              />

              <TextField
                label="Precio (€)"
                type="number"
                required
                autoComplete="off"
                value={form.precio}
                onChange={(e) => onChange('precio', e.target.value)}
                onBlur={() => onBlur('precio')}
                error={Boolean(formErrors.precio)}
                helperText={formErrors.precio}
                disabled={enviando}
                slotProps={{ htmlInput: { min: 0.01, step: 0.01 } }}
              />

              <TextField
                label="Stock (unidades)"
                type="number"
                required
                autoComplete="off"
                value={form.stock}
                onChange={(e) => onChange('stock', e.target.value)}
                onBlur={() => onBlur('stock')}
                error={Boolean(formErrors.stock)}
                helperText={formErrors.stock}
                disabled={enviando}
                slotProps={{ htmlInput: { min: 1, step: 1 } }}
              />
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
              <Button variant="contained" disabled={enviando} onClick={() => void handleSubmit()}>
                {enviando
                  ? (editandoId ? 'Guardando…' : 'Creando…')
                  : (editandoId ? 'Guardar cambios' : 'Crear abono')}
              </Button>
            </Box>
          </Box>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(abonoAEliminar)}
        title="Eliminar abono"
        body={`¿Seguro que quieres eliminar "${abonoAEliminar?.tipo_abono}"? Solo es posible si no tiene compras asociadas.`}
        confirmLabel="Eliminar"
        confirmColor="error"
        loading={eliminando}
        onConfirm={() => void confirmarEliminar()}
        onCancel={() => setAbonoAEliminar(null)}
      />
    </>
  );
};

export default GestionarAbonosDialog;
