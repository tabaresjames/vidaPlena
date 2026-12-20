export type Rol = 'admin' | 'recepcion' | 'medico' | 'paciente';
export type EstadoCita = 'pendiente' | 'confirmada' | 'cancelada' | 'realizada' | 'no_asistio';
export type EstadoPenalizacion = 'pendiente' | 'pagada' | 'anulada';

export interface Usuario {
  id: string; nombre: string; apellido: string; email: string; telefono?: string;
  rol: Rol; activo: boolean; especialidadId?: string;
}
export interface Especialidad { id: string; nombre: string; tarifaBase: number }
export interface Disponibilidad { id: string; medicoId: string; fecha: string; horaInicio: string; horaFin: string }
export interface Reserva { id: string; medicoId: string; pacienteId: string }
export interface Cita {
  id: string; pacienteId: string; medicoId: string; pacienteNombre: string; medicoNombre: string;
  especialidadId: string; fecha: string; hora: string; estado: EstadoCita; monto: number;
}
export interface Penalizacion {
  id: string; pacienteId: string; citaId: string; monto: number; motivo: string; estado: EstadoPenalizacion;
}
