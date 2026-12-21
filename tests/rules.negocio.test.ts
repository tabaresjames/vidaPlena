// Reglas de negocio de la 2.ª ronda de mejoras: catálogo, máquina de estados, penalizaciones, adendas y privacidad.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';

let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'vida-plena-negocio',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(() => env.cleanup());
const u = (rol: string, x = {}) => ({ nombre: 'N', apellido: 'A', email: 'x@x.co', rol, activo: true, ...x });
const as = (uid: string) => env.authenticatedContext(uid, { email_verified: true }).firestore();
const base = (estado: string, extra = {}) => ({
  pacienteId: 'pac1',
  medicoId: 'med1',
  pacienteNombre: 'Pac Uno',
  medicoNombre: 'Med Uno',
  especialidadId: 'e1',
  fecha: '2026-12-21',
  hora: '09:00',
  estado,
  monto: 100000,
  ...extra,
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const usuarios: [string, string, object][] = [
      ['admin1', 'admin', {}],
      ['rec1', 'recepcion', {}],
      ['med1', 'medico', { especialidadId: 'e1' }],
      ['med2', 'medico', { especialidadId: 'e1' }],
      ['medPedia', 'medico', { especialidadId: 'e2' }],
      ['pac1', 'paciente', {}],
      ['pac2', 'paciente', {}],
      ['pacInactivo', 'paciente', { activo: false }],
    ];
    for (const [id, rol, x] of usuarios) await setDoc(doc(db, `users/${id}`), u(rol, x));
    await setDoc(doc(db, 'especialidades/e1'), { nombre: 'Cardio', tarifaBase: 100000, activa: true });
    await setDoc(doc(db, 'especialidades/e2'), { nombre: 'Pediatría', tarifaBase: 20000 });
    await setDoc(doc(db, 'especialidades/e3'), { nombre: 'Vieja', tarifaBase: 100000, activa: false });
    await setDoc(doc(db, 'users/medVieja'), u('medico', { especialidadId: 'e3' }));
    for (const m of ['med1', 'medPedia', 'medVieja'])
      await setDoc(doc(db, `disponibilidad/${m}_2026-12-21`), {
        medicoId: m,
        fecha: '2026-12-21',
        slots: ['09:00', '09:30', '10:00'],
      });
    await setDoc(doc(db, 'citas/pend'), base('pendiente'));
    await setDoc(doc(db, 'citas/conf'), base('confirmada', { hora: '09:30' }));
    await setDoc(doc(db, 'citas/canc'), base('cancelada', { hora: '10:00', canceladaPor: 'paciente' }));
    await setDoc(doc(db, 'citas/real'), base('realizada'));
    await setDoc(doc(db, 'citas/noasist'), base('no_asistio'));
    await setDoc(doc(db, 'reservas/med1_2026-12-21_09:00'), {
      medicoId: 'med1',
      pacienteId: 'pac1',
      fecha: '2026-12-21',
      citaId: 'pend',
    });
    await setDoc(doc(db, 'reservas/med1_2026-12-21_09:30'), {
      medicoId: 'med1',
      pacienteId: 'pac1',
      fecha: '2026-12-21',
      citaId: 'conf',
    });
    await setDoc(doc(db, 'historiales/real'), {
      citaId: 'real',
      pacienteId: 'pac1',
      medicoId: 'med1',
      diagnostico: 'ok',
    });
  });
});

describe('QA-08 Catálogo de especialidades y tarifas', () => {
  const e = (x = {}) => ({ nombre: 'Dermatología', tarifaBase: 90000, activa: true, ...x });
  it('el admin crea y edita una especialidad (corrige una tarifa mal escrita)', async () => {
    await assertSucceeds(setDoc(doc(as('admin1'), 'especialidades/nueva'), e()));
    await assertSucceeds(
      setDoc(doc(as('admin1'), 'especialidades/nueva'), e({ tarifaBase: 95000, tarifaAnterior: 90000 })),
    );
  });
  it('rechaza tarifas fuera de rango o con decimales', async () => {
    for (const t of [0, 999, 10_000_001, -5, 1500.5, '90000'])
      await assertFails(setDoc(doc(as('admin1'), 'especialidades/x'), e({ tarifaBase: t })));
  });
  it('rechaza campos desconocidos y estado "activa" no booleano', async () => {
    await assertFails(setDoc(doc(as('admin1'), 'especialidades/x'), e({ descuento: 1 })));
    await assertFails(setDoc(doc(as('admin1'), 'especialidades/x'), e({ activa: 'si' })));
  });
  it('no se borra una especialidad (se desactiva)', async () => {
    await assertFails(deleteDoc(doc(as('admin1'), 'especialidades/e1')));
    await assertSucceeds(setDoc(doc(as('admin1'), 'especialidades/e1'), e({ nombre: 'Cardio', activa: false })));
  });
  it('recepción, médicos y pacientes no editan tarifas', async () => {
    for (const uid of ['rec1', 'med1', 'pac1'])
      await assertFails(setDoc(doc(as(uid), 'especialidades/e1'), e({ nombre: 'Cardio' })));
  });
});

describe('QA-09 Agendar: especialidad vigente y médico coherente', () => {
  const reservar = (uid: string, over: Record<string, unknown>, hora = '10:00') => {
    const db = as(uid);
    const c = base('pendiente', { pacienteId: 'pac2', hora, ...over });
    const b = writeBatch(db);
    b.set(doc(db, 'citas/nueva'), c);
    b.set(doc(db, `reservas/${c.medicoId}_${c.fecha}_${hora}`), {
      medicoId: c.medicoId,
      pacienteId: c.pacienteId,
      fecha: c.fecha,
      citaId: 'nueva',
    });
    return b.commit();
  };
  it('flujo legítimo', () => assertSucceeds(reservar('pac2', {})));
  it('NO se agenda con una especialidad desactivada', () =>
    assertFails(reservar('pac2', { medicoId: 'medVieja', especialidadId: 'e3' })));
  it('NO se paga la tarifa de otra especialidad más barata con un médico que no es de ella', () =>
    assertFails(reservar('pac2', { especialidadId: 'e2', monto: 20000 })));
  it('un médico de Pediatría sí cobra la tarifa de Pediatría', () =>
    assertSucceeds(reservar('pac2', { medicoId: 'medPedia', especialidadId: 'e2', monto: 20000 })));
  it('NO se aceptan campos extra ni fechas con formato inválido', async () => {
    await assertFails(reservar('pac2', { descuento: 100 }));
    await assertFails(reservar('pac2', { fecha: '21/12/2026' }));
  });
});

describe('QA-10 Máquina de estados de la cita', () => {
  const canc = (por: string) => ({ estado: 'cancelada', canceladaEn: serverTimestamp(), canceladaPor: por });
  it('el personal NO reabre una cita cancelada (dejaría una cita sin horario reservado)', async () => {
    await assertFails(updateDoc(doc(as('rec1'), 'citas/canc'), { estado: 'confirmada' }));
    await assertFails(updateDoc(doc(as('rec1'), 'citas/canc'), { estado: 'pendiente' }));
  });
  it('estados finales: realizada y no_asistio no cambian', async () => {
    await assertFails(
      updateDoc(doc(as('rec1'), 'citas/real'), {
        estado: 'cancelada',
        canceladaEn: serverTimestamp(),
        canceladaPor: 'personal',
      }),
    );
    await assertFails(updateDoc(doc(as('rec1'), 'citas/noasist'), { estado: 'confirmada' }));
    await assertFails(updateDoc(doc(as('med1'), 'citas/noasist'), { estado: 'realizada' }));
  });
  it('flujo permitido: pendiente -> confirmada; confirmada -> no_asistio', async () => {
    await assertSucceeds(updateDoc(doc(as('rec1'), 'citas/pend'), { estado: 'confirmada' }));
    await assertSucceeds(updateDoc(doc(as('rec1'), 'citas/conf'), { estado: 'no_asistio' }));
  });
  it('NO se salta pasos: pendiente -> no_asistio / realizada', async () => {
    await assertFails(updateDoc(doc(as('rec1'), 'citas/pend'), { estado: 'no_asistio' }));
    await assertFails(updateDoc(doc(as('med1'), 'citas/pend'), { estado: 'realizada' }));
  });
  it('el personal no marca "realizada": solo el médico, con su historia clínica', async () => {
    await assertFails(updateDoc(doc(as('rec1'), 'citas/conf'), { estado: 'realizada' }));
    await assertFails(updateDoc(doc(as('med1'), 'citas/conf'), { estado: 'realizada' })); // sin historia
    const db = as('med1');
    const b = writeBatch(db);
    b.set(doc(db, 'historiales/conf'), { citaId: 'conf', pacienteId: 'pac1', medicoId: 'med1', diagnostico: 'ok' });
    b.update(doc(db, 'citas/conf'), { estado: 'realizada' });
    await assertSucceeds(b.commit());
  });
  it('el médico cancela por imprevisto (sin penalización) liberando el horario', async () => {
    await assertFails(updateDoc(doc(as('med1'), 'citas/conf'), canc('paciente'))); // no puede firmar como paciente
    const db = as('med1');
    const b = writeBatch(db);
    b.update(doc(db, 'citas/conf'), canc('medico'));
    b.delete(doc(db, 'reservas/med1_2026-12-21_09:30'));
    await assertSucceeds(b.commit());
  });
  it('un médico no cancela citas de otro médico', () =>
    assertFails(updateDoc(doc(as('med2'), 'citas/conf'), canc('medico'))));
  it('nadie libera un horario "a mano": ni el personal ni el médico sin cancelar la cita', async () => {
    await assertFails(deleteDoc(doc(as('rec1'), 'reservas/med1_2026-12-21_09:30')));
    await assertFails(deleteDoc(doc(as('med1'), 'reservas/med1_2026-12-21_09:30')));
    await assertFails(deleteDoc(doc(as('admin1'), 'reservas/med1_2026-12-21_09:30')));
  });
  it('el personal cancela y libera el horario en el mismo lote', async () => {
    const db = as('rec1');
    const b = writeBatch(db);
    b.update(doc(db, 'citas/pend'), canc('personal'));
    b.delete(doc(db, 'reservas/med1_2026-12-21_09:00'));
    await assertSucceeds(b.commit());
  });
});

describe('QA-11 Penalizaciones: causas, tope y resolución única', () => {
  const p = (citaId: string, x = {}) => ({
    pacienteId: 'pac1',
    pacienteNombre: 'Pac Uno',
    citaId,
    monto: 50000,
    motivo: 'Inasistencia',
    estado: 'pendiente',
    creadaPor: 'rec1',
    ...x,
  });
  it('se penaliza una inasistencia (no_asistio) hasta el 50 %', async () => {
    await assertSucceeds(setDoc(doc(as('rec1'), 'penalizaciones/noasist'), p('noasist')));
  });
  it('NO se penaliza una cita realizada ni una confirmada', async () => {
    await assertFails(setDoc(doc(as('rec1'), 'penalizaciones/real'), p('real')));
    await assertFails(setDoc(doc(as('rec1'), 'penalizaciones/conf'), p('conf')));
  });
  it('NO supera el 50 % ni acepta decimales', async () => {
    await assertFails(setDoc(doc(as('rec1'), 'penalizaciones/noasist'), p('noasist', { monto: 50001 })));
    await assertFails(setDoc(doc(as('rec1'), 'penalizaciones/noasist'), p('noasist', { monto: 100.5 })));
  });
  describe('resolución', () => {
    beforeEach(() =>
      env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'penalizaciones/noasist'), p('noasist'))),
    );
    const pagar = (uid: string, estado = 'pagada') =>
      updateDoc(doc(as(uid), 'penalizaciones/noasist'), { estado, resueltaPor: uid, resueltaEn: serverTimestamp() });
    it('recepción la marca pagada dejando quién y cuándo', () => assertSucceeds(pagar('rec1')));
    it('también puede anularse (no se borra)', () => assertSucceeds(pagar('admin1', 'anulada')));
    it('el paciente NO resuelve sus propias penalizaciones', () => assertFails(pagar('pac1')));
    it('es obligatorio dejar la firma (quién y cuándo)', async () => {
      await assertFails(updateDoc(doc(as('rec1'), 'penalizaciones/noasist'), { estado: 'pagada' }));
      await assertFails(
        updateDoc(doc(as('rec1'), 'penalizaciones/noasist'), {
          estado: 'pagada',
          resueltaPor: 'admin1',
          resueltaEn: serverTimestamp(),
        }),
      );
    });
    it('una vez resuelta es final: no se reabre ni se cambia de pagada a anulada', async () => {
      await pagar('rec1');
      await assertFails(pagar('rec1', 'anulada'));
      await assertFails(
        updateDoc(doc(as('rec1'), 'penalizaciones/noasist'), {
          estado: 'pendiente',
          resueltaPor: 'rec1',
          resueltaEn: serverTimestamp(),
        }),
      );
    });
    it('no se puede cambiar el monto al resolver', () =>
      assertFails(
        updateDoc(doc(as('rec1'), 'penalizaciones/noasist'), {
          estado: 'pagada',
          monto: 1,
          resueltaPor: 'rec1',
          resueltaEn: serverTimestamp(),
        }),
      ));
  });
});

describe('QA-12 Historia clínica: privacidad y adendas', () => {
  it('el administrador del sistema NO lee historias clínicas', async () => {
    await assertFails(getDoc(doc(as('admin1'), 'historiales/real')));
  });
  it('un paciente desactivado ya no lee sus datos', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), 'citas/deInactivo'), base('pendiente', { pacienteId: 'pacInactivo' })),
    );
    await assertFails(getDoc(doc(as('pacInactivo'), 'citas/deInactivo')));
  });
  const adenda = (uid = 'med1', x = {}) => ({
    medicoId: uid,
    texto: 'Corrección: la dosis es de 5 mg',
    creadoEn: serverTimestamp(),
    ...x,
  });
  it('el médico tratante añade una adenda; paciente y médico la leen', async () => {
    const ref = await addDoc(collection(as('med1'), 'historiales/real/adendas'), adenda());
    await assertSucceeds(getDoc(doc(as('pac1'), `historiales/real/adendas/${ref.id}`)));
    await assertSucceeds(getDocs(collection(as('med1'), 'historiales/real/adendas')));
  });
  it('otro médico, el paciente, recepción y admin NO pueden añadir adendas', async () => {
    for (const uid of ['med2', 'pac1', 'rec1', 'admin1'])
      await assertFails(addDoc(collection(as(uid), 'historiales/real/adendas'), adenda(uid)));
  });
  it('adendas inmutables y sin lectura ajena', async () => {
    const ref = await addDoc(collection(as('med1'), 'historiales/real/adendas'), adenda());
    await assertFails(updateDoc(doc(as('med1'), `historiales/real/adendas/${ref.id}`), { texto: 'otra cosa' }));
    await assertFails(deleteDoc(doc(as('med1'), `historiales/real/adendas/${ref.id}`)));
    await assertFails(getDoc(doc(as('pac2'), `historiales/real/adendas/${ref.id}`)));
    await assertFails(getDoc(doc(as('admin1'), `historiales/real/adendas/${ref.id}`)));
  });
  it('la adenda exige texto, hora del servidor y no admite campos extra', async () => {
    await assertFails(addDoc(collection(as('med1'), 'historiales/real/adendas'), adenda('med1', { texto: '' })));
    await assertFails(
      addDoc(collection(as('med1'), 'historiales/real/adendas'), adenda('med1', { creadoEn: new Date('2020-01-01') })),
    );
    await assertFails(addDoc(collection(as('med1'), 'historiales/real/adendas'), adenda('med1', { extra: 1 })));
  });
});

describe('QA-13 Usuarios: datos válidos', () => {
  it('el admin no puede asignar un rol inventado', async () => {
    await assertFails(updateDoc(doc(as('admin1'), 'users/pac2'), { rol: 'superadmin' }));
    await assertSucceeds(updateDoc(doc(as('admin1'), 'users/pac2'), { rol: 'medico' }));
  });
  it('el teléfono propio no puede ser un texto enorme', async () => {
    await assertFails(updateDoc(doc(as('pac1'), 'users/pac1'), { telefono: '3'.repeat(40) }));
    await assertSucceeds(updateDoc(doc(as('pac1'), 'users/pac1'), { telefono: '+57 300 123 4567' }));
  });
});
