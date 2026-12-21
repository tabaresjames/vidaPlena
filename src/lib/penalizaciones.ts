export const HORAS_MINIMAS_CANCELACION = 24;
/** Cancelación con menos de 24 h: 20 % de la tarifa. */
export const PORCENTAJE_PENALIZACION = 0.2;
/** Inasistencia sin cancelar: 50 % de la tarifa (también es el tope que imponen las reglas de seguridad). */
export const PORCENTAJE_INASISTENCIA = 0.5;

/** Horas que faltan entre `ahora` y la cita (fecha YYYY-MM-DD, hora HH:MM, hora local). */
export function horasHastaCita(fecha: string, hora: string, ahora = new Date()): number {
  const cita = new Date(`${fecha}T${hora}:00`);
  return (cita.getTime() - ahora.getTime()) / 36e5;
}

/** Cargo de una cancelación tardía sobre una tarifa dada (sin mirar fechas). */
export const cargoCancelacionTardia = (monto: number) => Math.round(monto * PORCENTAJE_PENALIZACION);
/** Cargo de una inasistencia sobre una tarifa dada. */
export const cargoInasistencia = (monto: number) => Math.floor(monto * PORCENTAJE_INASISTENCIA);

/**
 * Regla de negocio: cancelar con menos de 24 h de antelación cuesta el 20 % de la tarifa.
 * Devuelve 0 si no corresponde penalización.
 */
export function montoPenalizacion(monto: number, fecha: string, hora: string, ahora = new Date()): number {
  if (horasHastaCita(fecha, hora, ahora) >= HORAS_MINIMAS_CANCELACION) return 0;
  return cargoCancelacionTardia(monto);
}
