/**
 * Devuelve la URL si apunta a una base cuyo nombre termina en _test. En otro
 * caso lanza un error, porque los tests vacían todas las tablas.
 */
export const comprobarBaseDeTest = (url: string | undefined): string => {
  if (!url) {
    throw new Error('Falta DATABASE_URL_TEST. Revisa tu archivo .env o .env.example.');
  }

  const nombre = new URL(url).pathname.slice(1);
  if (!nombre.endsWith('_test')) {
    throw new Error(
      `Los tests vacían tablas y solo pueden usar una base terminada en "_test". DATABASE_URL_TEST apunta a "${nombre}".`
    );
  }
  return url;
};
