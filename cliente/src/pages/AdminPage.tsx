import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Divider,
  Paper,
  Typography,
} from '@mui/material';
import api from '../utils/api';
import { getErrorMessage } from '../utils/errors';
import Logo from '../components/Logo';
import UserMenu from '../components/UserMenu';
import ConfirmDialog from '../components/ConfirmDialog';

type UsuarioDTO = {
  id: number;
  correo: string;
  telefono: string | null;
  bloqueada: boolean;
};

type EmpresaDTO = {
  id_usuario: number;
  cif: string;
  razon_social: string;
  domicilio: string;
  persona_contacto: string;
  verificacion: boolean;
  usuario: UsuarioDTO;
};

// ─── Card individual ──────────────────────────────────────────────────────────

type EmpresaCardProps = {
  empresa: EmpresaDTO;
  variante: 'pendiente' | 'activa';
  accionando: boolean;
  onAceptar?: () => void;
  onBloquear: () => void;
};

const EmpresaCard = ({
  empresa,
  variante,
  accionando,
  onAceptar,
  onBloquear,
}: EmpresaCardProps) => (
  <Paper
    elevation={0}
    sx={{
      p: 2.5,
      border: '1px solid',
      borderColor: 'divider',
      display: 'flex',
      flexDirection: 'column',
      gap: 1.5,
    }}
  >
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
      <Box>
        <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
          {empresa.razon_social}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {empresa.cif}
        </Typography>
      </Box>
      {variante === 'pendiente' && (
        <Chip label="Pendiente" size="small" sx={{ bgcolor: '#FFF3E0', color: '#E65100', fontWeight: 600 }} />
      )}
      {variante === 'activa' && (
        <Chip label="Activa" size="small" sx={{ bgcolor: '#E8F5E9', color: '#2E7D32', fontWeight: 600 }} />
      )}
    </Box>

    <Divider />

    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0.5 }}>
      <InfoRow label="Email" value={empresa.usuario.correo} />
      <InfoRow label="Contacto" value={empresa.persona_contacto} />
      <InfoRow label="Domicilio" value={empresa.domicilio} span />
      {empresa.usuario.telefono && (
        <InfoRow label="Teléfono" value={empresa.usuario.telefono} />
      )}
    </Box>

    <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 0.5 }}>
      {variante === 'pendiente' && onAceptar && (
        <Button
          variant="contained"
          size="small"
          disabled={accionando}
          onClick={onAceptar}
        >
          Aceptar
        </Button>
      )}
      <Button
        variant="outlined"
        size="small"
        color="error"
        disabled={accionando}
        onClick={onBloquear}
      >
        Bloquear
      </Button>
    </Box>
  </Paper>
);

type InfoRowProps = { label: string; value: string; span?: boolean };
const InfoRow = ({ label, value, span }: InfoRowProps) => (
  <Box sx={span ? { gridColumn: '1 / -1' } : undefined}>
    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
      {label}
    </Typography>
    <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>
      {value}
    </Typography>
  </Box>
);

// ─── Sección ──────────────────────────────────────────────────────────────────

type SectionProps = {
  titulo: string;
  subtitulo: string;
  count: number;
  children: React.ReactNode;
  cargando: boolean;
  error: string | null;
};

const Section = ({ titulo, subtitulo, count, children, cargando, error }: SectionProps) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          {titulo}
        </Typography>
        {!cargando && (
          <Chip
            label={count}
            size="small"
            sx={{ bgcolor: 'background.default', fontWeight: 700, minWidth: 32 }}
          />
        )}
      </Box>
      <Typography variant="body2" color="text.secondary">
        {subtitulo}
      </Typography>
    </Box>

    {cargando && (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress size={32} />
      </Box>
    )}

    {!cargando && error && (
      <Alert severity="error">{error}</Alert>
    )}

    {!cargando && !error && count === 0 && (
      <Paper
        elevation={0}
        sx={{ p: 3, border: '1px dashed', borderColor: 'divider', textAlign: 'center' }}
      >
        <Typography variant="body2" color="text.secondary">
          No hay empresas en esta sección
        </Typography>
      </Paper>
    )}

    {!cargando && !error && children}
  </Box>
);

// ─── Página principal ─────────────────────────────────────────────────────────

const AdminPage = () => {

  const [pendientes, setPendientes] = useState<EmpresaDTO[]>([]);
  const [activas, setActivas] = useState<EmpresaDTO[]>([]);
  const [cargandoPendientes, setCargandoPendientes] = useState(true);
  const [cargandoActivas, setCargandoActivas] = useState(true);
  const [errorPendientes, setErrorPendientes] = useState<string | null>(null);
  const [errorActivas, setErrorActivas] = useState<string | null>(null);
  const [accionando, setAccionando] = useState<number | null>(null);
  const [empresaABloquear, setEmpresaABloquear] = useState<EmpresaDTO | null>(null);

  const cargarPendientes = async (): Promise<void> => {
    setCargandoPendientes(true);
    setErrorPendientes(null);
    try {
      const res = await api.get<EmpresaDTO[]>('/admin/pending-companies');
      setPendientes(res.data);
    } catch (err) {
      setErrorPendientes(getErrorMessage(err, 'Error al cargar solicitudes'));
    } finally {
      setCargandoPendientes(false);
    }
  };

  const cargarActivas = async (): Promise<void> => {
    setCargandoActivas(true);
    setErrorActivas(null);
    try {
      const res = await api.get<EmpresaDTO[]>('/admin/active-companies');
      setActivas(res.data);
    } catch (err) {
      setErrorActivas(getErrorMessage(err, 'Error al cargar empresas activas'));
    } finally {
      setCargandoActivas(false);
    }
  };

  useEffect(() => {
    void cargarPendientes();
    void cargarActivas();
  }, []);

  const handleAceptar = async (empresa: EmpresaDTO): Promise<void> => {
    setAccionando(empresa.id_usuario);
    try {
      await api.patch(`/admin/verify-company/${empresa.id_usuario}`);
      setPendientes((prev) => prev.filter((e) => e.id_usuario !== empresa.id_usuario));
      setActivas((prev) => [...prev, { ...empresa, verificacion: true }]);
    } catch (err) {
      setErrorPendientes(getErrorMessage(err, 'Error al aceptar empresa'));
    } finally {
      setAccionando(null);
    }
  };

  const handleBloquear = (empresa: EmpresaDTO): void => {
    setEmpresaABloquear(empresa);
  };

  const confirmarBloqueo = async (): Promise<void> => {
    if (!empresaABloquear) return;
    const empresa = empresaABloquear;
    setAccionando(empresa.id_usuario);
    try {
      await api.patch(`/admin/reject-company/${empresa.id_usuario}`);
      setPendientes((prev) => prev.filter((e) => e.id_usuario !== empresa.id_usuario));
      setActivas((prev) => prev.filter((e) => e.id_usuario !== empresa.id_usuario));
      setEmpresaABloquear(null);
    } catch (err) {
      const esPendiente = pendientes.some((e) => e.id_usuario === empresa.id_usuario);
      (esPendiente ? setErrorPendientes : setErrorActivas)(
        getErrorMessage(err, 'Error al bloquear empresa'),
      );
      setEmpresaABloquear(null);
    } finally {
      setAccionando(null);
    }
  };


  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: { xs: 3, md: 4 } }}>
      <Container maxWidth="lg">

        {/* Header */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            mb: 4,
          }}
        >
          <Logo size="sm" showSlogan={false} />

          <Box sx={{ textAlign: 'center' }}>
            <Typography variant="overline" color="text.secondary">
              Panel de administración
            </Typography>
          </Box>

          <UserMenu variant="inline" />
        </Box>

        {/* Contenido en dos columnas */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' },
            gap: 4,
          }}
        >
          {/* Columna izquierda: Pendientes */}
          <Section
            titulo="Solicitudes"
            subtitulo="Empresas pendientes de verificación"
            count={pendientes.length}
            cargando={cargandoPendientes}
            error={errorPendientes}
          >
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {pendientes.map((empresa) => (
                <EmpresaCard
                  key={empresa.id_usuario}
                  empresa={empresa}
                  variante="pendiente"
                  accionando={accionando === empresa.id_usuario}
                  onAceptar={() => void handleAceptar(empresa)}
                  onBloquear={() => void handleBloquear(empresa)}
                />
              ))}
            </Box>
          </Section>

          {/* Columna derecha: Activas */}
          <Section
            titulo="Promotoras"
            subtitulo="Empresas verificadas y operativas"
            count={activas.length}
            cargando={cargandoActivas}
            error={errorActivas}
          >
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {activas.map((empresa) => (
                <EmpresaCard
                  key={empresa.id_usuario}
                  empresa={empresa}
                  variante="activa"
                  accionando={accionando === empresa.id_usuario}
                  onBloquear={() => void handleBloquear(empresa)}
                />
              ))}
            </Box>
          </Section>
        </Box>
      </Container>

      <ConfirmDialog
        open={Boolean(empresaABloquear)}
        title="Bloquear promotora"
        body={`Esta acción es irrevocable. ¿Estás seguro de que deseas bloquear "${empresaABloquear?.razon_social}"?`}
        confirmLabel="Bloquear"
        confirmColor="error"
        requireText="confirmar"
        loading={accionando === empresaABloquear?.id_usuario}
        onConfirm={() => void confirmarBloqueo()}
        onCancel={() => setEmpresaABloquear(null)}
      />
    </Box>
  );
};

export default AdminPage;
