import type { Cita, EstadoCita, Penalizacion } from '../types';

export interface Resumen {
  total: number;
  porEstado: Record<EstadoCita, number>;
  /** Cancelaciones sobre el total de citas (0 si no hay citas). */
  tasaCancelacion: number;
  /** Inasistencias sobre las citas que ya debieron ocurrir (realizadas + no asistió). */
  tasaInasistencia: number;
  /** Suma de montos de citas realizadas. */
  ingresos: number;
  /** Suma de montos de citas canceladas o con inasistencia (ingreso no percibido). */
  ingresoPerdido: number;
  penalizaciones: { pendiente: number; pagada: number; anulada: number };
  porEspecialidad: { clave: string; citas: number; ingresos: number }[];
  porMedico: { clave: string; citas: number; realizadas: number }[];
}

const ESTADOS: EstadoCita[] = ['pendiente', 'confirmada', 'cancelada', 'realizada', 'no_asistio'];
const ratio = (a: number, b: number) => (b === 0 ? 0 : a / b);

/** Citas cuya fecha cae en [desde, hasta] (YYYY-MM-DD, ambos opcionales e inclusivos). */
export const filtrarPorFecha = (citas: Cita[], desde?: string, hasta?: string) =>
  citas.filter((c) => (!desde || c.fecha >= desde) && (!hasta || c.fecha <= hasta));

export function calcularResumen(
  citas: Cita[],
  penalizaciones: Penalizacion[],
  nombreEspecialidad: (id: string) => string = (id) => id,
): Resumen {
  const porEstado = Object.fromEntries(ESTADOS.map((e) => [e, 0])) as Record<EstadoCita, number>;
  const esp = new Map<string, { citas: number; ingresos: number }>();
  const med = new Map<string, { citas: number; realizadas: number }>();
  let ingresos = 0;
  let ingresoPerdido = 0;

  for (const c of citas) {
    porEstado[c.estado] += 1;
    if (c.estado === 'realizada') ingresos += c.monto;
    if (c.estado === 'cancelada' || c.estado === 'no_asistio') ingresoPerdido += c.monto;

    const e = esp.get(c.especialidadId) ?? { citas: 0, ingresos: 0 };
    e.citas += 1;
    if (c.estado === 'realizada') e.ingresos += c.monto;
    esp.set(c.especialidadId, e);

    const m = med.get(c.medicoNombre) ?? { citas: 0, realizadas: 0 };
    m.citas += 1;
    if (c.estado === 'realizada') m.realizadas += 1;
    med.set(c.medicoNombre, m);
  }

  const pen = { pendiente: 0, pagada: 0, anulada: 0 };
  for (const p of penalizaciones) pen[p.estado] += p.monto;

  return {
    total: citas.length,
    porEstado,
    tasaCancelacion: ratio(porEstado.cancelada, citas.length),
    tasaInasistencia: ratio(porEstado.no_asistio, porEstado.realizada + porEstado.no_asistio),
    ingresos,
    ingresoPerdido,
    penalizaciones: pen,
    porEspecialidad: [...esp]
      .map(([k, v]) => ({ clave: nombreEspecialidad(k), ...v }))
      .sort((a, b) => b.citas - a.citas),
    porMedico: [...med].map(([k, v]) => ({ clave: k, ...v })).sort((a, b) => b.citas - a.citas),
  };
}

export const pct = (x: number) => `${(x * 100).toFixed(1).replace('.', ',')} %`;
