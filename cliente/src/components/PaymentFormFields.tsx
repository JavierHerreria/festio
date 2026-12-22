import { Box, TextField } from '@mui/material';
import type { TarjetaInput } from '../utils/payment';

type Props = {
  value: TarjetaInput;
  onChange: (next: TarjetaInput) => void;
  disabled?: boolean;
};

/**
 * Bloque de inputs para datos de tarjeta. Componente controlado: el padre
 * mantiene el estado, este sólo pinta los campos. Útil en compra de abonos
 * y en recarga cashless.
 */
const PaymentFormFields = ({ value, onChange, disabled = false }: Props) => {
  const update = (campo: keyof TarjetaInput, nuevo: string): void => {
    onChange({ ...value, [campo]: nuevo });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <TextField
        label="Titular de la tarjeta"
        name="cc-name"
        autoComplete="cc-name"
        value={value.cardHolder}
        onChange={(e) => update('cardHolder', e.target.value)}
        disabled={disabled}
        fullWidth
        required
      />

      <TextField
        label="Número de tarjeta"
        type="password"
        name="cc-number"
        autoComplete="cc-number"
        value={value.cardNumber}
        onChange={(e) => update('cardNumber', e.target.value)}
        disabled={disabled}
        fullWidth
        required
        slotProps={{ htmlInput: { inputMode: 'numeric' } }}
        helperText="Se codifica en Base64 antes de enviarse al backend."
      />

      <Box sx={{ display: 'flex', gap: 2 }}>
        <TextField
          label="Caducidad"
          placeholder="MM/YY"
          name="cc-exp"
          autoComplete="cc-exp"
          value={value.expiryDate}
          onChange={(e) => update('expiryDate', e.target.value)}
          disabled={disabled}
          fullWidth
          required
          slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 5 } }}
        />

        <TextField
          label="CVV/CVC"
          type="password"
          name="cc-csc"
          autoComplete="cc-csc"
          value={value.cvv}
          onChange={(e) => update('cvv', e.target.value)}
          disabled={disabled}
          fullWidth
          required
          slotProps={{ htmlInput: { inputMode: 'numeric' } }}
        />
      </Box>
    </Box>
  );
};

export default PaymentFormFields;
