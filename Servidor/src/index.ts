import { validateEnv } from './lib/env.js';
import { logger } from './lib/logger.js';

validateEnv();

// Se carga después de validar: algunos módulos, como Passport, leen el entorno
// al importarse y fallarían antes con un mensaje menos claro.
const { default: app } = await import('./app.js');

const PORT = Number(process.env.PORT ?? 3003);
app.listen(PORT, () => logger.info(`Servidor escuchando en http://localhost:${PORT}`));
