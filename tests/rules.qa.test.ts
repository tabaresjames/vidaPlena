// QA adversarial: cada prueba intenta VULNERAR el sistema. Todas deben ser rechazadas por las reglas.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp, writeBatch } from 'firebase/firestore';

let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'vida-plena-qa',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(() => env.cleanup());
const u = (rol: string, x = {}) => ({ nombre: 'N', apellido: 'A', email: 'x@x.co', rol, activo: true, ...x });
const as = (uid: string) => env.authenticatedContext(uid, { email_verified: true }).firestore();

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const [id, rol] of [
      ['admin1', 'admin'],
      ['rec1', 'recepcion'],
      ['med1', 'medico'],
      ['med2', 'medico'],
      ['pac1', 'paciente'],
      ['pac2', 'paciente'],
    ])
      await setDoc(doc(db, `users/${id}`), u(rol, rol === 'medico' ? { especialidadId: 'e1' } : {}));
    await setDoc(doc(db, 'especialidades/e1'), { nombre: 'Cardio', tarifaBase: 100000 });
    await setDoc(doc(db, 'disponibilidad/med1_2026-12-21'), {
      medicoId: 'med1',
      fecha: '2026-12-21',
      slots: ['09:00', '09:30'],
    });
    await setDoc(doc(db, 'citas/real'), { pacienteId: 'pac1', medicoId: 'med1', estado: 'realizada', monto: 100000 });
    await setDoc(doc(db, 'citas/conf'), {
      pacienteId: 'pac1',
      medicoId: 'med1',
      estado: 'confirmada',
      monto: 100000,
      fecha: '2026-12-21',
      hora: '09:00',
    });
    await setDoc(doc(db, 'reservas/med1_2026-12-21_09:00'), { pacienteId: 'pac1', medicoId: 'med1', citaId: 'conf' });
    await setDoc(doc(db, 'citas/cancel'), {
      pacienteId: 'pac1',
      medicoId: 'med1',
      estado: 'cancelada',
      canceladaPor: 'paciente',
      monto: 100000,
    });
    await setDoc(doc(db, 'citas/cancelPersonal'), {
      pacienteId: 'pac1',
      medicoId: 'med1',
      estado: 'cancelada',
      canceladaPor: 'personal',
      monto: 100000,
    });
  });
});

describe('QA-01 Integridad económica', () => {
  const cita = {
    pacienteId: 'pac2',
    medicoId: 'med1',
    pacienteNombre: 'x',
    medicoNombre: 'y',
    especialidadId: 'e1',
    fecha: '2026-12-21',
    hora: '09:30',
    estado: 'pendiente',
    monto: 100000,
  };
  async function reservar(uid: string, c: typeof cita) {
    const db = as(uid);
    const b = writeBatch(db);
    b.set(doc(db, 'citas/nueva'), c);
    b.set(doc(db, `reservas/${c.medicoId}_${c.fecha}_${c.hora}`), {
      medicoId: c.medicoId,
      pacienteId: c.pacienteId,
      fecha: c.fecha,
      citaId: 'nueva',
    });
    return b.commit();
  }
  it('flujo legítimo funciona', () => assertSucceeds(reservar('pac2', cita)));
  it('el paciente NO puede fijar un monto distinto a la tarifa (monto 0)', () =>
    assertFails(reservar('pac2', { ...cita, monto: 0 })));
  it('NO se puede agendar fuera de los horarios que el médico ofrece', () =>
    assertFails(reservar('pac2', { ...cita, hora: '03:00' })));
  it('NO se puede agendar un día sin disponibilidad', () =>
    assertFails(reservar('pac2', { ...cita, fecha: '2026-12-25' })));
  it('NO se puede agendar con un médico que no es médico', () =>
    assertFails(reservar('pac2', { ...cita, medicoId: 'pac1' })));
  it('NO se puede crear una cita sin su reserva (saltarse el control de doble reserva)', async () => {
    await assertFails(setDoc(doc(as('pac2'), 'citas/suelta'), cita));
  });
  it('el personal NO puede alterar el monto ni el paciente de una cita existente', async () => {
    await assertFails(updateDoc(doc(as('rec1'), 'citas/conf'), { monto: 1 }));
    await assertFails(updateDoc(doc(as('rec1'), 'citas/conf'), { pacienteId: 'pac2' }));
    await assertSucceeds(updateDoc(doc(as('rec1'), 'citas/conf'), { estado: 'no_asistio' }));
  });
});

describe('QA-02 Estados de la cita', () => {
  it('el paciente NO puede cancelar una cita ya realizada (borraría su historial)', () =>
    assertFails(
      updateDoc(doc(as('pac1'), 'citas/real'), {
        estado: 'cancelada',
        canceladaEn: serverTimestamp(),
        canceladaPor: 'paciente',
      }),
    ));
  it('el paciente NO puede liberar su horario sin cancelar la cita', () =>
    assertFails(deleteDoc(doc(as('pac1'), 'reservas/med1_2026-12-21_09:00'))));
  it('cancelación legítima: cita + reserva en lote', async () => {
    const db = as('pac1');
    const b = writeBatch(db);
    b.update(doc(db, 'citas/conf'), { estado: 'cancelada', canceladaEn: serverTimestamp(), canceladaPor: 'paciente' });
    b.delete(doc(db, 'reservas/med1_2026-12-21_09:00'));
    await assertSucceeds(b.commit());
  });
  it('el paciente no puede hacerse pasar por "personal" al cancelar', () =>
    assertFails(
      updateDoc(doc(as('pac1'), 'citas/conf'), {
        estado: 'cancelada',
        canceladaEn: serverTimestamp(),
        canceladaPor: 'personal',
      }),
    ));
});

describe('QA-03 Privacidad (mínimo privilegio)', () => {
  it('un médico NO puede leer datos personales de pacientes sin relación', () =>
    assertFails(getDoc(doc(as('med2'), 'users/pac1'))));
  it('un paciente NO puede leer datos de otro paciente', () => assertFails(getDoc(doc(as('pac2'), 'users/pac1'))));
});

describe('QA-04 Historias clínicas', () => {
  const h = (extra = {}) => ({ citaId: 'conf', pacienteId: 'pac1', medicoId: 'med1', diagnostico: 'ok', ...extra });
  it('el médico de la cita la crea (id = id de la cita)', () =>
    assertSucceeds(setDoc(doc(as('med1'), 'historiales/conf'), h())));
  it('NO se puede crear una historia para una cita de otro médico', () =>
    assertFails(setDoc(doc(as('med2'), 'historiales/conf'), h({ medicoId: 'med2' }))));
  it('NO se puede asociar a un paciente que no es el de la cita', () =>
    assertFails(setDoc(doc(as('med1'), 'historiales/conf'), h({ pacienteId: 'pac2' }))));
  it('NO se puede crear sobre una cita cancelada', () =>
    assertFails(setDoc(doc(as('med1'), 'historiales/cancel'), h({ citaId: 'cancel' }))));
  it('NO se duplican historias de la misma cita', async () => {
    await setDoc(doc(as('med1'), 'historiales/conf'), h());
    await assertFails(setDoc(doc(as('med1'), 'historiales/conf'), h({ diagnostico: 'otro' })));
  });
});

describe('QA-05 Penalizaciones', () => {
  const p = (extra = {}) => ({
    pacienteId: 'pac1',
    citaId: 'cancel',
    monto: 20000,
    motivo: 'Cancelación tardía',
    estado: 'pendiente',
    creadaPor: 'rec1',
    ...extra,
  });
  it('se crea sobre una cita cancelada por el paciente (id = id de la cita)', () =>
    assertSucceeds(setDoc(doc(as('rec1'), 'penalizaciones/cancel'), p())));
  it('NO se duplica por la misma cita', async () => {
    await setDoc(doc(as('rec1'), 'penalizaciones/cancel'), p());
    await assertFails(setDoc(doc(as('rec1'), 'penalizaciones/cancel'), p({ monto: 99000 })));
  });
  it('NO se penaliza una cancelación hecha por la clínica', () =>
    assertFails(setDoc(doc(as('rec1'), 'penalizaciones/cancelPersonal'), p({ citaId: 'cancelPersonal' }))));
  it('NO se penaliza una cita no cancelada', () =>
    assertFails(setDoc(doc(as('rec1'), 'penalizaciones/conf'), p({ citaId: 'conf' }))));
  it('NO se penaliza a otro paciente', () =>
    assertFails(setDoc(doc(as('rec1'), 'penalizaciones/cancel'), p({ pacienteId: 'pac2' }))));
  it('NO excede el valor de la cita', () =>
    assertFails(setDoc(doc(as('rec1'), 'penalizaciones/cancel'), p({ monto: 500000 }))));
  it('NO supera el tope de política (50 % de la tarifa)', async () => {
    await assertFails(setDoc(doc(as('rec1'), 'penalizaciones/cancel'), p({ monto: 60000 })));
    await assertSucceeds(setDoc(doc(as('rec1'), 'penalizaciones/cancel'), p({ monto: 50000 })));
  });
  it('NO se puede firmar a nombre de otra persona', () =>
    assertFails(setDoc(doc(as('rec1'), 'penalizaciones/cancel'), p({ creadaPor: 'admin1' }))));
});

describe('QA-06 Administración', () => {
  it('un admin NO puede quitarse el rol ni desactivarse (auto-bloqueo)', async () => {
    await assertFails(updateDoc(doc(as('admin1'), 'users/admin1'), { rol: 'paciente' }));
    await assertFails(updateDoc(doc(as('admin1'), 'users/admin1'), { activo: false }));
  });
  it('un admin sí puede gestionar a otros', () =>
    assertSucceeds(updateDoc(doc(as('admin1'), 'users/pac2'), { activo: false })));
});

describe('QA-07 Correo verificado (anti-abuso)', () => {
  const sinVerificar = (uid: string) => env.authenticatedContext(uid, { email_verified: false }).firestore();
  const reservarCon = (db: ReturnType<typeof sinVerificar>) => {
    const b = writeBatch(db);
    b.set(doc(db, 'citas/nueva'), {
      pacienteId: 'pac2',
      medicoId: 'med1',
      pacienteNombre: 'x',
      medicoNombre: 'y',
      especialidadId: 'e1',
      fecha: '2026-12-21',
      hora: '09:30',
      estado: 'pendiente',
      monto: 100000,
    });
    b.set(doc(db, 'reservas/med1_2026-12-21_09:30'), {
      medicoId: 'med1',
      pacienteId: 'pac2',
      fecha: '2026-12-21',
      citaId: 'nueva',
    });
    return b.commit();
  };
  it('un paciente SIN correo verificado no puede reservar', () => assertFails(reservarCon(sinVerificar('pac2'))));
  it('con correo verificado sí puede', () => assertSucceeds(reservarCon(as('pac2'))));
  it('un paciente sin verificar sí puede leer su propio perfil (para ver la pantalla de verificación)', () =>
    assertSucceeds(getDoc(doc(sinVerificar('pac2'), 'users/pac2'))));
});
