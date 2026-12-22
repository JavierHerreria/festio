import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import { comprobarBaseDeTest } from './tests/seguro.js';

if (existsSync('.env')) process.loadEnvFile('.env');

// Los tests vacían tablas, así que se niegan a arrancar con otra base.
const urlBase = comprobarBaseDeTest(process.env.DATABASE_URL_TEST);

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: './tests/preparar-base.ts',
    setupFiles: './tests/vaciar-tablas.ts',
    // Todos los archivos comparten la misma base de datos.
    fileParallelism: false,
    env: {
      DATABASE_URL: urlBase,
      JWT_SECRET: 'secreto-solo-para-los-tests-0123456789',
      EXTERNAL_API_MODE: 'simulada',
      LOG_LEVEL: 'silent',
    },
  },
});
