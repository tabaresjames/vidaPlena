// E2E: node tests/e2e/flujo.mjs  (requiere emuladores + seed + `npm run dev`)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // en un proyecto propio: devDependency playwright
import assert from 'node:assert/strict';
const URL = process.env.APP_URL ?? 'http://localhost:5173';
const shots = process.env.SHOTS_DIR;
const browser = await chromium.launch();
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
await pac.getByLabel('Especialidad').selectOption({ label: 'Cardiología — $ 120.000' }).catch(async () => {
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
assert.ok(await pac2.getByRole('button', { name: '09:30' }).count() === 1);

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
console.log('E2E OK');
await browser.close();
