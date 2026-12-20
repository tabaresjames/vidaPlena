/** Fechas y horas "amigables" para personas. Internamente se guardan como "YYYY-MM-DD" y "HH:MM" (hora local). */

const largo = new Intl.DateTimeFormat('es-CO', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const corto = new Intl.DateTimeFormat('es-CO', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const dia = new Intl.DateTimeFormat('es-CO', { weekday: 'long', timeZone: 'UTC' });

const utc = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

/** "2026-01-05" -> "lun, 5 ene 2026" */
export const fechaLarga = (iso: string) => largo.format(utc(iso));
/** "2026-01-05" -> "lun, 5 ene" */
export const fechaCorta = (iso: string) => corto.format(utc(iso));
/** "2026-01-05" -> "lunes" */
export const nombreDia = (iso: string) => dia.format(utc(iso));
/** Día de la semana: 0 = domingo … 6 = sábado. */
export const diaSemana = (iso: string) => utc(iso).getUTCDay();

/** "14:30" -> "2:30 p. m.", "00:00" -> "12:00 a. m.", "12:00" -> "12:00 p. m." */
export function hora12(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}

/** Hoy en formato YYYY-MM-DD, en hora local (no en UTC). */
export const hoyISO = (ahora = new Date()) => ahora.toLocaleDateString('en-CA');

/** ¿La cita (fecha + hora locales) ya pasó? */
export const yaPaso = (fecha: string, hora: string, ahora = new Date()) =>
  new Date(`${fecha}T${hora}:00`).getTime() < ahora.getTime();

/** Suma días a una fecha YYYY-MM-DD. */
export function sumarDias(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d + n).toLocaleDateString('en-CA');
}

/** Teléfono: vacío es válido (es opcional); si se escribe, 7 a 15 dígitos y símbolos habituales. */
export function errorTelefono(t: string): string | null {
  const v = t.trim();
  if (!v) return null;
  if (!/^\+?[\d\s()-]+$/.test(v)) return 'El teléfono solo puede tener números, espacios, + ( ) y guiones.';
  const n = v.replace(/\D/g, '').length;
  return n >= 7 && n <= 15 ? null : 'El teléfono debe tener entre 7 y 15 dígitos.';
}
