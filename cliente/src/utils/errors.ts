type ApiErrorBody = { error?: unknown };

const extractErrorPayload = (err: unknown): unknown => {
  if (typeof err !== 'object' || err === null || !('response' in err)) return undefined;
  return (err as { response?: { data?: ApiErrorBody } }).response?.data?.error;
};

/**
 * Extrae el mensaje de error de una respuesta de axios.
 * El backend usa el formato { error: string } o { error: { campo: [mensaje] } }
 * (este último cuando Zod devuelve errores de validación).
 */
export const getErrorMessage = (err: unknown, fallback: string): string => {
  const errorPayload = extractErrorPayload(err);

  if (typeof errorPayload === 'string') {
    return errorPayload;
  }

  if (typeof errorPayload === 'object' && errorPayload !== null) {
    const valores = Object.values(errorPayload as Record<string, unknown>).flat();
    const primerMensaje = valores.find((v) => typeof v === 'string');
    if (typeof primerMensaje === 'string') {
      return primerMensaje;
    }
  }

  return fallback;
};

/**
 * Cuando el backend devuelve { error: { campo: ['mensaje', ...] } } (Zod
 * `flatten().fieldErrors`), esto devuelve un mapa `{ campo: 'primer mensaje' }`
 * listo para alimentar `error` / `helperText` de cada TextField. Si no hay
 * fieldErrors en la respuesta devuelve null.
 */
export const getFieldErrors = (err: unknown): Record<string, string> | null => {
  const errorPayload = extractErrorPayload(err);
  if (typeof errorPayload !== 'object' || errorPayload === null) return null;

  const out: Record<string, string> = {};
  for (const [campo, mensajes] of Object.entries(errorPayload as Record<string, unknown>)) {
    if (Array.isArray(mensajes) && typeof mensajes[0] === 'string') {
      out[campo] = mensajes[0];
    } else if (typeof mensajes === 'string') {
      out[campo] = mensajes;
    }
  }
  return Object.keys(out).length > 0 ? out : null;
};
