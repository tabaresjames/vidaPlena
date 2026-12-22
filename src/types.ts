export type Rol = 'admin' | 'recepcion' | 'medico' | 'paciente';
export type EstadoCita = 'pendiente' | 'confirmada' | 'cancelada' | 'realizada' | 'no_asistio';
export type EstadoPenalizacion = 'pendiente' | 'pagada' | 'anulada';

export interface Usuario {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  telefono?: string;
  rol: Rol;
  activo: boolean;
  especialidadId?: string;
  /** Cuenta de demostración pública (clave a la vista de todos): las reglas le quitan poder de administración. */
  demo?: boolean;
}
export interface Especialidad {
  id: string;
  nombre: string;
  tarifaBase: number;
  /** Ausente en datos antiguos = activa. Las especialidades no se borran: se desactivan. */
  activa?: boolean;
  tarifaAnterior?: number;
}
/** Una especialidad sin el campo `activa` se considera activa (compatibilidad con datos anteriores). */
export const estaActiva = (e: Pick<Especialidad, 'activa'>) => e.activa !== false;
export interface Ventana {
  horaInicio: string;
  horaFin: string;
}
/** Un documento por médico y día (id = medico_fecha). `slots` es lo que validan las reglas. */
export interface Disponibilidad {
  id: string;
  medicoId: string;
  fecha: string;
  ventanas: Ventana[];
  slots: string[];
}
export interface Reserva {
  id: string;
  medicoId: string;
  pacienteId: string;
}
export interface Cita {
  id: string;
  pacienteId: string;
  medicoId: string;
  pacienteNombre: string;
  medicoNombre: string;
  especialidadId: string;
  fecha: string;
  hora: string;
  estado: EstadoCita;
  monto: number;
  canceladaPor?: 'paciente' | 'personal' | 'medico';
  canceladaEn?: { toDate(): Date };
}
export interface Penalizacion {
  id: string;
  pacienteId: string;
  pacienteNombre?: string;
  citaId: string;
  citaFecha?: string;
  citaHora?: string;
  monto: number;
  motivo: string;
  estado: EstadoPenalizacion;
  resueltaPor?: string;
  resueltaEn?: { toDate(): Date };
}
export interface Historial {
  id: string;
  citaId: string;
  diagnostico: string;
  receta: string;
  medicoId: string;
  pacienteId: string;
}
export interface Adenda {
  id: string;
  medicoId: string;
  texto: string;
  creadoEn?: { toDate(): Date };
}
