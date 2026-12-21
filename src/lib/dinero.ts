/** Límites de una tarifa (COP). Los valida también `firestore.rules`: el cliente no es de confianza. */
export const TARIFA_MIN = 1_000;
export const TARIFA_MAX = 10_000_000;
/** Rango "habitual": fuera de él se pide una confirmación extra (suele ser un cero de más o de menos). */
export const TARIFA_USUAL_MIN = 20_000;
export const TARIFA_USUAL_MAX = 1_000_000;

const miles = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

/** 120000 -> "120.000". Sin símbolo de moneda: para campos de texto. */
export const formatMiles = (n: number): string => miles.format(n);

/**
 * Lee lo que escribió (o pegó) la persona: deja solo los dígitos.
 * "$ 120.000" -> 120000; "120,000" -> 120000; "" -> null. El peso colombiano no usa decimales.
 */
export function parseMonto(texto: string): number | null {
  const digitos = texto.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (!digitos) return null;
  const n = Number(digitos);
  return Number.isSafeInteger(n) ? n : null;
}

/** Texto de ayuda si la tarifa no es válida; `null` si está bien. */
export function errorTarifa(n: number | null): string | null {
  if (n === null) return 'Escribe la tarifa.';
  if (n < TARIFA_MIN) return `La tarifa mínima es $ ${formatMiles(TARIFA_MIN)}.`;
  if (n > TARIFA_MAX) return `La tarifa máxima es $ ${formatMiles(TARIFA_MAX)}.`;
  return null;
}

/** Aviso (no bloqueante) si la tarifa es válida pero poco habitual. */
export function avisoTarifa(n: number): string | null {
  if (n < TARIFA_USUAL_MIN) return `$ ${formatMiles(n)} es una tarifa muy baja para una consulta. ¿Falta algún cero?`;
  if (n > TARIFA_USUAL_MAX) return `$ ${formatMiles(n)} es una tarifa muy alta para una consulta. ¿Sobra algún cero?`;
  return null;
}
