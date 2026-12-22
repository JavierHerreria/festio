import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Container,
  Paper,
  TextField,
  Typography,
} from '@mui/material';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import api from '../utils/api';
import { getErrorMessage, getFieldErrors } from '../utils/errors';
import Logo from '../components/Logo';

type TabKey = 'EMPRESA' | 'CLIENTE';

type ClienteForm = {
  nombre: string;
  apellidos: string;
  dni: string;
  fecha_nac: string;
  correo: string;
  telefono: string;
  password: string;
  confirmPassword: string;
};

type EmpresaForm = {
  razon_social: string;
  cif: string;
  domicilio: string;
  persona_contacto: string;
  correo: string;
  telefono: string;
  password: string;
  confirmPassword: string;
};

type Errors = Record<string, string>;

const CLIENTE_INICIAL: ClienteForm = {
  nombre: '',
  apellidos: '',
  dni: '',
  fecha_nac: '',
  correo: '',
  telefono: '',
  password: '',
  confirmPassword: '',
};

const EMPRESA_INICIAL: EmpresaForm = {
  razon_social: '',
  cif: '',
  domicilio: '',
  persona_contacto: '',
  correo: '',
  telefono: '',
  password: '',
  confirmPassword: '',
};

// Regex de email "razonable" (no perfecto, pero el backend valida en serio).
const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const calcularEdad = (fechaIso: string): number => {
  const ms = Date.now() - new Date(fechaIso).getTime();
  return ms / (365.25 * 24 * 60 * 60 * 1000);
};

// Validaciones cliente espejo del esquema de Zod en
// Servidor/src/controllers/auth.controller.ts (clientSchema).
const validateCliente = (form: ClienteForm): Errors => {
  const e: Errors = {};

  if (!form.nombre.trim()) e.nombre = 'El nombre es obligatorio';
  if (!form.apellidos.trim()) e.apellidos = 'Los apellidos son obligatorios';
  if (form.dni.trim().length < 9) e.dni = 'DNI inválido (mínimo 9 caracteres)';

  if (!form.fecha_nac) {
    e.fecha_nac = 'Indica tu fecha de nacimiento';
  } else if (calcularEdad(form.fecha_nac) < 18) {
    e.fecha_nac = 'Debes ser mayor de edad';
  }

  if (!EMAIL_REGEX.test(form.correo.trim())) e.correo = 'Correo inválido';
  if (form.password.length < 6) e.password = 'Mínimo 6 caracteres';
  if (form.password !== form.confirmPassword) {
    e.confirmPassword = 'Las contraseñas no coinciden';
  }

  return e;
};

// Validaciones empresa espejo de companySchema.
const validateEmpresa = (form: EmpresaForm): Errors => {
  const e: Errors = {};

  if (!form.razon_social.trim()) e.razon_social = 'La razón social es obligatoria';
  if (form.cif.trim().length < 9) e.cif = 'CIF inválido (mínimo 9 caracteres)';
  if (!form.domicilio.trim()) e.domicilio = 'El domicilio es obligatorio';
  if (!form.persona_contacto.trim()) {
    e.persona_contacto = 'La persona de contacto es obligatoria';
  }
  if (!EMAIL_REGEX.test(form.correo.trim())) e.correo = 'Correo inválido';
  if (form.password.length < 6) e.password = 'Mínimo 6 caracteres';
  if (form.password !== form.confirmPassword) {
    e.confirmPassword = 'Las contraseñas no coinciden';
  }

  return e;
};

const RegisterPage = () => {
  const navigate = useNavigate();

  const [tab, setTab] = useState<TabKey>('EMPRESA');
  const [cliente, setCliente] = useState<ClienteForm>(CLIENTE_INICIAL);
  const [empresa, setEmpresa] = useState<EmpresaForm>(EMPRESA_INICIAL);
  const [errors, setErrors] = useState<Errors>({});

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const limpiarMensajes = (): void => {
    setError(null);
    setSuccess(null);
  };

  const onChangeTab = (next: TabKey): void => {
    setTab(next);
    setErrors({});
    limpiarMensajes();
  };

  const clearFieldError = (campo: string): void => {
    setErrors((prev) => {
      if (!(campo in prev)) return prev;
      const next = { ...prev };
      delete next[campo];
      return next;
    });
  };

  const onChangeCliente = (campo: keyof ClienteForm, valor: string): void => {
    setCliente((prev) => ({ ...prev, [campo]: valor }));
    clearFieldError(campo);
  };

  const onChangeEmpresa = (campo: keyof EmpresaForm, valor: string): void => {
    setEmpresa((prev) => ({ ...prev, [campo]: valor }));
    clearFieldError(campo);
  };

  // Al perder el foco validamos sólo el campo que se acaba de abandonar.
  // Si tiene error → lo mostramos. Si está bien → limpiamos un posible error
  // anterior (por si la pasada anterior lo había dejado en rojo).
  const setFieldErrorFromValidation = (campo: string, mensaje: string | undefined): void => {
    setErrors((prev) => {
      const next = { ...prev };
      if (mensaje) {
        next[campo] = mensaje;
      } else {
        delete next[campo];
      }
      return next;
    });
  };

  const onBlurCliente = (campo: keyof ClienteForm): void => {
    const allErrs = validateCliente(cliente);
    setFieldErrorFromValidation(campo, allErrs[campo]);
  };

  const onBlurEmpresa = (campo: keyof EmpresaForm): void => {
    const allErrs = validateEmpresa(empresa);
    setFieldErrorFromValidation(campo, allErrs[campo]);
  };

  const submitCliente = async (): Promise<void> => {
    const errs = validateCliente(cliente);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setCargando(true);

    try {
      const { confirmPassword, telefono, ...resto } = cliente;
      void confirmPassword;

      await api.post('/auth/register-client', {
        ...resto,
        telefono: telefono.trim() || undefined,
      });

      setSuccess('Registro completado. Redirigiendo al login…');
      setTimeout(() => navigate('/login'), 1500);
    } catch (err: unknown) {
      const fieldErrs = getFieldErrors(err);
      if (fieldErrs) {
        setErrors(fieldErrs);
      } else {
        setError(getErrorMessage(err, 'Error al registrar cliente'));
      }
    } finally {
      setCargando(false);
    }
  };

  const submitEmpresa = async (): Promise<void> => {
    const errs = validateEmpresa(empresa);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setCargando(true);

    try {
      const { confirmPassword, telefono, ...resto } = empresa;
      void confirmPassword;

      await api.post('/auth/register-company', {
        ...resto,
        telefono: telefono.trim() || undefined,
      });

      setSuccess(
        'Solicitud enviada. Un administrador verificará tu cuenta antes de poder operar.',
      );
    } catch (err: unknown) {
      const fieldErrs = getFieldErrors(err);
      if (fieldErrs) {
        setErrors(fieldErrs);
      } else {
        setError(getErrorMessage(err, 'Error al registrar empresa'));
      }
    } finally {
      setCargando(false);
    }
  };

  const handleSubmit = (e: React.FormEvent): void => {
    e.preventDefault();
    limpiarMensajes();

    if (tab === 'CLIENTE') {
      void submitCliente();
    } else {
      void submitEmpresa();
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
          <TabSwitcher value={tab} onChange={onChangeTab} disabled={cargando} />

          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}

          {success && (
            <Alert severity="success" sx={{ mt: 2 }}>
              {success}
            </Alert>
          )}

          <Box
            component="form"
            onSubmit={handleSubmit}
            noValidate
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' },
              columnGap: 2,
              rowGap: 1.75,
              mt: 2.5,
            }}
          >
            {tab === 'CLIENTE' ? (
              <ClienteFields
                value={cliente}
                onChange={onChangeCliente}
                onBlurField={onBlurCliente}
                errors={errors}
                disabled={cargando}
              />
            ) : (
              <EmpresaFields
                value={empresa}
                onChange={onChangeEmpresa}
                onBlurField={onBlurEmpresa}
                errors={errors}
                disabled={cargando}
              />
            )}

            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={cargando}
              sx={{ mt: 0.5, gridColumn: '1 / -1' }}
            >
              {cargando ? 'Registrando…' : 'Registrarse'}
            </Button>
          </Box>
        </Paper>

        <Typography
          variant="body2"
          color="text.secondary"
          align="center"
          sx={{ mt: 2 }}
        >
          Si ya tienes una cuenta,{' '}
          <Typography
            component={RouterLink}
            to="/login"
            variant="body2"
            color="primary"
            sx={{ fontWeight: 600, textDecoration: 'none' }}
          >
            inicia sesión
          </Typography>
        </Typography>
      </Container>
    </Box>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Subcomponentes locales: solo se usan dentro de esta página.
// ─────────────────────────────────────────────────────────────────────────────

type TabSwitcherProps = {
  value: TabKey;
  onChange: (next: TabKey) => void;
  disabled?: boolean;
};

const TabSwitcher = ({ value, onChange, disabled }: TabSwitcherProps) => {
  const baseSx = {
    flex: 1,
    py: 1.25,
    borderRadius: 999,
    fontWeight: 600,
    textTransform: 'none' as const,
  };

  return (
    <Box
      sx={{
        display: 'flex',
        gap: 0.5,
        p: 0.5,
        bgcolor: 'background.default',
        borderRadius: 999,
      }}
    >
      <Button
        onClick={() => onChange('EMPRESA')}
        disabled={disabled}
        sx={{
          ...baseSx,
          bgcolor: value === 'EMPRESA' ? 'background.paper' : 'transparent',
          color: value === 'EMPRESA' ? 'primary.main' : 'text.secondary',
          boxShadow:
            value === 'EMPRESA' ? '0 1px 2px rgba(11,11,11,0.08)' : 'none',
          '&:hover': {
            bgcolor: value === 'EMPRESA' ? 'background.paper' : 'transparent',
          },
        }}
      >
        Empresa
      </Button>

      <Button
        onClick={() => onChange('CLIENTE')}
        disabled={disabled}
        sx={{
          ...baseSx,
          bgcolor: value === 'CLIENTE' ? 'background.paper' : 'transparent',
          color: value === 'CLIENTE' ? 'primary.main' : 'text.secondary',
          boxShadow:
            value === 'CLIENTE' ? '0 1px 2px rgba(11,11,11,0.08)' : 'none',
          '&:hover': {
            bgcolor: value === 'CLIENTE' ? 'background.paper' : 'transparent',
          },
        }}
      >
        Cliente
      </Button>
    </Box>
  );
};

type ClienteFieldsProps = {
  value: ClienteForm;
  onChange: (campo: keyof ClienteForm, valor: string) => void;
  onBlurField: (campo: keyof ClienteForm) => void;
  errors: Errors;
  disabled: boolean;
};

const FULL_WIDTH_SX = { gridColumn: { xs: 'auto', sm: '1 / -1' } } as const;

const ClienteFields = ({
  value,
  onChange,
  onBlurField,
  errors,
  disabled,
}: ClienteFieldsProps) => (
  <>
    <TextField
      label="Nombre"
      name="given-name"
      autoComplete="given-name"
      value={value.nombre}
      onChange={(e) => onChange('nombre', e.target.value)}
      onBlur={() => onBlurField('nombre')}
      disabled={disabled}
      required
      error={Boolean(errors.nombre)}
      helperText={errors.nombre}
    />

    <TextField
      label="Apellidos"
      name="family-name"
      autoComplete="family-name"
      value={value.apellidos}
      onChange={(e) => onChange('apellidos', e.target.value)}
      onBlur={() => onBlurField('apellidos')}
      disabled={disabled}
      required
      error={Boolean(errors.apellidos)}
      helperText={errors.apellidos}
    />

    <TextField
      label="DNI / NIE"
      name="dni"
      autoComplete="off"
      value={value.dni}
      onChange={(e) => onChange('dni', e.target.value)}
      onBlur={() => onBlurField('dni')}
      disabled={disabled}
      required
      error={Boolean(errors.dni)}
      helperText={errors.dni}
    />

    <TextField
      label="Fecha de nacimiento"
      type="date"
      name="bday"
      autoComplete="bday"
      value={value.fecha_nac}
      onChange={(e) => onChange('fecha_nac', e.target.value)}
      onBlur={() => onBlurField('fecha_nac')}
      disabled={disabled}
      required
      error={Boolean(errors.fecha_nac)}
      helperText={errors.fecha_nac}
      slotProps={{ inputLabel: { shrink: true } }}
    />

    <TextField
      label="Email"
      type="email"
      name="email"
      autoComplete="email"
      value={value.correo}
      onChange={(e) => onChange('correo', e.target.value)}
      onBlur={() => onBlurField('correo')}
      disabled={disabled}
      required
      error={Boolean(errors.correo)}
      helperText={errors.correo}
      sx={FULL_WIDTH_SX}
    />

    <TextField
      label="Teléfono"
      type="tel"
      name="tel"
      autoComplete="tel"
      value={value.telefono}
      onChange={(e) => onChange('telefono', e.target.value)}
      onBlur={() => onBlurField('telefono')}
      disabled={disabled}
      error={Boolean(errors.telefono)}
      helperText={errors.telefono}
      sx={FULL_WIDTH_SX}
    />

    <TextField
      label="Contraseña"
      type="password"
      name="new-password"
      autoComplete="new-password"
      value={value.password}
      onChange={(e) => onChange('password', e.target.value)}
      onBlur={() => onBlurField('password')}
      disabled={disabled}
      required
      error={Boolean(errors.password)}
      helperText={errors.password ?? 'Mínimo 6 caracteres'}
    />

    <TextField
      label="Confirmar contraseña"
      type="password"
      name="confirm-password"
      autoComplete="new-password"
      value={value.confirmPassword}
      onChange={(e) => onChange('confirmPassword', e.target.value)}
      onBlur={() => onBlurField('confirmPassword')}
      disabled={disabled}
      required
      error={Boolean(errors.confirmPassword)}
      helperText={errors.confirmPassword}
    />
  </>
);

type EmpresaFieldsProps = {
  value: EmpresaForm;
  onChange: (campo: keyof EmpresaForm, valor: string) => void;
  onBlurField: (campo: keyof EmpresaForm) => void;
  errors: Errors;
  disabled: boolean;
};

const EmpresaFields = ({
  value,
  onChange,
  onBlurField,
  errors,
  disabled,
}: EmpresaFieldsProps) => (
  <>
    <TextField
      label="Nombre de la empresa"
      name="organization"
      autoComplete="organization"
      value={value.razon_social}
      onChange={(e) => onChange('razon_social', e.target.value)}
      onBlur={() => onBlurField('razon_social')}
      disabled={disabled}
      required
      error={Boolean(errors.razon_social)}
      helperText={errors.razon_social}
      sx={FULL_WIDTH_SX}
    />

    <TextField
      label="Email corporativo"
      type="email"
      name="email"
      autoComplete="email"
      value={value.correo}
      onChange={(e) => onChange('correo', e.target.value)}
      onBlur={() => onBlurField('correo')}
      disabled={disabled}
      required
      error={Boolean(errors.correo)}
      helperText={errors.correo}
    />

    <TextField
      label="CIF / NIF"
      name="cif"
      autoComplete="off"
      value={value.cif}
      onChange={(e) => onChange('cif', e.target.value)}
      onBlur={() => onBlurField('cif')}
      disabled={disabled}
      required
      error={Boolean(errors.cif)}
      helperText={errors.cif}
    />

    <TextField
      label="Domicilio fiscal"
      name="street-address"
      autoComplete="street-address"
      value={value.domicilio}
      onChange={(e) => onChange('domicilio', e.target.value)}
      onBlur={() => onBlurField('domicilio')}
      disabled={disabled}
      required
      error={Boolean(errors.domicilio)}
      helperText={errors.domicilio}
      sx={FULL_WIDTH_SX}
    />

    <TextField
      label="Persona de contacto"
      name="name"
      autoComplete="name"
      value={value.persona_contacto}
      onChange={(e) => onChange('persona_contacto', e.target.value)}
      onBlur={() => onBlurField('persona_contacto')}
      disabled={disabled}
      required
      error={Boolean(errors.persona_contacto)}
      helperText={errors.persona_contacto}
    />

    <TextField
      label="Teléfono de contacto"
      type="tel"
      name="tel"
      autoComplete="tel"
      value={value.telefono}
      onChange={(e) => onChange('telefono', e.target.value)}
      onBlur={() => onBlurField('telefono')}
      disabled={disabled}
      error={Boolean(errors.telefono)}
      helperText={errors.telefono}
    />

    <TextField
      label="Contraseña"
      type="password"
      name="new-password"
      autoComplete="new-password"
      value={value.password}
      onChange={(e) => onChange('password', e.target.value)}
      onBlur={() => onBlurField('password')}
      disabled={disabled}
      required
      error={Boolean(errors.password)}
      helperText={errors.password ?? 'Mínimo 6 caracteres'}
    />

    <TextField
      label="Confirmar contraseña"
      type="password"
      name="confirm-password"
      autoComplete="new-password"
      value={value.confirmPassword}
      onChange={(e) => onChange('confirmPassword', e.target.value)}
      onBlur={() => onBlurField('confirmPassword')}
      disabled={disabled}
      required
      error={Boolean(errors.confirmPassword)}
      helperText={errors.confirmPassword}
    />
  </>
);

export default RegisterPage;
