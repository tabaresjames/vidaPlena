import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
} from 'firebase/firestore';
import { db } from './firebase';
import { slotId, slotsDeVentanas } from './slots';
import type {
  Adenda,
  Cita,
  Disponibilidad,
  Especialidad,
  EstadoCita,
  Historial,
  Penalizacion,
  Usuario,
  Ventana,
} from '../types';

const list = async <T>(name: string, ...c: QueryConstraint[]): Promise<T[]> =>
  (await getDocs(query(collection(db, name), ...c))).docs.map((d) => ({ id: d.id, ...d.data() }) as T);

// ---------- Catálogo ----------
export const getEspecialidades = () => list<Especialidad>('especialidades', orderBy('nombre'));
export async function getEspecialidad(id: string): Promise<Especialidad | null> {
  const s = await getDoc(doc(db, 'especialidades', id));
  return s.exists() ? ({ id: s.id, ...s.data() } as Especialidad) : null;
}
export const crearEspecialidad = (e: { nombre: string; tarifaBase: number }) =>
  addDoc(collection(db, 'especialidades'), { ...e, activa: true, actualizadaEn: serverTimestamp() });
/** Edita nombre, tarifa o estado. Si cambia la tarifa se guarda la anterior (rastro mínimo de auditoría). */
export const actualizarEspecialidad = (
  actual: Especialidad,
  cambios: { nombre: string; tarifaBase: number; activa: boolean },
) =>
  setDoc(doc(db, 'especialidades', actual.id), {
    nombre: cambios.nombre,
    tarifaBase: cambios.tarifaBase,
    activa: cambios.activa,
    ...(cambios.tarifaBase !== actual.tarifaBase
      ? { tarifaAnterior: actual.tarifaBase }
      : actual.tarifaAnterior !== undefined
        ? { tarifaAnterior: actual.tarifaAnterior }
        : {}),
    actualizadaEn: serverTimestamp(),
  });

// ---------- Usuarios ----------
export const getMedicos = () => list<Usuario>('users', where('rol', '==', 'medico'), where('activo', '==', true));
export const getUsuarios = () => list<Usuario>('users', orderBy('apellido'));
export const getUsuariosPorRol = (rol: Usuario['rol']) =>
  list<Usuario>('users', where('rol', '==', rol), where('activo', '==', true));
/** Datos de contacto propios: las reglas solo permiten estos tres campos (nunca rol ni estado). */
export const actualizarMiPerfil = (uid: string, d: Pick<Usuario, 'nombre' | 'apellido'> & { telefono: string }) =>
  updateDoc(doc(db, 'users', uid), d);
export const actualizarUsuario = (id: string, data: Record<string, unknown>) => updateDoc(doc(db, 'users', id), data);
export const crearPerfil = (uid: string, p: Pick<Usuario, 'nombre' | 'apellido' | 'email' | 'telefono'>) =>
  setDoc(doc(db, 'users', uid), {
    ...p,
    rol: 'paciente',
    activo: true,
    creadoEn: serverTimestamp(),
    consentimientoEn: serverTimestamp(),
  });

// ---------- Agenda del médico ----------
export const disponibilidadId = (medicoId: string, fecha: string) => `${medicoId}_${fecha}`;
export async function getDisponibilidad(medicoId: string, fecha: string): Promise<Disponibilidad | null> {
  const s = await getDoc(doc(db, 'disponibilidad', disponibilidadId(medicoId, fecha)));
  return s.exists() ? ({ id: s.id, ...s.data() } as Disponibilidad) : null;
}
export const getMisDisponibilidades = (medicoId: string) =>
  list<Disponibilidad>('disponibilidad', where('medicoId', '==', medicoId));
/**
 * Agrega una franja horaria a varios días del médico en un solo lote atómico (todo o nada).
 * Si el día ya tenía franjas, se suma la nueva y se recalculan los horarios ofrecidos.
 */
export async function agregarVentanas(medicoId: string, fechas: string[], v: Ventana) {
  const existentes = new Map((await getMisDisponibilidades(medicoId)).map((d) => [d.fecha, d]));
  const batch = writeBatch(db);
  for (const fecha of fechas) {
    const ventanas = [...(existentes.get(fecha)?.ventanas ?? []), v];
    batch.set(doc(db, 'disponibilidad', disponibilidadId(medicoId, fecha)), {
      medicoId,
      fecha,
      ventanas,
      slots: slotsDeVentanas(ventanas),
    });
  }
  await batch.commit();
}

/** Quita un día de la agenda del médico (bloqueo/vacaciones). No afecta citas ya reservadas. */
export const quitarDia = (medicoId: string, fecha: string) =>
  deleteDoc(doc(db, 'disponibilidad', disponibilidadId(medicoId, fecha)));

/** Reservas de un médico desde `desde` (YYYY-MM-DD) en adelante: consulta por rango de id (`medico_fecha_hora`), sin índice. */
export async function getReservasMedicoDesde(medicoId: string, desde: string) {
  const snap = await getDocs(
    query(
      collection(db, 'reservas'),
      where(documentId(), '>=', `${medicoId}_${desde}`),
      where(documentId(), '<', `${medicoId}_\uf8ff`),
    ),
  );
  return snap.docs.map((d) => {
    const [fecha, hora] = d.id.slice(medicoId.length + 1).split('_');
    return { fecha, hora };
  });
}
export const getReservasMedicoDia = async (medicoId: string, fecha: string) =>
  new Set(
    (await list<{ id: string }>('reservas', where('medicoId', '==', medicoId), where('fecha', '==', fecha))).map((r) =>
      r.id.split('_').pop()!,
    ),
  );

/** Quita UNA franja del día. Se rechaza si dejaría sin horario una cita ya reservada. */
export async function quitarVentana(medicoId: string, fecha: string, indice: number) {
  const actual = await getDisponibilidad(medicoId, fecha);
  if (!actual) return;
  const ventanas = actual.ventanas.filter((_, i) => i !== indice);
  const slots = slotsDeVentanas(ventanas);
  const sinCobertura = [...(await getReservasMedicoDia(medicoId, fecha))].filter((h) => !slots.includes(h)).sort();
  if (sinCobertura.length)
    throw new Error(`Esa franja tiene citas reservadas (${sinCobertura.join(', ')}). Cancélalas antes de quitarla.`);
  if (!ventanas.length) return quitarDia(medicoId, fecha);
  await setDoc(doc(db, 'disponibilidad', disponibilidadId(medicoId, fecha)), { medicoId, fecha, ventanas, slots });
}

// ---------- Citas ----------
/** Citas visibles según el rol (las reglas ya filtran; aquí pedimos solo lo propio para que la consulta sea válida). */
export const getCitas = (user: Usuario) => {
  if (user.rol === 'paciente') return list<Cita>('citas', where('pacienteId', '==', user.id));
  if (user.rol === 'medico') return list<Cita>('citas', where('medicoId', '==', user.id));
  return list<Cita>('citas');
};
/** Citas de una persona (solo personal): para avisar antes de desactivar a alguien con citas próximas. */
export const getCitasDe = (campo: 'pacienteId' | 'medicoId', id: string) => list<Cita>('citas', where(campo, '==', id));

/**
 * Agenda una cita de forma atómica: cita + reserva en un batch.
 * Si el horario ya está ocupado, la regla de `reservas` rechaza el batch completo (no hay doble reserva).
 */
export async function agendarCita(c: Omit<Cita, 'id' | 'estado' | 'canceladaPor' | 'canceladaEn'>) {
  const citaRef = doc(collection(db, 'citas'));
  const batch = writeBatch(db);
  batch.set(citaRef, { ...c, estado: 'pendiente', creadaEn: serverTimestamp() });
  batch.set(doc(db, 'reservas', slotId(c.medicoId, c.fecha, c.hora)), {
    medicoId: c.medicoId,
    pacienteId: c.pacienteId,
    fecha: c.fecha,
    citaId: citaRef.id,
  });
  await batch.commit();
  return citaRef.id;
}

export async function cancelarCita(c: Cita, por: 'paciente' | 'personal' | 'medico') {
  const batch = writeBatch(db);
  batch.update(doc(db, 'citas', c.id), { estado: 'cancelada', canceladaEn: serverTimestamp(), canceladaPor: por });
  batch.delete(doc(db, 'reservas', slotId(c.medicoId, c.fecha, c.hora)));
  await batch.commit();
}

export const cambiarEstadoCita = (id: string, estado: EstadoCita) => updateDoc(doc(db, 'citas', id), { estado });

// ---------- Penalizaciones ----------
/** Una penalización por cita (id = id de la cita): evita duplicados. */
export const crearPenalizacion = (p: Omit<Penalizacion, 'id'>, creadaPor: string) =>
  setDoc(doc(db, 'penalizaciones', p.citaId), { ...p, creadaPor, creadaEn: serverTimestamp() });
export const getPenalizaciones = (user: Usuario) =>
  user.rol === 'paciente'
    ? list<Penalizacion>('penalizaciones', where('pacienteId', '==', user.id))
    : list<Penalizacion>('penalizaciones');
export const getPenalizacionesDe = (pacienteId: string) =>
  list<Penalizacion>('penalizaciones', where('pacienteId', '==', pacienteId));
/** Pendiente -> pagada | anulada (final). Queda quién y cuándo. */
export const resolverPenalizacion = (id: string, estado: 'pagada' | 'anulada', uid: string) =>
  updateDoc(doc(db, 'penalizaciones', id), { estado, resueltaPor: uid, resueltaEn: serverTimestamp() });

// ---------- Historia clínica ----------
/** Historia clínica (id = id de la cita) y cierre de la cita en un solo lote atómico. */
export async function atenderCita(h: {
  citaId: string;
  pacienteId: string;
  medicoId: string;
  diagnostico: string;
  receta: string;
}) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'historiales', h.citaId), { ...h, creadoEn: serverTimestamp() });
  batch.update(doc(db, 'citas', h.citaId), { estado: 'realizada' });
  await batch.commit();
}
export const getHistoriales = (user: Usuario) =>
  list<Historial>('historiales', where(user.rol === 'medico' ? 'medicoId' : 'pacienteId', '==', user.id));
export const getAdendas = (citaId: string) => list<Adenda>(`historiales/${citaId}/adendas`, orderBy('creadoEn'));
/** Las historias son inmutables: una corrección se registra como adenda (también inmutable). */
export const agregarAdenda = (citaId: string, medicoId: string, texto: string) =>
  addDoc(collection(db, 'historiales', citaId, 'adendas'), { medicoId, texto, creadoEn: serverTimestamp() });
