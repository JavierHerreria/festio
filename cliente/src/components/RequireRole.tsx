import { Navigate, useNavigate } from 'react-router-dom';
import { Box, Button, Paper, Typography } from '@mui/material';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { useStoredUser, type Rol } from '../utils/auth';

type Props = {
  /** Uno o varios roles permitidos. Si se omite, sólo exige que haya sesión. */
  rol?: Rol | Rol[];
  children: React.ReactNode;
};

export const SinPermisos = () => {
  const navigate = useNavigate();
  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: 'background.default',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 3,
      }}
    >
      <Paper
        elevation={0}
        sx={{
          p: { xs: 3, sm: 5 },
          maxWidth: 440,
          width: '100%',
          textAlign: 'center',
          border: '1px solid',
          borderColor: 'divider',
        }}
      >
        <LockOutlinedIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 1.5 }} />
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
          No tienes permisos para entrar aquí.
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Tu rol actual no puede acceder a esta página.
        </Typography>
        <Button variant="contained" onClick={() => navigate('/', { replace: true })}>
          Volver al inicio
        </Button>
      </Paper>
    </Box>
  );
};

/**
 * Bloquea el acceso a rutas que requieren autenticación y opcionalmente un rol
 * concreto. Si no hay sesión redirige a /login. Si hay sesión pero con un rol
 * que no encaja, muestra un mensaje de "sin permisos".
 */
const RequireRole = ({ rol, children }: Props) => {
  const user = useStoredUser();
  if (!user) return <Navigate to="/login" replace />;
  if (rol) {
    const permitidos = Array.isArray(rol) ? rol : [rol];
    if (!permitidos.includes(user.rol)) return <SinPermisos />;
  }
  return <>{children}</>;
};

export default RequireRole;
