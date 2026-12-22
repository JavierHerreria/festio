import { logger } from './logger.js';

const REQUIRED = ['DATABASE_URL', 'JWT_SECRET'] as const;

// Solo hacen falta si se usan los servicios externos reales.
const REQUIRED_REAL = [
  'MUSIC_API_BASE_URL',
  'MUSIC_API_USERNAME',
  'MUSIC_API_PASSWORD',
] as const;

const MODOS_API_EXTERNA = ['simulada', 'real'] as const;
export type ModoApiExterna = (typeof MODOS_API_EXTERNA)[number];

/**
 * Indica si los pagos y los artistas usan la implementación simulada (por
 * defecto) o la real. Lanza un error si EXTERNAL_API_MODE tiene otro valor.
 */
export const obtenerModoApiExterna = (): ModoApiExterna => {
  const valor = process.env.EXTERNAL_API_MODE || 'simulada';
  const modo = MODOS_API_EXTERNA.find((m) => m === valor);

  if (!modo) {
    throw new Error(
      `EXTERNAL_API_MODE no es válido: "${valor}". Valores permitidos: ${MODOS_API_EXTERNA.join(', ')}.`
    );
  }
  return modo;
};

export function validateEnv(): void {
  let modo: ModoApiExterna;
  try {
    modo = obtenerModoApiExterna();
  } catch (error) {
    logger.fatal((error as Error).message);
    process.exit(1);
  }

  const requeridas = modo === 'real' ? [...REQUIRED, ...REQUIRED_REAL] : REQUIRED;
  const missing = requeridas.filter((k) => !process.env[k]);

  if (missing.length > 0) {
    logger.fatal(
      {
        missing,
      },
      'Faltan variables de entorno obligatorias. Revisa tu archivo .env o .env.example.'
    );

    process.exit(1);
  }
}
