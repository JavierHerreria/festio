import { useState } from 'react';

/**
 * Reinicia el estado de un componente cuando cambia `clave`, por ejemplo al
 * abrir un diálogo con otro festival. Con `null` (diálogo cerrado) no hace nada,
 * así que el contenido no cambia durante la animación de cierre.
 *
 * Se ejecuta durante el render, no en un efecto: React repite el render antes de
 * pintar y no llegan a verse los datos anteriores.
 * https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
 */
export const useReinicio = (
  clave: string | number | null,
  reiniciar: () => void,
): void => {
  const [anterior, setAnterior] = useState<string | number | null>(null);

  if (clave !== anterior) {
    setAnterior(clave);
    if (clave !== null) reiniciar();
  }
};
