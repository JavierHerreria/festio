import { type ReactNode, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  TextField,
} from '@mui/material';
import { useReinicio } from '../utils/useReinicio';

type Props = {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmColor?: 'primary' | 'error' | 'warning' | 'success';
  loading?: boolean;
  /** Si se indica, el botón de confirmar queda bloqueado hasta que el usuario
   *  escriba exactamente esta cadena en el campo de texto. */
  requireText?: string;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * Diálogo genérico de confirmación. Se usa para acciones destructivas o
 * irreversibles (cancelar festival, eliminar abono, solicitar devolución…).
 * Con `requireText` el usuario debe escribir una palabra exacta para continuar.
 */
const ConfirmDialog = ({
  open,
  title,
  body,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  confirmColor = 'primary',
  loading = false,
  requireText,
  onConfirm,
  onCancel,
}: Props) => {
  const [typed, setTyped] = useState('');

  // Limpiar el campo cada vez que se abre el diálogo
  useReinicio(open ? 'abierto' : null, () => setTyped(''));

  const canConfirm = !requireText || typed === requireText;

  return (
    <Dialog open={open} onClose={loading ? undefined : onCancel} maxWidth="xs" fullWidth>
      <DialogTitle>{title}</DialogTitle>

      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {typeof body === 'string' ? (
          <DialogContentText>{body}</DialogContentText>
        ) : (
          body
        )}

        {requireText && (
          <TextField
            autoFocus
            size="small"
            autoComplete="off"
            label={`Escribe "${requireText}" para continuar`}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            disabled={loading}
            error={typed.length > 0 && typed !== requireText}
          />
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>

        <Button
          onClick={onConfirm}
          color={confirmColor}
          variant="contained"
          disabled={loading || !canConfirm}
        >
          {loading ? 'Procesando…' : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ConfirmDialog;
