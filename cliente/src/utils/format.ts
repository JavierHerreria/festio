const LOCALE = 'es-ES';

export const formatDate = (date: string | Date): string => {
  return new Date(date).toLocaleDateString(LOCALE);
};

export const formatDateTime = (date: string | Date): string => {
  return new Date(date).toLocaleString(LOCALE);
};

export const formatMoney = (value: number | string): string => {
  const n = typeof value === 'number' ? value : Number(value);
  if (Number.isNaN(n)) return '— €';
  return `${n.toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
};
