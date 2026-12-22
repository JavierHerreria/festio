import { execFileSync } from 'node:child_process';
import { comprobarBaseDeTest } from './seguro.js';

// Aplica las migraciones una vez, antes de todos los tests.
export default (): void => {
  const url = comprobarBaseDeTest(process.env.DATABASE_URL_TEST);
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
};
