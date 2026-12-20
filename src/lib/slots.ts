/** Convierte "HH:MM" a minutos desde medianoche. */
export const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
export const toHHMM = (min: number): string =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** Id determinista: es lo que impide la doble reserva (ver firestore.rules > reservas). */
export const slotId = (medicoId: string, fecha: string, hora: string) => `${medicoId}_${fecha}_${hora}`;

/** Genera los horarios de una ventana de disponibilidad, cada `duracion` minutos. */
export function generarSlots(horaInicio: string, horaFin: string, duracion = 30): string[] {
  const out: string[] = [];
  for (let t = toMinutes(horaInicio); t + duracion <= toMinutes(horaFin); t += duracion) out.push(toHHMM(t));
  return out;
}

/** Slots libres: quita los ya reservados y, si es hoy, los que ya pasaron. */
export function slotsLibres(
  ventanas: { horaInicio: string; horaFin: string }[],
  ocupados: Set<string>,
  opts: { fecha: string; ahora?: Date; duracion?: number },
): string[] {
  const ahora = opts.ahora ?? new Date();
  const hoy = ahora.toLocaleDateString('en-CA');
  const minAhora = ahora.getHours() * 60 + ahora.getMinutes();
  const set = new Set<string>();
  for (const v of ventanas) generarSlots(v.horaInicio, v.horaFin, opts.duracion).forEach((s) => set.add(s));
  return [...set]
    .filter((s) => !ocupados.has(s))
    .filter((s) => opts.fecha > hoy || (opts.fecha === hoy && toMinutes(s) > minAhora))
    .sort();
}

/** ¿Se solapan dos ventanas del mismo día? Útil para validar al crear disponibilidad. */
export const seSolapan = (a: { horaInicio: string; horaFin: string }, b: { horaInicio: string; horaFin: string }) =>
  toMinutes(a.horaInicio) < toMinutes(b.horaFin) && toMinutes(b.horaInicio) < toMinutes(a.horaFin);

/** Une varias ventanas en la lista única de horarios ofrecidos (lo que las reglas de Firestore comprueban). */
export const slotsDeVentanas = (ventanas: { horaInicio: string; horaFin: string }[], duracion = 30): string[] =>
  [...new Set(ventanas.flatMap((v) => generarSlots(v.horaInicio, v.horaFin, duracion)))].sort();

/** Fechas (YYYY-MM-DD) de una repetición semanal: la inicial y las `semanas - 1` siguientes (cada 7 días, hora local). */
export function fechasSemanales(inicio: string, semanas: number): string[] {
  const [y, m, d] = inicio.split('-').map(Number);
  return Array.from({ length: Math.max(1, semanas) }, (_, i) =>
    new Date(y, m - 1, d + 7 * i).toLocaleDateString('en-CA'),
  );
}

/**
 * Fechas (YYYY-MM-DD) de una repetición semanal: desde `inicio`, durante `semanas` semanas (7 días cada una),
 * solo los días de la semana elegidos (0 = domingo … 6 = sábado). Con un solo día equivale a `fechasSemanales`.
 */
export function fechasRepetidas(inicio: string, semanas: number, dias: number[]): string[] {
  const [y, m, d] = inicio.split('-').map(Number);
  const out: string[] = [];
  for (let i = 0; i < Math.max(1, semanas) * 7; i++) {
    const f = new Date(y, m - 1, d + i);
    if (dias.includes(f.getDay())) out.push(f.toLocaleDateString('en-CA'));
  }
  return out;
}
