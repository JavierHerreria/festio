import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Container,
  Paper,
  TextField,
  Typography,
} from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import api from '../utils/api';
import { getErrorMessage } from '../utils/errors';
import { setStoredSession } from '../utils/auth';
import type { Rol } from '../utils/auth';
import Logo from '../components/Logo';

type LoginForm = { correo: string; password: string };
type Errors = Partial<Record<keyof LoginForm, string>>;

const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const validate = (form: LoginForm): Errors => {
  const e: Errors = {};
  if (!EMAIL_REGEX.test(form.correo.trim())) e.correo = 'Correo inválido';
  if (!form.password) e.password = 'Introduce tu contraseña';
  return e;
};

const LoginPage = () => {
  const [formData, setFormData] = useState<LoginForm>({ correo: '', password: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const clearFieldError = (campo: keyof LoginForm): void => {
    setErrors((prev) => {
      if (!(campo in prev)) return prev;
      const next = { ...prev };
      delete next[campo];
      return next;
    });
  };

  const onBlur = (campo: keyof LoginForm): void => {
    const allErrs = validate(formData);
    setErrors((prev) => {
      const next = { ...prev };
      if (allErrs[campo]) {
        next[campo] = allErrs[campo];
      } else {
        delete next[campo];
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    const errs = validate(formData);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setCargando(true);

    try {
      const response = await api.post('/auth/login', formData);

      const { token, rol, correo, nombre, validada } = response.data as {
        token?: string;
        rol?: Rol;
        correo?: string;
        nombre?: string;
        validada?: boolean;
      };

      if (!token || !rol) {
        setApiError('Respuesta de login inválida');
        return;
      }

      setStoredSession(token, { rol, correo, nombre, validada });
      window.location.href = '/';
    } catch (err: unknown) {
      setApiError(getErrorMessage(err, 'Error al iniciar sesión'));
    } finally {
      setCargando(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: { xs: 3, md: 4 } }}>
      <Container maxWidth="sm">
        <Box sx={{ display: 'flex', justifyContent: 'center', mb: 3 }}>
          <Logo size="lg" />
        </Box>

        <Paper
          elevation={0}
          sx={{
            p: { xs: 2.5, md: 3 },
            bgcolor: 'background.paper',
            border: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
            Iniciar sesión
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Accede con tu correo y contraseña.
          </Typography>

          {apiError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {apiError}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit} noValidate>
            <TextField
              fullWidth
              label="Email"
              type="email"
              name="email"
              autoComplete="username"
              margin="normal"
              required
              value={formData.correo}
              onChange={(e) => {
                setFormData({ ...formData, correo: e.target.value });
                clearFieldError('correo');
              }}
              onBlur={() => onBlur('correo')}
              error={Boolean(errors.correo)}
              helperText={errors.correo}
              disabled={cargando}
            />

            <TextField
              fullWidth
              label="Contraseña"
              type="password"
              name="password"
              autoComplete="current-password"
              margin="normal"
              required
              value={formData.password}
              onChange={(e) => {
                setFormData({ ...formData, password: e.target.value });
                clearFieldError('password');
              }}
              onBlur={() => onBlur('password')}
              error={Boolean(errors.password)}
              helperText={errors.password}
              disabled={cargando}
            />

            <Button
              fullWidth
              variant="contained"
              type="submit"
              size="large"
              sx={{ mt: 2.5, py: 1.25 }}
              disabled={cargando}
            >
              {cargando ? 'Entrando…' : 'Entrar'}
            </Button>
          </Box>
        </Paper>

        <Typography
          variant="body2"
          color="text.secondary"
          align="center"
          sx={{ mt: 2 }}
        >
          ¿No tienes cuenta?{' '}
          <Typography
            component={RouterLink}
            to="/register"
            variant="body2"
            color="primary"
            sx={{ fontWeight: 600, textDecoration: 'none' }}
          >
            Regístrate
          </Typography>
        </Typography>
      </Container>
    </Box>
  );
};

export default LoginPage;
