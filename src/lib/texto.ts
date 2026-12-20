/** Normaliza para comparar nombres: sin tildes, sin mayúsculas, sin espacios repetidos. */
export const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/** ¿`texto` contiene `busqueda` (ignorando tildes y mayúsculas)? Búsqueda vacía => siempre. */
export const coincide = (texto: string, busqueda: string) => normalizar(texto).includes(normalizar(busqueda));

/** Primera letra en mayúscula en cada palabra, respetando conectores ("de", "del"): "medicina interna" -> "Medicina Interna". */
export function capitalizar(s: string): string {
  const chica = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e']);
  return s
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w, i) => (i > 0 && chica.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}
