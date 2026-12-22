import { Chip } from '@mui/material';
import type { ChipProps } from '@mui/material';
import type { EstadoFestival } from '../types/api';

type Props = {
  estado: EstadoFestival;
  size?: ChipProps['size'];
};

const CONFIG: Record<EstadoFestival, { label: string; bg: string; color: string }> = {
  BORRADOR:  { label: 'Borrador',   bg: '#FFF8E1', color: '#E65100' },
  ACTIVO:    { label: 'Activo',     bg: '#E8F5E9', color: '#2E7D32' },
  CANCELADO: { label: 'Cancelado',  bg: '#FAD4D4', color: '#C76060' },
  FINALIZADO:{ label: 'Finalizado', bg: '#F0F0F0', color: '#757575' },
};

const EstadoFestivalChip = ({ estado, size = 'small' }: Props) => {
  const { label, bg, color } = CONFIG[estado];
  return (
    <Chip
      label={label}
      size={size}
      sx={{
        bgcolor: bg,
        color,
        fontWeight: 600,
        border: 'none',
      }}
    />
  );
};

export default EstadoFestivalChip;
