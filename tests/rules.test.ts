import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
} from 'firebase/firestore';

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'vida-plena-test',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(() => env.cleanup());

const user = (rol: string, extra = {}) => ({
  nombre: 'N',
  apellido: 'A',
  email: 'x@x.co',
  rol,
  activo: true,
  ...extra,
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users/admin1'), user('admin'));
    await setDoc(doc(db, 'users/rec1'), user('recepcion'));
    await setDoc(doc(db, 'users/med1'), user('medico', { especialidadId: 'e1' }));
    await setDoc(doc(db, 'users/med2'), user('medico', { especialidadId: 'e1' }));
    await setDoc(doc(db, 'users/pac1'), user('paciente'));
    await setDoc(doc(db, 'users/pac2'), user('paciente'));
    await setDoc(doc(db, 'users/inactivo'), user('admin', { activo: false }));
    await setDoc(doc(db, 'historiales/h1'), { pacienteId: 'pac1', medicoId: 'med1', diagnostico: 'Gripe' });
    await setDoc(doc(db, 'especialidades/e1'), { nombre: 'Cardio', tarifaBase: 50000 });
    await setDoc(doc(db, 'disponibilidad/med1_2026-12-21'), {
      medicoId: 'med1',
      fecha: '2026-12-21',
      slots: ['09:00', '09:30', '10:00'],
    });
    await setDoc(doc(db, 'citas/c1'), {
      pacienteId: 'pac1',
      medicoId: 'med1',
      estado: 'pendiente',
      monto: 50000,
      fecha: '2026-12-21',
      hora: '09:00',
    });
    await setDoc(doc(db, 'reservas/med1_2026-12-21_09:00'), {
      pacienteId: 'pac1',
      medicoId: 'med1',
      fecha: '2026-12-21',
      citaId: 'c1',
    });
  });
});

const as = (uid?: string) =>
  (uid ? env.authenticatedContext(uid, { email_verified: true }) : env.unauthenticatedContext()).firestore();

describe('Autenticación', () => {
  it('anónimo no lee nada', async () => {
    await assertFails(getDoc(doc(as(), 'citas/c1')));
    await assertFails(getDoc(doc(as(), 'historiales/h1')));
    await assertFails(getDoc(doc(as(), 'users/pac1')));
  });
  it('un admin desactivado pierde sus privilegios', async () => {
    await assertFails(setDoc(doc(as('inactivo'), 'especialidades/e1'), { nombre: 'X', tarifaBase: 1 }));
  });
});

describe('Directorio de usuarios', () => {
  it('un paciente puede consultar médicos activos (para agendar)', async () => {
    await assertSucceeds(
      getDocs(query(collection(as('pac1'), 'users'), where('rol', '==', 'medico'), where('activo', '==', true))),
    );
  });
  it('un paciente NO puede ver el perfil de otro paciente ni listar todos los usuarios', async () => {
    await assertFails(getDoc(doc(as('pac1'), 'users/pac2')));
    await assertFails(getDocs(collection(as('pac1'), 'users')));
  });
});

describe('Escalada de privilegios', () => {
  it('auto-registro solo como paciente', async () => {
    await assertSucceeds(
      setDoc(doc(as('nuevo'), 'users/nuevo'), {
        nombre: 'A',
        apellido: 'B',
        email: 'a@b.co',
        rol: 'paciente',
        activo: true,
        consentimientoEn: serverTimestamp(),
      }),
    );
  });
  it('el registro exige el consentimiento de datos con la hora del servidor', async () => {
    const base = { nombre: 'A', apellido: 'B', email: 'a@b.co', rol: 'paciente', activo: true };
    await assertFails(setDoc(doc(as('nuevo'), 'users/nuevo'), base));
    await assertFails(setDoc(doc(as('nuevo'), 'users/nuevo'), { ...base, consentimientoEn: new Date('2020-01-01') }));
    await assertFails(
      setDoc(doc(as('nuevo'), 'users/nuevo'), {
        ...base,
        consentimientoEn: serverTimestamp(),
        telefono: '1'.repeat(21),
      }),
    );
  });
  it('no se puede auto-registrar como admin', async () => {
    await assertFails(
      setDoc(doc(as('nuevo'), 'users/nuevo'), {
        nombre: 'A',
        apellido: 'B',
        email: 'a@b.co',
        rol: 'admin',
        activo: true,
      }),
    );
  });
  it('un paciente no puede cambiarse el rol', async () => {
    await assertFails(updateDoc(doc(as('pac1'), 'users/pac1'), { rol: 'admin' }));
  });
  it('el perfil propio exige nombre y apellido no vacíos y no permite cambiar el correo', async () => {
    await assertFails(updateDoc(doc(as('pac1'), 'users/pac1'), { nombre: '' }));
    await assertFails(updateDoc(doc(as('pac1'), 'users/pac1'), { email: 'otro@x.co' }));
    await assertSucceeds(updateDoc(doc(as('pac1'), 'users/pac1'), { nombre: 'Pablo', apellido: 'Pérez' }));
  });
  it('un paciente sí puede editar su teléfono', async () => {
    await assertSucceeds(updateDoc(doc(as('pac1'), 'users/pac1'), { telefono: '3000000000' }));
  });
  it('solo admin cambia roles; nadie borra usuarios', async () => {
    await assertSucceeds(updateDoc(doc(as('admin1'), 'users/med2'), { rol: 'recepcion' }));
    await assertFails(deleteDoc(doc(as('admin1'), 'users/pac2')));
  });
});

describe('Historias clínicas (datos sensibles)', () => {
  it('el paciente lee la suya', async () => {
    await assertSucceeds(getDoc(doc(as('pac1'), 'historiales/h1')));
  });
  it('otro paciente NO la lee', async () => {
    await assertFails(getDoc(doc(as('pac2'), 'historiales/h1')));
  });
  it('otro médico NO la lee', async () => {
    await assertFails(getDoc(doc(as('med2'), 'historiales/h1')));
  });
  it('recepción NO la lee', async () => {
    await assertFails(getDoc(doc(as('rec1'), 'historiales/h1')));
  });
  it('listar toda la colección está prohibido a un paciente', async () => {
    await assertFails(getDocs(collection(as('pac1'), 'historiales')));
  });
  it('el médico crea a su nombre y es inmutable', async () => {
    await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), 'citas/c1'), { estado: 'confirmada' }));
    await assertSucceeds(
      setDoc(doc(as('med1'), 'historiales/c1'), {
        citaId: 'c1',
        pacienteId: 'pac1',
        medicoId: 'med1',
        diagnostico: 'Control',
      }),
    );
    await assertFails(
      setDoc(doc(as('med1'), 'historiales/h3'), {
        citaId: 'c1',
        pacienteId: 'pac1',
        medicoId: 'med2',
        diagnostico: 'Suplantación',
      }),
    );
    await assertFails(updateDoc(doc(as('med1'), 'historiales/h1'), { diagnostico: 'Alterado' }));
    await assertFails(deleteDoc(doc(as('med1'), 'historiales/h1')));
  });
});

describe('Citas y reservas', () => {
  it('paciente ve sus citas pero no las ajenas', async () => {
    await assertSucceeds(getDoc(doc(as('pac1'), 'citas/c1')));
    await assertFails(getDoc(doc(as('pac2'), 'citas/c1')));
  });
  const agendar = (uid: string, over = {}, hora = '09:30') => {
    const db = as(uid);
    const b = writeBatch(db);
    const c = {
      pacienteId: 'pac2',
      medicoId: 'med1',
      pacienteNombre: 'Paciente Dos',
      medicoNombre: 'Medico Uno',
      especialidadId: 'e1',
      fecha: '2026-12-21',
      hora,
      estado: 'pendiente',
      monto: 50000,
      ...over,
    };
    b.set(doc(db, 'citas/c2'), c);
    b.set(doc(db, `reservas/med1_2026-12-21_${hora}`), {
      pacienteId: c.pacienteId,
      medicoId: 'med1',
      fecha: '2026-12-21',
      citaId: 'c2',
    });
    return b.commit();
  };
  it('paciente agenda para sí mismo, no para otro, y siempre como pendiente', async () => {
    await assertSucceeds(agendar('pac2'));
  });
  it('no puede agendar a nombre de otro paciente, ni con otro estado, ni con monto distinto', async () => {
    await assertFails(agendar('pac2', { pacienteId: 'pac1' }));
    await assertFails(agendar('pac2', { estado: 'realizada' }));
    await assertFails(agendar('pac2', { monto: 1 }));
  });
  it('NO se puede reservar un horario ya ocupado (doble reserva)', async () => {
    await assertFails(agendar('pac2', {}, '09:00')); // ya lo tiene pac1
    await assertSucceeds(agendar('pac2', {}, '09:30'));
  });
  it('el paciente solo puede cancelar su cita, nada más', async () => {
    await assertSucceeds(
      updateDoc(doc(as('pac1'), 'citas/c1'), {
        estado: 'cancelada',
        canceladaEn: serverTimestamp(),
        canceladaPor: 'paciente',
      }),
    );
    await assertFails(updateDoc(doc(as('pac1'), 'citas/c1'), { monto: 0 }));
    await assertFails(
      updateDoc(doc(as('pac2'), 'citas/c1'), {
        estado: 'cancelada',
        canceladaEn: serverTimestamp(),
        canceladaPor: 'paciente',
      }),
    );
  });
  it('el paciente no puede falsificar la hora de cancelación', async () => {
    await assertFails(
      updateDoc(doc(as('pac1'), 'citas/c1'), {
        estado: 'cancelada',
        canceladaEn: new Date('2020-01-01'),
        canceladaPor: 'paciente',
      }),
    );
  });
  it('el paciente no puede marcarse la cita como realizada', async () => {
    await assertFails(updateDoc(doc(as('pac1'), 'citas/c1'), { estado: 'realizada' }));
  });
  it('el médico confirma solo sus citas', async () => {
    await assertSucceeds(updateDoc(doc(as('med1'), 'citas/c1'), { estado: 'confirmada' }));
    await assertFails(updateDoc(doc(as('med2'), 'citas/c1'), { estado: 'confirmada' }));
  });
});

describe('Agenda del médico', () => {
  const dia = { medicoId: 'med1', fecha: '2026-12-28', slots: ['09:00'] };
  it('el médico crea y quita días de SU agenda, no de otro', async () => {
    await assertSucceeds(setDoc(doc(as('med1'), 'disponibilidad/med1_2026-12-28'), dia));
    await assertFails(setDoc(doc(as('med2'), 'disponibilidad/med1_2026-12-29'), { ...dia, fecha: '2026-12-29' }));
    await assertSucceeds(deleteDoc(doc(as('med1'), 'disponibilidad/med1_2026-12-28')));
    await assertFails(deleteDoc(doc(as('med2'), 'disponibilidad/med1_2026-12-21')));
  });
  it('el id debe corresponder a médico y fecha (no se puede sobrescribir otro día)', async () => {
    await assertFails(setDoc(doc(as('med1'), 'disponibilidad/med1_2026-12-21'), dia));
  });
  it('un paciente no puede escribir disponibilidad', async () => {
    await assertFails(setDoc(doc(as('pac1'), 'disponibilidad/pac1_2026-12-28'), { ...dia, medicoId: 'pac1' }));
  });
});

describe('Penalizaciones y catálogo', () => {
  it('solo el personal crea penalizaciones; no se borran', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), 'citas/cx'), {
        pacienteId: 'pac1',
        medicoId: 'med1',
        estado: 'cancelada',
        canceladaPor: 'paciente',
        monto: 50000,
      }),
    );
    const p = {
      pacienteId: 'pac1',
      citaId: 'cx',
      monto: 10000,
      motivo: 'Cancelación tardía',
      estado: 'pendiente',
      creadaPor: 'rec1',
    };
    await assertSucceeds(setDoc(doc(as('rec1'), 'penalizaciones/cx'), p));
    await assertFails(setDoc(doc(as('pac1'), 'penalizaciones/cx'), p));
    await assertFails(deleteDoc(doc(as('rec1'), 'penalizaciones/cx')));
  });
  it('solo admin gestiona especialidades', async () => {
    await assertSucceeds(setDoc(doc(as('admin1'), 'especialidades/e1'), { nombre: 'Cardiología', tarifaBase: 80000 }));
    await assertFails(setDoc(doc(as('rec1'), 'especialidades/e2'), { nombre: 'X', tarifaBase: 1 }));
    await assertFails(setDoc(doc(as('admin1'), 'especialidades/e3'), { nombre: 'X', tarifaBase: -1 }));
    await assertFails(setDoc(doc(as('admin1'), 'especialidades/e4'), { nombre: 'X', tarifaBase: 5 }));
  });
  it('colecciones no declaradas están denegadas', async () => {
    await assertFails(setDoc(doc(as('admin1'), 'cualquiera/x'), { a: 1 }));
  });
});
