import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { getErrorMessage } from '../utils/errors';
import { formatMoney } from '../utils/format';
import { encodeBase64 } from '../utils/payment';
import { useReinicio } from '../utils/useReinicio';
import AvisoPagoSimulado from './AvisoPagoSimulado';
import type { Abono, FestivalDetalle, FestivalPublico } from '../types/api';

type Props = {
  festival: FestivalPublico | null;
  onClose: () => void;
  onCompraExitosa?: () => void;
};

type Paso = 'seleccion' | 'pago';

type Tarjeta = {
  cardHolder: string;
  cardNumber: string;
  expiryDate: string;
  cvv: string;
};

type ErroresTarjeta = Partial<Record<keyof Tarjeta, string>>;

const TARJETA_INICIAL: Tarjeta = { cardHolder: '', cardNumber: '', expiryDate: '', cvv: '' };

// Sólo dígitos, máximo 19. El backend acepta 13–19.
const sanitizarCardNumber = (s: string): string => s.replace(/\D/g, '').slice(0, 19);

// Sólo dígitos, máximo 4 (CVV/CVC).
const sanitizarCvv = (s: string): string => s.replace(/\D/g, '').slice(0, 4);

// Acepta MM/YY mientras se escribe; auto-inserta la barra tras el segundo dígito.
const sanitizarExpiry = (s: string): string => {
  const digits = s.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
};

const validarCardHolder = (v: string): string | null => {
  const t = v.trim();
  if (t.length < 3) return 'Mínimo 3 caracteres';
  if (t.length > 150) return 'Máximo 150 caracteres';
  if (!/^[\p{L}\s'.-]+$/u.test(t)) return 'Sólo se permiten letras y espacios';
  return null;
};

const validarCardNumber = (v: string): string | null => {
  if (!/^\d{13,19}$/.test(v.trim())) return 'Debe tener entre 13 y 19 dígitos';
  return null;
};

const validarExpiry = (v: string): string | null => {
  const t = v.trim();
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(t)) return 'Formato MM/YY inválido';
  const [mm, yy] = t.split('/');
  const mes = Number(mm);
  const anio = 2000 + Number(yy);
  // La tarjeta es válida durante todo el mes indicado: vence el último día del mes.
  // Comparamos con el primer día del mes siguiente al de caducidad.
  const finVigencia = new Date(anio, mes, 1).getTime();
  if (finVigencia <= Date.now()) return 'La tarjeta está caducada';
  return null;
};

const validarCvv = (v: string): string | null => {
  if (!/^\d{3,4}$/.test(v.trim())) return 'Debe tener 3 o 4 dígitos';
  return null;
};

const validarTarjeta = (t: Tarjeta): ErroresTarjeta => {
  const e: ErroresTarjeta = {};
  const eHolder = validarCardHolder(t.cardHolder); if (eHolder) e.cardHolder = eHolder;
  const eCard = validarCardNumber(t.cardNumber); if (eCard) e.cardNumber = eCard;
  const eExp = validarExpiry(t.expiryDate); if (eExp) e.expiryDate = eExp;
  const eCvv = validarCvv(t.cvv); if (eCvv) e.cvv = eCvv;
  return e;
};

const ComprarEntradasDialog = ({ festival, onClose, onCompraExitosa }: Props) => {
  const navigate = useNavigate();
  const [paso, setPaso] = useState<Paso>('seleccion');

  // ── Paso 1: selección de abono ──
  const [abonos, setAbonos] = useState<Abono[]>([]);
  const [cargando, setCargando] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [idTipoAbono, setIdTipoAbono] = useState<number | ''>('');
  const [cantidad, setCantidad] = useState<string>('1');
  const [errorTipo, setErrorTipo] = useState<string | null>(null);
  const [errorCantidad, setErrorCantidad] = useState<string | null>(null);

  // ── Paso 2: pago ──
  const [tarjeta, setTarjeta] = useState<Tarjeta>(TARJETA_INICIAL);
  const [erroresTarjeta, setErroresTarjeta] = useState<ErroresTarjeta>({});
  const [pagando, setPagando] = useState(false);
  const [exito, setExito] = useState<string | null>(null);

  const abonoSeleccionado = abonos.find((a) => a.id_tipo_abono === idTipoAbono) ?? null;
  const total = abonoSeleccionado && Number(cantidad) > 0
    ? abonoSeleccionado.precio * Number(cantidad)
    : null;

  const idFestival = festival?.id_festival ?? null;

  // Reset al abrir / cambiar de festival
  useReinicio(idFestival, () => {
    setPaso('seleccion');
    setAbonos([]);
    setIdTipoAbono('');
    setCantidad('1');
    setErrorTipo(null);
    setErrorCantidad(null);
    setApiError(null);
    setTarjeta(TARJETA_INICIAL);
    setErroresTarjeta({});
    setExito(null);
    setCargando(true);
  });

  useEffect(() => {
    if (idFestival === null) return;

    const cargar = async (): Promise<void> => {
      try {
        const res = await api.get<FestivalDetalle>(`/festivales/${idFestival}`);
        setAbonos(res.data.abonos ?? []);
      } catch (err) {
        setApiError(getErrorMessage(err, 'Error al cargar los abonos'));
      } finally {
        setCargando(false);
      }
    };

    void cargar();
  }, [idFestival]);

  const handleClose = (): void => { if (pagando) return; onClose(); };

  // ── Paso 1: validar y avanzar ──
  const validarSeleccion = (): boolean => {
    let ok = true;
    if (idTipoAbono === '') { setErrorTipo('Selecciona un tipo de abono'); ok = false; }
    else { setErrorTipo(null); }
    const n = Number(cantidad);
    if (!cantidad || !Number.isInteger(n) || n <= 0) {
      setErrorCantidad('Debe ser un número entero positivo'); ok = false;
    } else if (abonoSeleccionado && n > abonoSeleccionado.stock) {
      setErrorCantidad(`Sólo quedan ${abonoSeleccionado.stock} disponibles`); ok = false;
    } else { setErrorCantidad(null); }
    return ok;
  };

  const handleContinuar = (): void => {
    if (!validarSeleccion()) return;
    setApiError(null);
    setPaso('pago');
  };

  // ── Paso 2: campos tarjeta ──
  const onChangeTarjeta = (campo: keyof Tarjeta, valor: string): void => {
    let v = valor;
    if (campo === 'cardNumber') v = sanitizarCardNumber(valor);
    else if (campo === 'cvv') v = sanitizarCvv(valor);
    else if (campo === 'expiryDate') v = sanitizarExpiry(valor);
    setTarjeta((prev) => ({ ...prev, [campo]: v }));
    setErroresTarjeta((prev) => {
      if (!(campo in prev)) return prev;
      const next = { ...prev }; delete next[campo]; return next;
    });
  };

  const onBlurTarjeta = (campo: keyof Tarjeta): void => {
    const errs = validarTarjeta(tarjeta);
    setErroresTarjeta((prev) => {
      const next = { ...prev };
      if (errs[campo]) next[campo] = errs[campo];
      else delete next[campo];
      return next;
    });
  };

  const handlePagar = async (): Promise<void> => {
    if (!abonoSeleccionado) return;
    const errs = validarTarjeta(tarjeta);
    if (Object.keys(errs).length > 0) { setErroresTarjeta(errs); return; }

    setPagando(true);
    setApiError(null);
    try {
      await api.post('/abonos', {
        id_tipo_abono: abonoSeleccionado.id_tipo_abono,
        cantidad: Number(cantidad),
        cardHolder: tarjeta.cardHolder.trim(),
        cardNumber: encodeBase64(tarjeta.cardNumber),
        expiryDate: tarjeta.expiryDate.trim(),
        cvv: encodeBase64(tarjeta.cvv),
      });
      setExito('¡Compra realizada correctamente!');
      onCompraExitosa?.();
    } catch (err) {
      setApiError(getErrorMessage(err, 'Error al procesar el pago'));
    } finally {
      setPagando(false);
    }
  };

  return (
    <Dialog open={Boolean(festival)} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
        {paso === 'pago' && !exito && (
          <IconButton size="small" onClick={() => setPaso('seleccion')} disabled={pagando}>
            <ArrowBackIcon fontSize="small" />
          </IconButton>
        )}
        <Box>
          {paso === 'seleccion' ? 'Comprar entradas' : exito ? 'Compra completada' : 'Datos de pago'}
          {festival && (
            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 400, mt: 0.25 }}>
              {festival.nombre}
            </Typography>
          )}
        </Box>
      </DialogTitle>

      <DialogContent>
        {apiError && <Alert severity="error" sx={{ mb: 2 }}>{apiError}</Alert>}
        {exito && <Alert severity="success" sx={{ mb: 2 }}>{exito}</Alert>}

        {/* ─── Paso 1 ─── */}
        {paso === 'seleccion' && !exito && (
          cargando ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress />
            </Box>
          ) : abonos.length === 0 && !apiError ? (
            <Alert severity="info">Este festival aún no tiene abonos a la venta.</Alert>
          ) : (
            <>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                Sólo puedes comprar un tipo de abono por transacción.
              </Typography>

              <Box sx={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 2, mt: 0.5 }}>
                <TextField
                  select
                  label="Tipo de abono"
                  required
                  value={idTipoAbono}
                  onChange={(e) => {
                    setIdTipoAbono(Number(e.target.value));
                    setErrorTipo(null);
                    setErrorCantidad(null);
                  }}
                  error={Boolean(errorTipo)}
                  helperText={errorTipo}
                >
                  {abonos.map((a) => (
                    <MenuItem key={a.id_tipo_abono} value={a.id_tipo_abono} disabled={a.stock === 0}>
                      {a.tipo_abono} — {formatMoney(a.precio)}
                      {a.stock === 0 ? ' (agotado)' : ''}
                    </MenuItem>
                  ))}
                </TextField>

                <TextField
                  label="Cantidad"
                  type="number"
                  required
                  value={cantidad}
                  onChange={(e) => { setCantidad(e.target.value); setErrorCantidad(null); }}
                  error={Boolean(errorCantidad)}
                  helperText={errorCantidad}
                  disabled={idTipoAbono === ''}
                  slotProps={{
                    htmlInput: { min: 1, step: 1, max: abonoSeleccionado?.stock ?? undefined, autoComplete: 'off' },
                  }}
                />
              </Box>

              {abonoSeleccionado?.descripcion && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
                  {abonoSeleccionado.descripcion}
                </Typography>
              )}

              {total !== null && (
                <Box
                  sx={{
                    mt: 2, p: 1.5, bgcolor: 'background.default', borderRadius: 1.5,
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  }}
                >
                  <Typography variant="body2" color="text.secondary">Total</Typography>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>{formatMoney(total)}</Typography>
                </Box>
              )}
            </>
          )
        )}

        {/* ─── Paso 2 ─── */}
        {paso === 'pago' && !exito && abonoSeleccionado && (
          <>
            <AvisoPagoSimulado />
            <Box
              sx={{
                mb: 2, p: 1.5, bgcolor: 'background.default', borderRadius: 1.5,
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}
            >
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                  {abonoSeleccionado.tipo_abono} × {cantidad}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Total a pagar
                </Typography>
              </Box>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                {formatMoney(total ?? 0)}
              </Typography>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <TextField
                label="Titular de la tarjeta"
                required
                value={tarjeta.cardHolder}
                onChange={(e) => onChangeTarjeta('cardHolder', e.target.value)}
                onBlur={() => onBlurTarjeta('cardHolder')}
                error={Boolean(erroresTarjeta.cardHolder)}
                helperText={erroresTarjeta.cardHolder}
                disabled={pagando}
                slotProps={{ htmlInput: { autoComplete: 'cc-name' } }}
                sx={{ gridColumn: '1 / -1' }}
              />

              <TextField
                label="Número de tarjeta"
                required
                value={tarjeta.cardNumber}
                onChange={(e) => onChangeTarjeta('cardNumber', e.target.value)}
                onBlur={() => onBlurTarjeta('cardNumber')}
                error={Boolean(erroresTarjeta.cardNumber)}
                helperText={erroresTarjeta.cardNumber ?? '13–19 dígitos'}
                disabled={pagando}
                placeholder="1234567890123456"
                slotProps={{ htmlInput: { inputMode: 'numeric', autoComplete: 'cc-number' } }}
                sx={{ gridColumn: '1 / -1' }}
              />

              <TextField
                label="Caducidad"
                placeholder="MM/YY"
                required
                value={tarjeta.expiryDate}
                onChange={(e) => onChangeTarjeta('expiryDate', e.target.value)}
                onBlur={() => onBlurTarjeta('expiryDate')}
                error={Boolean(erroresTarjeta.expiryDate)}
                helperText={erroresTarjeta.expiryDate}
                disabled={pagando}
                slotProps={{ htmlInput: { inputMode: 'numeric', autoComplete: 'cc-exp', maxLength: 5 } }}
              />

              <TextField
                label="CVV / CVC"
                type="password"
                required
                value={tarjeta.cvv}
                onChange={(e) => onChangeTarjeta('cvv', e.target.value)}
                onBlur={() => onBlurTarjeta('cvv')}
                error={Boolean(erroresTarjeta.cvv)}
                helperText={erroresTarjeta.cvv ?? '3 o 4 dígitos'}
                disabled={pagando}
                slotProps={{ htmlInput: { inputMode: 'numeric', autoComplete: 'cc-csc' } }}
              />
            </Box>
          </>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        {exito ? (
          <>
            <Button onClick={handleClose}>Cerrar</Button>
            <Button
              variant="contained"
              onClick={() => { onClose(); navigate('/historial'); }}
            >
              Ver mis entradas
            </Button>
          </>
        ) : paso === 'seleccion' ? (
          <>
            <Button onClick={handleClose}>Cancelar</Button>
            <Button
              variant="contained"
              onClick={handleContinuar}
              disabled={cargando || abonos.length === 0 || idTipoAbono === ''}
            >
              Continuar
            </Button>
          </>
        ) : (
          <>
            <Button onClick={handleClose} disabled={pagando}>Cancelar</Button>
            <Button variant="contained" onClick={() => void handlePagar()} disabled={pagando}>
              {pagando ? 'Procesando…' : `Pagar ${formatMoney(total ?? 0)}`}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default ComprarEntradasDialog;
