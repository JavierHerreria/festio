import { logger } from './logger.js';

const REQUIRED = [
  'DATABASE_URL',
  'JWT_SECRET',
  'MUSIC_API_BASE_URL',
  'MUSIC_API_USERNAME',
  'MUSIC_API_PASSWORD',
] as const;

export function validateEnv(): void {
  const missing = REQUIRED.filter((k) => !process.env[k]);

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