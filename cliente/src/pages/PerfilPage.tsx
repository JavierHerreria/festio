import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Divider,
  Paper,
  TextField,
  Typography,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { getErrorMessage } from '../utils/errors';
import { clearStoredSession, useStoredUser } from '../utils/auth';
import Logo from '../components/Logo';
import UserMenu from '../components/UserMenu';
import ConfirmDialog from '../components/ConfirmDialog';

type PerfilDTO = {
  correo: string;
  telefono: string | null;
  nombre: string | null;
  apellidos: string | null;
};

const TELEFONO_REGEX = /^[+\d][\d\s]{5,19}$/;

const PerfilPage = () => {
  const navigate = useNavigate();
  const user = useStoredUser();

  const [perfil, setPerfil] = useState<PerfilDTO | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  // Al incrementarse, vuelve a pedir el perfil al servidor
  const [recargas, setRecargas] = useState(0);

  // Form
  const [nombre, setNombre] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [telefono, setTelefono] = useState('');
  const [errores, setErrores] = useState<Partial<Record<'nombre' | 'apellidos' | 'telefono', string>>>({});

  const [guardando, setGuardando] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [mensajeOk, setMensajeOk] = useState<string | null>(null);

  // Dar de baja
  const [confirmBaja, setConfirmBaja] = useState(false);
  const [dandoBaja, setDandoBaja] = useState(false);

  const esEmpresa = user?.rol === 'EMPRESA';
  const labelNombre = esEmpresa ? 'Razón social' : 'Nombre';
  const labelApellidos = esEmpresa ? 'Persona de contacto' : 'Apellidos';

  useEffect(() => {
    const cargar = async (): Promise<void> => {
      try {
        const res = await api.get<PerfilDTO>('/usuarios/me');
        setPerfil(res.data);
        setNombre(res.data.nombre ?? '');
        setApellidos(res.data.apellidos ?? '');
        setTelefono(res.data.telefono ?? '');
      } catch (err) {
        setErrorCarga(getErrorMessage(err, 'Error al cargar el perfil'));
      } finally {
        setCargando(false);
      }
    };

    void cargar();
  }, [recargas]);

  const validar = (): boolean => {
    const e: typeof errores = {};
    if (!nombre.trim()) e.nombre = 'Obligatorio';
    else if (nombre.trim().length < 2) e.nombre = 'Mínimo 2 caracteres';
    if (!apellidos.trim()) e.apellidos = 'Obligatorio';
    else if (apellidos.trim().length < 2) e.apellidos = 'Mínimo 2 caracteres';
    if (telefono.trim() && !TELEFONO_REGEX.test(telefono.trim())) {
      e.telefono = 'Teléfono no válido';
    }
    setErrores(e);
    return Object.keys(e).length === 0;
  };

  const handleGuardar = async (): Promise<void> => {
    if (!validar()) return;
    setGuardando(true);
    setApiError(null);
    setMensajeOk(null);
    try {
      await api.put('/usuarios/me', {
        nombre: nombre.trim(),
        apellidos: apellidos.trim(),
        telefono: telefono.trim() || undefined,
      });
      setMensajeOk('Perfil actualizado correctamente');
      // refrescar perfil para reflejar lo que devuelve el server
      setCargando(true);
      setErrorCarga(null);
      setRecargas((n) => n + 1);
    } catch (err) {
      setApiError(getErrorMessage(err, 'Error al guardar el perfil'));
    } finally {
      setGuardando(false);
    }
  };

  const handleDarseDeBaja = async (): Promise<void> => {
    setDandoBaja(true);
    try {
      await api.post('/usuarios/dar-de-baja');
      clearStoredSession();
      navigate('/login', { replace: true });
    } catch (err) {
      setApiError(getErrorMessage(err, 'Error al procesar la baja'));
      setConfirmBaja(false);
    } finally {
      setDandoBaja(false);
    }
  };

  const handleVolver = (): void => {
    if (user?.rol === 'EMPRESA') navigate('/empresa');
    else if (user?.rol === 'CLIENTE') navigate('/cliente');
    else navigate('/');
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: { xs: 3, md: 4 } }}>
      <Container maxWidth="sm">

        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 4 }}>
          <Logo size="sm" showSlogan={false} />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Button variant="outlined" size="small" onClick={handleVolver}
              sx={{ color: 'text.secondary', borderColor: 'divider' }}>
              ← Volver
            </Button>
            <UserMenu variant="inline" />
          </Box>
        </Box>

        <Box sx={{ mb: 3 }}>
          <Typography variant="h4" sx={{ fontWeight: 800, mb: 0.5 }}>
            Mi perfil
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Modifica tus datos personales o da de baja tu cuenta.
          </Typography>
        </Box>

        {errorCarga && <Alert severity="error" sx={{ mb: 2 }}>{errorCarga}</Alert>}

        {cargando && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        )}

        {!cargando && !errorCarga && perfil && (
          <>
            <Paper elevation={0} sx={{ p: 3, border: '1px solid', borderColor: 'divider', mb: 2.5 }}>
              {apiError && <Alert severity="error" sx={{ mb: 2 }}>{apiError}</Alert>}
              {mensajeOk && <Alert severity="success" sx={{ mb: 2 }}>{mensajeOk}</Alert>}

              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                <TextField
                  label={labelNombre}
                  name={esEmpresa ? 'organization' : 'given-name'}
                  autoComplete={esEmpresa ? 'organization' : 'given-name'}
                  required
                  value={nombre}
                  onChange={(e) => { setNombre(e.target.value); setErrores((p) => ({ ...p, nombre: undefined })); }}
                  error={Boolean(errores.nombre)}
                  helperText={errores.nombre}
                  disabled={guardando}
                  sx={{ gridColumn: { xs: '1', sm: esEmpresa ? '1 / -1' : '1' } }}
                />
                <TextField
                  label={labelApellidos}
                  name={esEmpresa ? 'name' : 'family-name'}
                  autoComplete={esEmpresa ? 'name' : 'family-name'}
                  required
                  value={apellidos}
                  onChange={(e) => { setApellidos(e.target.value); setErrores((p) => ({ ...p, apellidos: undefined })); }}
                  error={Boolean(errores.apellidos)}
                  helperText={errores.apellidos}
                  disabled={guardando}
                  sx={{ gridColumn: { xs: '1', sm: esEmpresa ? '1 / -1' : '2' } }}
                />

                <TextField
                  label="Teléfono"
                  type="tel"
                  name="tel"
                  autoComplete="tel"
                  value={telefono}
                  onChange={(e) => { setTelefono(e.target.value); setErrores((p) => ({ ...p, telefono: undefined })); }}
                  error={Boolean(errores.telefono)}
                  helperText={errores.telefono}
                  disabled={guardando}
                  sx={{ gridColumn: '1 / -1' }}
                />

                <TextField
                  label="Correo"
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={perfil.correo}
                  disabled
                  helperText="El correo no se puede modificar"
                  sx={{ gridColumn: '1 / -1' }}
                />
              </Box>

              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 3 }}>
                <Button
                  variant="contained"
                  onClick={() => void handleGuardar()}
                  disabled={guardando}
                >
                  {guardando ? 'Guardando…' : 'Guardar cambios'}
                </Button>
              </Box>
            </Paper>

            {/* Zona de peligro */}
            <Paper
              elevation={0}
              sx={{ p: 3, border: '1px solid', borderColor: 'error.main', bgcolor: '#fff' }}
            >
              <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'error.main', mb: 0.5 }}>
                Zona de peligro
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Al darte de baja tu cuenta quedará bloqueada y no podrás volver a iniciar sesión.
                Las compras y festivales asociados se mantienen para preservar la trazabilidad.
              </Typography>
              <Divider sx={{ mb: 2 }} />
              <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button
                  variant="outlined"
                  color="error"
                  onClick={() => setConfirmBaja(true)}
                  disabled={dandoBaja}
                >
                  Darme de baja
                </Button>
              </Box>
            </Paper>
          </>
        )}
      </Container>

      <ConfirmDialog
        open={confirmBaja}
        title="Darse de baja"
        body="¿Seguro que quieres dar de baja tu cuenta? Esta acción bloqueará el acceso de forma permanente."
        confirmLabel="Darme de baja"
        confirmColor="error"
        loading={dandoBaja}
        requireText="confirmar"
        onConfirm={() => void handleDarseDeBaja()}
        onCancel={() => setConfirmBaja(false)}
      />
    </Box>
  );
};

export default PerfilPage;
