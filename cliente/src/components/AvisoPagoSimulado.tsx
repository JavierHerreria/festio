import { useEffect, useState } from 'react';
import { Alert } from '@mui/material';
import api from '../utils/api';
import type { ConfigServidor } from '../types/api';

/**
 * Aviso con la tarjeta de prueba. Es el servidor quien indica si los pagos son
 * simulados; si no lo confirma, no se muestra nada.
 */
const AvisoPagoSimulado = () => {
  const [simulado, setSimulado] = useState(false);

  useEffect(() => {
    let activo = true;
    api
      .get<ConfigServidor>('/config')
      .then((res) => { if (activo) setSimulado(res.data.pagos_simulados); })
      .catch(() => { /* sin confirmación del servidor no se muestra el aviso */ });
    return () => { activo = false; };
  }, []);

  if (!simulado) return null;

  return (
    <Alert severity="info" sx={{ mb: 2 }}>
      El pago es simulado. Usa la tarjeta 4242 4242 4242 4242 y no introduzcas una tarjeta real.
    </Alert>
  );
};

export default AvisoPagoSimulado;
