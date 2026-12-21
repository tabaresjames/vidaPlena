import { hoyISO, yaPaso } from './fechas';
import type { Cita } from '../types';

/** Máximo de citas vigentes (pendientes o confirmadas, futuras) por paciente. Evita acaparar la agenda. Se aplica en la interfaz. */
export const MAX_CITAS_VIGENTES = 3;

export const esVigente = (c: Pick<Cita, 'estado'>) => c.estado === 'pendiente' || c.estado === 'confirmada';
/** Vigente y con fecha futura. */
export const esProxima = (c: Pick<Cita, 'estado' | 'fecha' | 'hora'>, ahora = new Date()) =>
  esVigente(c) && !yaPaso(c.fecha, c.hora, ahora);
/** Debía haberse atendido ya, pero nadie cerró la cita (ni realizada ni inasistencia ni cancelada). */
export const esVencida = (c: Pick<Cita, 'estado' | 'fecha' | 'hora'>, ahora = new Date()) =>
  esVigente(c) && yaPaso(c.fecha, c.hora, ahora);

export type GrupoCita = 'proximas' | 'pasadas' | 'canceladas';
/**
 * "Próximas" = lo que aún requiere acción: vigentes de hoy en adelante (las de hoy cuya hora ya pasó siguen aquí,
 * marcadas «Por cerrar», porque es cuando hay que atenderlas o marcar la inasistencia).
 * Una cita vigente de un día anterior sin cerrar pasa a «Pasadas».
 */
export function grupoDeCita(c: Pick<Cita, 'estado' | 'fecha' | 'hora'>, ahora = new Date()): GrupoCita {
  if (c.estado === 'cancelada') return 'canceladas';
  if (c.estado === 'realizada' || c.estado === 'no_asistio') return 'pasadas';
  return c.fecha >= hoyISO(ahora) ? 'proximas' : 'pasadas';
}

/** ¿El paciente ya tiene una cita vigente a esa fecha y hora (con cualquier médico)? */
export const choqueDeHorario = (citas: Cita[], fecha: string, hora: string) =>
  citas.find((c) => esVigente(c) && c.fecha === fecha && c.hora === hora);

/** Texto de quién canceló, para que el paciente entienda por qué desapareció su cita. */
export const quienCancelo = (c: Pick<Cita, 'canceladaPor'>) =>
  c.canceladaPor === 'paciente'
    ? 'Cancelada por el paciente'
    : c.canceladaPor === 'medico'
      ? 'Cancelada por el médico'
      : c.canceladaPor === 'personal'
        ? 'Cancelada por la clínica'
        : 'Cancelada';
