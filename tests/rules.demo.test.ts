// QA-14: cuentas de demostración públicas.
// Contexto: la clave de las cuentas «Entrar como…» está a la vista de cualquiera (y la apiKey de Firebase es pública),
// así que cualquiera puede llamar a Firestore directamente con esa sesión, sin pasar por la interfaz.
// Por eso los límites de la demo NO pueden ser solo de pantalla: se marcan con `demo: true` en el perfil y las reglas los hacen cumplir.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'vida-plena-demo-qa',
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
    const usuarios: [string, string, object][] = [
      ['adminReal', 'admin', {}],
      ['adminReal2', 'admin', {}],
      ['adminDemo', 'admin', { demo: true }],
      ['recDemo', 'recepcion', { demo: true }],
      ['medDemo', 'medico', { demo: true, especialidadId: 'e1' }],
      ['pacDemo', 'paciente', { demo: true }],
      ['pacReal', 'paciente', {}],
    ];
    for (const [id, rol, x] of usuarios) await setDoc(doc(db, `users/${id}`), u(rol, x));
    await setDoc(doc(db, 'especialidades/e1'), { nombre: 'Cardio', tarifaBase: 100000, activa: true });
    await setDoc(doc(db, 'especialidades/vieja'), { nombre: 'Sin campo activa', tarifaBase: 50000 });
    await setDoc(doc(db, 'disponibilidad/medDemo_2026-12-21'), {
      medicoId: 'medDemo',
      fecha: '2026-12-21',
      slots: ['09:00', '09:30'],
    });
  });
});

describe('QA-14 Una cuenta demo con rol admin NO ejerce poder de administración (aunque llame a la API directamente)', () => {
  it('no puede subir de rol a otra cuenta (p. ej. hacerse una cómplice administradora)', async () => {
    await assertFails(updateDoc(doc(as('adminDemo'), 'users/pacReal'), { rol: 'admin' }));
  });
  it('no puede desactivar a un administrador real (dejaría al dueño sin acceso)', async () => {
    await assertFails(updateDoc(doc(as('adminDemo'), 'users/adminReal'), { activo: false }));
  });
  it('no puede desactivar ni renombrar a usuarios reales', async () => {
    await assertFails(updateDoc(doc(as('adminDemo'), 'users/pacReal'), { activo: false }));
    await assertFails(updateDoc(doc(as('adminDemo'), 'users/pacReal'), { nombre: 'Vandalizado' }));
  });
  it('no puede crear perfiles de usuario con el rol que quiera', async () => {
    await assertFails(setDoc(doc(as('adminDemo'), 'users/nuevoAdmin'), u('admin')));
  });
  it('no puede quitarse la marca de demo ni ponérsela a otra cuenta', async () => {
    await assertFails(updateDoc(doc(as('adminDemo'), 'users/adminDemo'), { demo: false }));
    await assertFails(updateDoc(doc(as('adminDemo'), 'users/pacReal'), { demo: true }));
  });
  it('no puede cambiar su propio nombre ni teléfono (la cuenta es pública: sería un grafiti visible para todos los visitantes)', async () => {
    await assertFails(updateDoc(doc(as('adminDemo'), 'users/adminDemo'), { nombre: 'Otro nombre' }));
    await assertFails(updateDoc(doc(as('adminDemo'), 'users/adminDemo'), { telefono: '3001234567' }));
  });

  it('sí puede crear y editar especialidades y tarifas (es lo que se quiere mostrar)', async () => {
    const db = as('adminDemo');
    await assertSucceeds(updateDoc(doc(db, 'especialidades/e1'), { tarifaBase: 90000 }));
    await assertSucceeds(setDoc(doc(db, 'especialidades/nueva'), { nombre: 'Nueva', tarifaBase: 70000, activa: true }));
  });
  it('no puede desactivar ni reactivar especialidades (rompería el agendamiento de todos)', async () => {
    const db = as('adminDemo');
    await assertFails(updateDoc(doc(db, 'especialidades/e1'), { activa: false }));
    await assertFails(
      setDoc(doc(db, 'especialidades/nuevaInactiva'), { nombre: 'Inactiva', tarifaBase: 70000, activa: false }),
    );
  });
  it('editar una especialidad antigua sin el campo `activa` sigue funcionando', async () => {
    await assertSucceeds(updateDoc(doc(as('adminDemo'), 'especialidades/vieja'), { tarifaBase: 60000 }));
  });
  it('no puede publicar ni borrar la agenda de un médico', async () => {
    const db = as('adminDemo');
    await assertFails(
      setDoc(doc(db, 'disponibilidad/medDemo_2026-12-22'), {
        medicoId: 'medDemo',
        fecha: '2026-12-22',
        slots: ['09:00'],
      }),
    );
    await assertFails(deleteDoc(doc(db, 'disponibilidad/medDemo_2026-12-21')));
  });
});

describe('QA-14 El administrador real conserva todo su poder y es el único que marca cuentas demo', () => {
  it('puede marcar y desmarcar una cuenta como demo', async () => {
    const db = as('adminReal');
    await assertSucceeds(updateDoc(doc(db, 'users/pacReal'), { demo: true }));
    await assertSucceeds(updateDoc(doc(db, 'users/pacReal'), { demo: false }));
  });
  it('la marca debe ser booleana', async () => {
    await assertFails(updateDoc(doc(as('adminReal'), 'users/pacReal'), { demo: 'si' }));
  });
  it('no puede marcarse a sí mismo como demo (perdería sus propios poderes y no podría revertirlo)', async () => {
    await assertFails(updateDoc(doc(as('adminReal'), 'users/adminReal'), { demo: true }));
  });
  it('sigue gestionando roles, estado, especialidades y agendas', async () => {
    const db = as('adminReal');
    await assertSucceeds(updateDoc(doc(db, 'users/pacReal'), { rol: 'recepcion' }));
    await assertSucceeds(updateDoc(doc(db, 'users/pacDemo'), { activo: false }));
    await assertSucceeds(updateDoc(doc(db, 'especialidades/e1'), { activa: false }));
    await assertSucceeds(
      setDoc(doc(db, 'disponibilidad/medDemo_2026-12-22'), {
        medicoId: 'medDemo',
        fecha: '2026-12-22',
        slots: ['09:00'],
      }),
    );
  });
  it('un demo puede ser desmarcado por OTRO administrador real (no queda atrapado)', async () => {
    await assertSucceeds(updateDoc(doc(as('adminReal2'), 'users/adminDemo'), { demo: false }));
  });
});

describe('QA-14 Nadie puede darse la marca de demo (ni quitársela) por su cuenta', () => {
  it('el auto-registro no admite el campo `demo` (con un caso de control: el mismo registro sin `demo` sí funciona)', async () => {
    const registro = (x: object) => ({
      nombre: 'N',
      apellido: 'A',
      email: 'n@x.co',
      rol: 'paciente',
      activo: true,
      consentimientoEn: serverTimestamp(),
      ...x,
    });
    const db = env.authenticatedContext('nuevo1', { email_verified: false }).firestore();
    await assertFails(setDoc(doc(db, 'users/nuevo1'), registro({ demo: true })));
    await assertSucceeds(setDoc(doc(db, 'users/nuevo1'), registro({})));
  });
  it('un usuario no puede cambiar su propio `demo` con la edición de contacto', async () => {
    await assertFails(updateDoc(doc(as('pacReal'), 'users/pacReal'), { demo: true }));
    await assertFails(updateDoc(doc(as('pacDemo'), 'users/pacDemo'), { demo: false }));
  });
});

describe('QA-14 Lo que la demo SÍ puede hacer sigue funcionando (sin regresiones)', () => {
  it('ninguna cuenta demo cambia su identidad, pero los usuarios reales (incluido el administrador) sí', async () => {
    for (const uid of ['pacDemo', 'medDemo', 'recDemo'])
      await assertFails(updateDoc(doc(as(uid), `users/${uid}`), { nombre: 'Grafiti' }));
    await assertSucceeds(updateDoc(doc(as('adminReal'), 'users/adminReal'), { nombre: 'Ana María' }));
    await assertSucceeds(updateDoc(doc(as('pacReal'), 'users/pacReal'), { nombre: 'Pablo Andrés' }));
  });
  it('el médico demo publica su propia agenda', async () => {
    await assertSucceeds(
      setDoc(doc(as('medDemo'), 'disponibilidad/medDemo_2026-12-23'), {
        medicoId: 'medDemo',
        fecha: '2026-12-23',
        slots: ['10:00'],
      }),
    );
  });
  it('el paciente demo lee su perfil y la recepción demo lee perfiles (ver riesgo residual R14 en QA_REPORT.md)', async () => {
    await assertSucceeds(getDoc(doc(as('pacDemo'), 'users/pacDemo')));
    await assertSucceeds(getDoc(doc(as('recDemo'), 'users/pacReal')));
  });
});
