import {
  addDoc, collection, doc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch, orderBy, type QueryConstraint,
} from 'firebase/firestore';
import { db } from './firebase';
import { slotId } from './slots';
import type { Cita, Disponibilidad, Especialidad, EstadoCita, Penalizacion, Usuario } from '../types';

const list = async <T,>(name: string, ...c: QueryConstraint[]): Promise<T[]> =>
  (await getDocs(query(collection(db, name), ...c))).docs.map((d) => ({ id: d.id, ...d.data() }) as T);

export const getEspecialidades = () => list<Especialidad>('especialidades', orderBy('nombre'));
export const getMedicos = () => list<Usuario>('users', where('rol', '==', 'medico'), where('activo', '==', true));
export const getUsuarios = () => list<Usuario>('users', orderBy('apellido'));
export const getDisponibilidad = (medicoId: string, fecha: string) =>
  list<Disponibilidad>('disponibilidad', where('medicoId', '==', medicoId), where('fecha', '==', fecha));
export const getMisDisponibilidades = (medicoId: string) =>
  list<Disponibilidad>('disponibilidad', where('medicoId', '==', medicoId));

export const getReservasMedicoDia = async (medicoId: string, fecha: string) =>
  new Set((await list<{ id: string }>('reservas', where('medicoId', '==', medicoId), where('fecha', '==', fecha))).map((r) => r.id.split('_').pop()!));

/** Citas visibles según el rol (las reglas ya filtran; aquí pedimos solo lo propio para que la consulta sea válida). */
export const getCitas = (user: Usuario) => {
  if (user.rol === 'paciente') return list<Cita>('citas', where('pacienteId', '==', user.id));
  if (user.rol === 'medico') return list<Cita>('citas', where('medicoId', '==', user.id));
  return list<Cita>('citas');
};

/**
 * Agenda una cita de forma atómica: cita + reserva en un batch.
 * Si el horario ya está ocupado, la regla de `reservas` rechaza el batch completo (no hay doble reserva).
 */
export async function agendarCita(c: Omit<Cita, 'id' | 'estado'>) {
  const citaRef = doc(collection(db, 'citas'));
  const batch = writeBatch(db);
  batch.set(citaRef, { ...c, estado: 'pendiente', creadaEn: serverTimestamp() });
  batch.set(doc(db, 'reservas', slotId(c.medicoId, c.fecha, c.hora)), {
    medicoId: c.medicoId, pacienteId: c.pacienteId, fecha: c.fecha, citaId: citaRef.id,
  });
  await batch.commit();
  return citaRef.id;
}

export async function cancelarCita(c: Cita) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'citas', c.id), { estado: 'cancelada', canceladaEn: serverTimestamp() });
  batch.delete(doc(db, 'reservas', slotId(c.medicoId, c.fecha, c.hora)));
  await batch.commit();
}

export const cambiarEstadoCita = (id: string, estado: EstadoCita) => updateDoc(doc(db, 'citas', id), { estado });

export const crearPenalizacion = (p: Omit<Penalizacion, 'id'>) =>
  addDoc(collection(db, 'penalizaciones'), { ...p, creadaEn: serverTimestamp() });
export const getPenalizaciones = (user: Usuario) =>
  user.rol === 'paciente' ? list<Penalizacion>('penalizaciones', where('pacienteId', '==', user.id)) : list<Penalizacion>('penalizaciones');
export const cambiarEstadoPenalizacion = (id: string, estado: Penalizacion['estado']) =>
  updateDoc(doc(db, 'penalizaciones', id), { estado });

export const guardarEspecialidad = (e: Omit<Especialidad, 'id'>) => addDoc(collection(db, 'especialidades'), e);
export const actualizarUsuario = (id: string, data: Partial<Usuario>) => updateDoc(doc(db, 'users', id), data);
export const crearDisponibilidad = (d: Omit<Disponibilidad, 'id'>) => addDoc(collection(db, 'disponibilidad'), d);

export const crearHistorial = (h: { citaId: string; pacienteId: string; medicoId: string; diagnostico: string; receta: string }) =>
  addDoc(collection(db, 'historiales'), { ...h, creadoEn: serverTimestamp() });
export const getHistoriales = (user: Usuario) =>
  list<{ id: string; citaId: string; diagnostico: string; receta: string; medicoId: string; pacienteId: string }>(
    'historiales', where(user.rol === 'medico' ? 'medicoId' : 'pacienteId', '==', user.id));

export const crearPerfil = (uid: string, p: Pick<Usuario, 'nombre' | 'apellido' | 'email' | 'telefono'>) =>
  setDoc(doc(db, 'users', uid), { ...p, rol: 'paciente', activo: true, creadoEn: serverTimestamp() });
