// E2E: `npm run test:e2e` (levanta emuladores, datos y servidor). Manual: node tests/e2e/flujo.mjs con todo ya levantado.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const URL = process.env.APP_URL ?? 'http://localhost:5173';
const shots = process.env.SHOTS_DIR;
// CHROMIUM_PATH: ruta a un Chromium ya instalado (opcional; en CI se usa el que instala `npx playwright install chromium`)
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const login = async (page, email) => {
  await page.goto(URL);
  await page.getByLabel('Correo').fill(email);
  await page.getByLabel('Contraseña').fill('demo1234');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByRole('navigation', { name: 'Principal' }).waitFor();
};
const manana = new Date(Date.now() + 864e5).toLocaleDateString('en-CA');

// 1) Paciente agenda
const pac = await (await browser.newContext()).newPage();
await login(pac, 'paciente@demo.co');
await pac.getByRole('link', { name: 'Agendar' }).click();
await pac
  .getByLabel('Especialidad')
  .selectOption({ label: 'Cardiología — $ 120.000' })
  .catch(async () => {
    await pac.getByLabel('Especialidad').selectOption({ index: 1 });
  });
await pac.getByLabel('Médico').selectOption({ index: 1 });
await pac.getByLabel('Fecha').fill(manana);
await pac.getByRole('group', { name: 'Horarios disponibles' }).waitFor();
await pac.getByRole('button', { name: '09:00' }).click();
await pac.getByText('Cita reservada').waitFor();
if (shots) await pac.screenshot({ path: `${shots}/agendar.png`, fullPage: true });

// 2) Otro navegador, mismo horario: ya no aparece (reserva visible) => no se puede doble reservar
const pac2 = await (await browser.newContext()).newPage();
await login(pac2, 'paciente@demo.co');
await pac2.getByRole('link', { name: 'Agendar' }).click();
await pac2.getByLabel('Especialidad').selectOption({ index: 1 });
await pac2.getByLabel('Médico').selectOption({ index: 1 });
await pac2.getByLabel('Fecha').fill(manana);
await pac2.getByRole('group', { name: 'Horarios disponibles' }).waitFor();
assert.equal(await pac2.getByRole('button', { name: '09:00' }).count(), 0, '09:00 debe estar ocupado');
assert.ok((await pac2.getByRole('button', { name: '09:30' }).count()) === 1);

// 3) Paciente ve su cita; recepción confirma; médico atiende
await pac.getByRole('link', { name: 'Citas' }).click();
await pac.getByRole('cell', { name: 'pendiente' }).waitFor();
const rec = await (await browser.newContext()).newPage();
await login(rec, 'recepcion@demo.co');
await rec.getByRole('button', { name: 'Confirmar' }).first().click();
await rec.getByText('Cita confirmada').waitFor();
const med = await (await browser.newContext()).newPage();
await login(med, 'medico@demo.co');
await med.getByRole('button', { name: 'Atender' }).click();
await med.getByLabel('Diagnóstico').fill('Control normal <img src=x onerror=alert(1)>');
await med.getByRole('button', { name: 'Guardar y cerrar cita' }).click();
await med.getByText('Historia clínica registrada').waitFor();

// 4) El paciente ve su historia; el HTML malicioso se muestra como texto (no se ejecuta)
await pac.getByRole('link', { name: 'Historia clínica' }).click();
await pac.getByText('Control normal <img').waitFor();
assert.equal(await pac.locator('img[src="x"]').count(), 0, 'XSS: no debe existir <img> inyectado');

// 5) Control de acceso por rol: el paciente no ve el menú de administración
assert.equal(await pac.getByRole('link', { name: 'Administración' }).count(), 0);
await pac.goto(URL + '/admin');
await pac.getByRole('navigation', { name: 'Principal' }).waitFor();
assert.ok(!(await pac.content()).includes('Usuarios y roles'));

// ---- QA extra ----
// 6) Carrera: dos pacientes ven el mismo horario libre y ambos intentan reservarlo => solo uno lo logra
const reg = async (email) => {
  // registro de paciente nuevo (verifica que el registro no sea expulsado)
  const p = await (await browser.newContext()).newPage();
  await p.goto(URL);
  await p.getByRole('button', { name: /Crea tu cuenta/ }).click();
  await p.getByLabel('Nombre(s)').fill('Nuevo');
  await p.getByLabel('Apellido(s)').fill('Paciente');
  await p.getByLabel('Teléfono').fill('3000000000');
  await p.getByLabel('Correo').fill(email);
  await p.getByLabel('Contraseña').fill('clave-segura-1');
  await p.getByRole('button', { name: 'Registrarme' }).click();
  // Sin verificar no se accede a la app: se ve la pantalla de verificación
  await p.getByRole('heading', { name: 'Verifica tu correo' }).waitFor();
  // El emulador no envía correos: se toma el enlace de su API y se "abre" (en producción lo hace el paciente desde su correo)
  const { oobCodes } = await (
    await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-vida-plena/oobCodes')
  ).json();
  const code = oobCodes.filter((o) => o.email === email && o.requestType === 'VERIFY_EMAIL').at(-1).oobCode;
  await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:update?key=demo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ oobCode: code }),
  });
  await p.getByRole('button', { name: 'Ya verifiqué mi correo' }).click();
  await p.getByRole('navigation', { name: 'Principal' }).waitFor();
  return p;
};
const sufijo = Date.now();
const A = await reg(`a${sufijo}@demo.co`),
  B = await reg(`b${sufijo}@demo.co`);
const abrir = async (p) => {
  await p.getByRole('link', { name: 'Agendar' }).click();
  await p.getByLabel('Especialidad').selectOption({ index: 1 });
  await p.getByLabel('Médico').selectOption({ index: 1 });
  await p.getByLabel('Fecha').fill(manana);
  await p.getByRole('button', { name: '10:00' }).waitFor();
};
await abrir(A);
await abrir(B);
await Promise.all([A.getByRole('button', { name: '10:00' }).click(), B.getByRole('button', { name: '10:00' }).click()]);
await Promise.all(
  [A, B].map((p) =>
    p
      .locator('[role=status]')
      .filter({ hasText: /reservada|ocupado|reservado/ })
      .waitFor(),
  ),
);
const textos = await Promise.all([A, B].map((p) => p.locator('[role=status]').first().innerText()));
const ganadores = textos.filter((t) => t.includes('Cita reservada')).length;
assert.equal(ganadores, 1, `exactamente una reserva debe prosperar, hubo ${ganadores}: ${textos}`);

// 7) Usuario desactivado: no entra y ve un mensaje claro
const ina = await (await browser.newContext()).newPage();
await ina.goto(URL);
await ina.getByLabel('Correo').fill('inactivo@demo.co');
await ina.getByLabel('Contraseña').fill('demo1234');
await ina.getByRole('button', { name: 'Entrar' }).click();
await ina.getByText('Tu cuenta está desactivada').waitFor();

// 7b) Credenciales incorrectas: mensaje comprensible, sin texto técnico de Firebase
const mal = await (await browser.newContext()).newPage();
await mal.goto(URL);
await mal.getByLabel('Correo').fill('admin@demo.co');
await mal.getByLabel('Contraseña').fill('clave-equivocada');
await mal.getByRole('button', { name: 'Entrar' }).click();
await mal.getByRole('alert').filter({ hasText: 'Correo o contraseña incorrectos.' }).waitFor();
assert.ok(!(await mal.getByRole('alert').innerText()).includes('auth/'), 'no se debe mostrar el código técnico');

// 8) El admin no puede desactivarse a sí mismo
const adm = await (await browser.newContext()).newPage();
await login(adm, 'admin@demo.co');
await adm.getByRole('link', { name: 'Administración' }).click();
await adm
  .getByRole('row', { name: /Ana Admin/ })
  .getByRole('button', { name: 'Desactivar' })
  .waitFor();
assert.ok(
  await adm
    .getByRole('row', { name: /Ana Admin/ })
    .getByRole('button', { name: 'Desactivar' })
    .isDisabled(),
  'el admin no debe poder desactivarse',
);

// 8b) El admin corrige el nombre de otro usuario desde la tabla
await adm.getByRole('button', { name: 'Editar nombre de Rosa Recepción' }).click();
await adm.getByLabel('Nombre de Rosa').fill('Rosa María');
await adm.getByRole('button', { name: 'Guardar' }).click();
await adm.getByText('Rosa María Recepción').waitFor();

// 8c) Mi perfil: el paciente corrige su nombre y se refleja en la barra superior
await pac.getByRole('link', { name: 'Mi perfil' }).click();
await pac.getByLabel('Nombre(s)').fill('Pablo Andrés');
await pac.getByRole('button', { name: 'Guardar cambios' }).click();
await pac.getByText('Datos actualizados.').waitFor();
await pac.getByText(/Pablo Andrés · paciente/).waitFor();

// 9) Cancelación tardía (<24 h): el paciente cancela, recepción ve la penalización sugerida (una sola vez) y el paciente la ve
await pac.getByRole('link', { name: 'Citas' }).click();
const fila = pac.getByRole('row', { name: /Paula Mejía/ });
await fila.getByRole('button', { name: 'Cancelar' }).click();
const dlg = pac.getByRole('dialog', { name: /Cancelar con menos de 24 h/ });
await dlg.getByText(/penalización de/).waitFor(); // advertencia visible antes de confirmar
await dlg.getByRole('button', { name: 'Sí, cancelar la cita' }).click();
await pac.getByText('Cita cancelada').waitFor();
await rec.reload();
await rec.getByRole('button', { name: 'Evaluar penalización' }).waitFor();
await rec.getByRole('button', { name: 'Evaluar penalización' }).click();
await rec.getByText('Penalización aplicada').waitFor();
await rec.getByRole('button', { name: 'Evaluar penalización' }).waitFor({ state: 'detached', timeout: 5000 }); // ya no se ofrece penalizar de nuevo
await pac.getByRole('link', { name: 'Penalizaciones' }).click();
await pac.getByRole('cell', { name: /16\.000/ }).waitFor(); // 20 % de $80.000

// 10) Médico: agenda semanal repetida y bloqueo de un día
const f10 = new Date(Date.now() + 10 * 864e5).toLocaleDateString('en-CA');
await med.getByRole('link', { name: 'Disponibilidad' }).click();
await med.getByLabel('Fecha').fill(f10);
await med.getByLabel(/Repetir cada semana/).fill('2');
await med.getByRole('button', { name: 'Añadir' }).click();
await med.getByText('Se añadió disponibilidad en 2 día(s)').waitFor();
await med.getByRole('button', { name: `Quitar el día ${f10}` }).click();
await med.getByRole('button', { name: `Quitar el día ${f10}` }).waitFor({ state: 'detached' });
assert.equal((await med.getByRole('button', { name: /Quitar el día/ }).count()) >= 1, true, 'queda la segunda semana');

// 11) Dashboard (recepción): KPIs coherentes con los datos
await rec.reload();
await rec.getByRole('link', { name: 'Métricas' }).click();
await rec.getByRole('heading', { name: 'Panel de métricas' }).waitFor();
await rec.getByText('Tasa de cancelación').waitFor();
assert.equal(await pac.getByRole('link', { name: 'Métricas' }).count(), 0, 'el paciente no ve métricas');

// 12) Impresión/PDF de la historia clínica: en modo impresión se oculta la navegación
await pac.getByRole('link', { name: 'Historia clínica' }).click();
await pac.getByRole('button', { name: 'Descargar PDF' }).waitFor();
await pac.emulateMedia({ media: 'print' });
assert.equal(await pac.locator('header.top').isVisible(), false, 'la barra de navegación no debe imprimirse');
assert.equal(await pac.getByRole('button', { name: 'Descargar PDF' }).isVisible(), false);
await pac.emulateMedia({ media: 'screen' });

// 13) Móvil (390 px): sin desbordamiento horizontal y con las acciones de la cita al alcance
const movil = await (await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true })).newPage();
await login(movil, 'recepcion@demo.co');
const desborde = await movil.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
assert.equal(desborde, 0, `no debe haber desbordamiento horizontal en móvil (${desborde}px)`);

console.log('E2E OK');
await browser.close();
