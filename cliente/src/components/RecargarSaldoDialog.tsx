import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material';
import api from '../utils/api';
import { getErrorMessage } from '../utils/errors';
import { formatMoney } from '../utils/format';
import {
  encodeBase64,
  sanitizarCardNumber,
  sanitizarCvv,
  sanitizarExpiry,
  validarTarjetaCampos,
  type ErroresTarjeta,
  type TarjetaInput,
} from '../utils/payment';
import AvisoPagoSimulado from './AvisoPagoSimulado';

type EntradaRecarga = {
  id_entrada: number;
  codigo_qr: string;
  saldo: number;
  abonoNombre?: string;
};

type Props = {
  entrada: EntradaRecarga | null;
  onClose: () => void;
  onRecargado: (id_entrada: number, nuevoSaldo: number) => void;
};

const TARJETA_INICIAL: TarjetaInput = { cardHolder: '', cardNumber: '', expiryDate: '', cvv: '' };

const RecargarSaldoDialog = ({ entrada, onClose, onRecargado }: Props) => {
  const [monto, setMonto] = useState<string>('20');
  const [errorMonto, setErrorMonto] = useState<string | null>(null);

  const [tarjeta, setTarjeta] = useState<TarjetaInput>(TARJETA_INICIAL);
  const [erroresTarjeta, setErroresTarjeta] = useState<ErroresTarjeta>({});
  const [pagando, setPagando] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);

  // Reinicia el formulario al abrir. Se compara el id porque el padre crea un
  // objeto entrada nuevo en cada render, también al actualizar el saldo.
  const idActual = entrada?.id_entrada ?? null;
  const [idAnterior, setIdAnterior] = useState<number | null>(null);
  if (idActual !== idAnterior) {
    setIdAnterior(idActual);
    if (idActual !== null) {
      setMonto('20');
      setErrorMonto(null);
      setTarjeta(TARJETA_INICIAL);
      setErroresTarjeta({});
      setApiError(null);
      setExito(null);
      setConfirmando(false);
    }
  }

  const handleClose = (): void => { if (pagando) return; onClose(); };

  const onChangeTarjeta = (campo: keyof TarjetaInput, valor: string): void => {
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

  const onBlurTarjeta = (campo: keyof TarjetaInput): void => {
    const errs = validarTarjetaCampos(tarjeta);
    setErroresTarjeta((prev) => {
      const next = { ...prev };
      if (errs[campo]) next[campo] = errs[campo];
      else delete next[campo];
      return next;
    });
  };

  const validarMonto = (): boolean => {
    const n = Number(monto);
    if (!monto || isNaN(n) || n <= 0) {
      setErrorMonto('Introduce una cantidad mayor que 0');
      return false;
    }
    setErrorMonto(null);
    return true;
  };

  const handleSolicitarRecarga = (): void => {
    const errs = validarTarjetaCampos(tarjeta);
    const montoOk = validarMonto();
    if (Object.keys(errs).length > 0) { setErroresTarjeta(errs); }
    if (Object.keys(errs).length > 0 || !montoOk) return;
    setConfirmando(true);
  };

  const handleRecargar = async (): Promise<void> => {
    if (!entrada) return;
    setConfirmando(false);
    setPagando(true);
    setApiError(null);
    try {
      const res = await api.post<{ saldo: number; recargado: number }>(
        `/entradas/qr/${encodeURIComponent(entrada.codigo_qr)}/recargas`,
        {
          monto: Number(monto),
          cardHolder: tarjeta.cardHolder.trim(),
          cardNumber: encodeBase64(tarjeta.cardNumber),
          expiryDate: tarjeta.expiryDate.trim(),
          cvv: encodeBase64(tarjeta.cvv),
        },
      );
      const nuevoSaldo = Number(res.data.saldo);
      setExito(`Saldo recargado. Nuevo saldo: ${formatMoney(nuevoSaldo)}`);
      onRecargado(entrada.id_entrada, nuevoSaldo);
    } catch (err) {
      setApiError(getErrorMessage(err, 'Error al recargar el saldo'));
    } finally {
      setPagando(false);
    }
  };

  return (
    <Dialog open={Boolean(entrada)} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>
        Recargar saldo cashless
        {entrada && (
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 400, mt: 0.25 }}>
            {entrada.abonoNombre ?? 'Entrada'} · saldo actual {formatMoney(entrada.saldo)}
          </Typography>
        )}
      </DialogTitle>
      <DialogContent>
        {apiError && <Alert severity="error" sx={{ mb: 2 }}>{apiError}</Alert>}
        {exito && <Alert severity="success" sx={{ mb: 2 }}>{exito}</Alert>}

        {!exito && (
          <>
            <AvisoPagoSimulado />
            <TextField
              label="Cantidad a recargar (€)"
              type="number"
              required
              value={monto}
              onChange={(e) => { setMonto(e.target.value); setErrorMonto(null); }}
              error={Boolean(errorMonto)}
              helperText={errorMonto}
              disabled={pagando}
              sx={{ mt: 1.5, mb: 2 }}
              slotProps={{ htmlInput: { min: 1, step: 1, autoComplete: 'off' } }}
            />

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
          <Button variant="contained" onClick={handleClose}>Cerrar</Button>
        ) : (
          <>
            <Button onClick={handleClose} disabled={pagando}>Cancelar</Button>
            <Button variant="contained" onClick={handleSolicitarRecarga} disabled={pagando}>
              {pagando ? 'Procesando…' : `Recargar ${formatMoney(Number(monto) || 0)}`}
            </Button>
          </>
        )}
      </DialogActions>

      <Dialog open={confirmando} onClose={() => setConfirmando(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Confirmar recarga</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 1 }}>
            Este dinero no podrá ser reembolsado en caso de que el festival se cancele.
          </Alert>
          <Typography variant="body2" color="text.secondary">
            Vas a recargar <Box component="span" sx={{ fontWeight: 700, color: 'text.primary' }}>{formatMoney(Number(monto) || 0)}</Box> en tu pulsera cashless.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setConfirmando(false)}>Cancelar</Button>
          <Button variant="contained" onClick={() => void handleRecargar()}>Aceptar</Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  );
};

export default RecargarSaldoDialog;
