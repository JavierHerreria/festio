import type { ReactNode } from 'react';
import { Alert, Box, Button, CircularProgress } from '@mui/material';

type Props = {
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  children: ReactNode;
};

/**
 * Renderiza un spinner mientras está cargando, un Alert si hay error
 * (opcionalmente con botón de reintentar) o el contenido si todo va bien.
 * Evita repetir el mismo bloque if/else en cada página.
 */
const AsyncSection = ({ loading, error, onRetry, children }: Props) => {
  if (loading) {
    return (
      <Box sx={{ textAlign: 'center', my: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert
        severity="error"
        action={
          onRetry ? (
            <Button color="inherit" size="small" onClick={onRetry}>
              Reintentar
            </Button>
          ) : undefined
        }
      >
        {error}
      </Alert>
    );
  }

  return <>{children}</>;
};

export default AsyncSection;
