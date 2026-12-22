export type TarjetaInput = {
  cardHolder: string;
  cardNumber: string;
  expiryDate: string;
  cvv: string;
};

export type TarjetaValidada = {
  cardHolder: string;
  cardNumber: string;
  expiryDate: string;
  cvv: string;
};

export type ErroresTarjeta = Partial<Record<keyof TarjetaInput, string>>;

/**
 * Codifica una cadena en Base64. El backend espera cardNumber y cvv codificados
 * así. Es solo una codificación, no cifra los datos: la confidencialidad la
 * aporta HTTPS.
 */
export const encodeBase64 = (value: string): string => {
  return btoa(value.trim());
};

const REGEX_CARD_NUMBER = /^\d{13,19}$/;
const REGEX_CVV = /^\d{3,4}$/;
const REGEX_EXPIRY = /^(0[1-9]|1[0-2])\/\d{2}$/;

// ── Sanitizadores ─────────────────────────────────────────────────────────────

export const sanitizarCardNumber = (s: string): string =>
  s.replace(/\D/g, '').slice(0, 19);

export const sanitizarCvv = (s: string): string =>
  s.replace(/\D/g, '').slice(0, 4);

// Inserta automáticamente la barra en MM/YY tras el 2º dígito.
export const sanitizarExpiry = (s: string): string => {
  const digits = s.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
};

// ── Validadores por campo (devuelven null o el mensaje de error) ──────────────

export const validarCardHolder = (v: string): string | null => {
  const t = v.trim();
  if (t.length < 3) return 'Mínimo 3 caracteres';
  if (t.length > 150) return 'Máximo 150 caracteres';
  if (!/^[\p{L}\s'.-]+$/u.test(t)) return 'Sólo se permiten letras y espacios';
  return null;
};

export const validarCardNumber = (v: string): string | null => {
  if (!REGEX_CARD_NUMBER.test(v.trim())) return 'Debe tener entre 13 y 19 dígitos';
  return null;
};

export const validarExpiry = (v: string): string | null => {
  const t = v.trim();
  if (!REGEX_EXPIRY.test(t)) return 'Formato MM/YY inválido';
  const [mm, yy] = t.split('/');
  const mes = Number(mm);
  const anio = 2000 + Number(yy);
  // La tarjeta es válida durante todo el mes indicado: vence el último día
  // del mes. Comparamos contra el primer día del mes siguiente.
  const finVigencia = new Date(anio, mes, 1).getTime();
  if (finVigencia <= Date.now()) return 'La tarjeta está caducada';
  return null;
};

export const validarCvv = (v: string): string | null => {
  if (!REGEX_CVV.test(v.trim())) return 'Debe tener 3 o 4 dígitos';
  return null;
};

export const validarTarjetaCampos = (t: TarjetaInput): ErroresTarjeta => {
  const e: ErroresTarjeta = {};
  const eHolder = validarCardHolder(t.cardHolder); if (eHolder) e.cardHolder = eHolder;
  const eCard = validarCardNumber(t.cardNumber); if (eCard) e.cardNumber = eCard;
  const eExp = validarExpiry(t.expiryDate); if (eExp) e.expiryDate = eExp;
  const eCvv = validarCvv(t.cvv); if (eCvv) e.cvv = eCvv;
  return e;
};

/**
 * Valida los campos de una tarjeta. Devuelve el primer error encontrado o null
 * si todo es correcto. Mismas reglas que el backend.
 */
export const validarTarjeta = (input: TarjetaInput): string | null => {
  if (!input.cardHolder.trim()) {
    return 'El titular de la tarjeta es obligatorio';
  }
  if (!REGEX_CARD_NUMBER.test(input.cardNumber.trim())) {
    return 'El número de tarjeta debe tener entre 13 y 19 dígitos';
  }
  if (!REGEX_EXPIRY.test(input.expiryDate.trim())) {
    return 'La fecha de caducidad debe tener formato MM/YY';
  }
  if (!REGEX_CVV.test(input.cvv.trim())) {
    return 'El CVV/CVC debe tener 3 o 4 dígitos';
  }
  return null;
};

/**
 * Prepara los campos de tarjeta para enviarlos al backend: trimea, codifica
 * cardNumber y cvv en Base64, y deja el resto tal cual.
 */
export const prepararTarjetaParaBackend = (input: TarjetaInput) => {
  return {
    cardHolder: input.cardHolder.trim(),
    cardNumber: encodeBase64(input.cardNumber),
    expiryDate: input.expiryDate.trim(),
    cvv: encodeBase64(input.cvv),
  };
};
