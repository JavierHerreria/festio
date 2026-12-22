import pino from 'pino';

// Solo se registran estos campos de cada error. Los de Axios incluyen además
// config, request y response, con credenciales, tokens y datos de tarjeta.
const serializarError = (error: unknown): unknown => {
  if (!(error instanceof Error)) return error;

  const e = error as Error & {
    code?: unknown;
    status?: unknown;
    statusCode?: unknown;
    response?: { status?: unknown };
  };

  return {
    type: e.name,
    message: e.message,
    code: e.code,
    status: e.response?.status ?? e.status ?? e.statusCode,
    stack: e.stack,
  };
};

const baseConfig = {
  level: process.env.LOG_LEVEL ?? 'info',
  serializers: {
    err: serializarError,
    error: serializarError,
  },
  redact: {
    paths: [
      'req.headers.authorization',
      'authorization',
      'password',
      'contrasenia',
      'cardNumber',
      'cvv',
      'cvc',
      'cardCvc',
      'req.body.password',
      'req.body.contrasenia',
      'req.body.cardNumber',
      'req.body.cvv',
      'req.body.cvc',
      'req.body.cardCvc',
    ],
    censor: '[REDACTED]',
  },
};

export const logger =
  process.env.NODE_ENV === 'production'
    ? pino(baseConfig)
    : pino({
        ...baseConfig,
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        },
      });