// E2E: `npm run test:e2e` (levanta emuladores, datos y servidor). Manual: node tests/e2e/flujo.mjs con todo ya levantado.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const URL = process.env.APP_URL ?? 'http://localhost:5173';
const shots = process.env.SHOTS_DIR;
// CHROMIUM_PATH: ruta a un Chromium ya instalado (opcional; en CI se usa el que instala `npx playwright install chromium`)
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const nuevaPagina = async (opts) => (await browser.newContext(opts)).newPage();
const login = async (page, email, clave = 'demo1234') => {
  await page.goto(URL);
  await page.getByLabel('Correo').fill(email);
  await page.getByLabel('Contraseña').fill(clave);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.getByRole('navigation', { name: 'Principal' }).waitFor();
};
const manana = new Date(Date.now() + 864e5).toLocaleDateString('en-CA');
/** Escribe una cifra tecla a tecla (así se ejercita el formato de miles mientras se escribe). */
const escribirMonto = async (campo, digitos) => {
  await campo.fill('');
  await campo.pressSequentially(digitos);
};
// El formato de moneda de la app usa un espacio duro entre «$» y la cifra: las pruebas usan el mismo formateador.
const COP = (n) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);
const R = (texto) => new RegExp(texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const dialogo = (p, nombre) => p.getByRole('dialog', { name: nombre });
const abrirAgenda = async (p, { esp = 1, fecha = manana } = {}) => {
  await p.getByRole('link', { name: 'Agendar', exact: true }).click();
  await p.getByLabel('Especialidad').selectOption({ index: esp });
  await p.getByLabel('Médico').selectOption({ index: 1 });
  await p.getByLabel('Fecha').fill(fecha);
  await p.getByRole('group', { name: 'Horarios disponibles' }).waitFor();
};

// 1) Paciente agenda: elige horario, revisa el resumen y confirma
const pac = await nuevaPagina();
await login(pac, 'paciente@demo.co');
await pac.getByRole('link', { name: 'Agendar', exact: true }).click();
await pac.getByLabel('Especialidad').selectOption({ label: `Cardiología — ${COP(120000)}` });
await pac.getByLabel('Médico').selectOption({ index: 1 });
await pac.getByRole('group', { name: 'Días con horarios' }).waitFor(); // sugiere los próximos días con cupo
await pac.getByLabel('Fecha').fill(manana);
await pac.getByRole('group', { name: 'Horarios disponibles' }).waitFor();
if (shots) await pac.screenshot({ path: `${shots}/agendar.png`, fullPage: true });
await pac.getByRole('button', { name: '9:00 a. m.' }).click();
const resumen = dialogo(pac, 'Confirma tu cita');
await resumen.getByText('Cardiología').waitFor();
await resumen.getByText('$ 120.000').waitFor();
await resumen.getByText(/cargo del 20 %/).waitFor(); // la política de cancelación se dice antes de reservar
await resumen.getByRole('button', { name: 'Confirmar cita' }).click();
await pac.getByText('Cita reservada').waitFor();
await pac.getByRole('button', { name: 'Ver mis citas' }).waitFor();

// 2) Otro navegador, mismo horario: ya no aparece (reserva visible) => no se puede doble reservar
const pac2 = await nuevaPagina();
await login(pac2, 'paciente@demo.co');
await abrirAgenda(pac2);
assert.equal(await pac2.getByRole('button', { name: '9:00 a. m.' }).count(), 0, '9:00 debe estar ocupado');
assert.equal(await pac2.getByRole('button', { name: '9:30 a. m.' }).count(), 1);

// 2b) La tarifa cambia mientras el paciente tiene abierto el resumen: no se cobra el precio viejo en silencio
const adm = await nuevaPagina();
await login(adm, 'admin@demo.co');
await adm.getByRole('link', { name: 'Administración' }).click();
await adm.getByRole('button', { name: /Especialidades y tarifas/ }).click();
await pac2.getByRole('button', { name: '9:30 a. m.' }).click();
await dialogo(pac2, 'Confirma tu cita').getByText('$ 120.000').waitFor();
await adm.getByRole('button', { name: 'Editar Cardiología' }).click();
await escribirMonto(adm.getByLabel('Tarifa base de Cardiología'), '130000');
await adm.getByRole('button', { name: 'Guardar' }).click();
const cambio = dialogo(adm, /Cambiar la tarifa de Cardiología/);
await cambio.getByText(/conservan su precio/).waitFor(); // se explica el efecto sobre citas existentes
await cambio.getByRole('button', { name: 'Sí, cambiar la tarifa' }).click();
await adm.getByText(R(`antes ${COP(120000)}`)).waitFor();
await dialogo(pac2, 'Confirma tu cita').getByRole('button', { name: 'Confirmar cita' }).click();
await pac2
  .getByRole('alert')
  .filter({ hasText: R(`cambió de ${COP(120000)} a ${COP(130000)}`) })
  .waitFor();
// se corrige otra vez la tarifa (el admin se equivocó): vuelve a 120.000
await adm.getByRole('button', { name: 'Editar Cardiología' }).click();
await escribirMonto(adm.getByLabel('Tarifa base de Cardiología'), '120000');
await adm.getByRole('button', { name: 'Guardar' }).click();
await dialogo(adm, /Cambiar la tarifa de Cardiología/)
  .getByRole('button', { name: 'Sí, cambiar la tarifa' })
  .click();
await adm
  .getByRole('row', { name: /Cardiología/ })
  .getByText(R(`antes ${COP(130000)}`))
  .waitFor();

// 2c) Especialidades: formato de miles al escribir, aviso de tarifa rara, duplicados, edición y desactivación
const tarifa = adm.getByLabel('Tarifa base (COP)');
await adm.getByLabel('Nombre de la especialidad').fill('dermatología');
await tarifa.pressSequentially('1200000');
assert.equal(await tarifa.inputValue(), '1.200.000', 'los puntos de miles se ponen mientras se escribe');
await adm.getByRole('button', { name: 'Añadir especialidad' }).click();
const rara = dialogo(adm, 'Revisa la tarifa');
await rara.getByText(/muy alta/).waitFor();
await rara.getByRole('button', { name: 'Volver' }).click();
await escribirMonto(tarifa, '90000');
assert.equal(await tarifa.inputValue(), '90.000');
await adm.getByRole('button', { name: 'Añadir especialidad' }).click();
await adm.getByText(R(`Especialidad «Dermatología» creada con tarifa ${COP(90000)}`)).waitFor(); // nombre capitalizado
await adm.getByLabel('Nombre de la especialidad').fill('DERMATOLOGIA');
await escribirMonto(tarifa, '80000');
await adm.getByRole('button', { name: 'Añadir especialidad' }).click();
await adm
  .getByRole('alert')
  .getByText(/Ya existe la especialidad «Dermatología»/)
  .waitFor();
await adm.getByLabel('Nombre de la especialidad').fill('');
await escribirMonto(tarifa, '');
// editar: corregir una tarifa mal escrita
await adm.getByRole('button', { name: 'Editar Dermatología' }).click();
await escribirMonto(adm.getByLabel('Tarifa base de Dermatología'), '95000');
await adm.getByRole('button', { name: 'Guardar' }).click();
await dialogo(adm, /Cambiar la tarifa de Dermatología/)
  .getByRole('button', { name: 'Sí, cambiar la tarifa' })
  .click();
await adm
  .getByRole('row', { name: /Dermatología/ })
  .getByText(R(COP(95000)))
  .waitFor();
// desactivar en vez de borrar
await adm.getByRole('button', { name: 'Desactivar Dermatología' }).click();
await dialogo(adm, 'Desactivar Dermatología').getByRole('button', { name: 'Sí, desactivar' }).click();
await adm
  .getByRole('row', { name: /Dermatología/ })
  .getByText('Inactiva')
  .waitFor();

// 3) Paciente ve su cita; recepción confirma; médico atiende la de hoy (la de mañana aún no se puede atender)
await pac.getByRole('button', { name: 'Ver mis citas' }).click();
await pac.getByRole('cell', { name: /Pendiente/ }).waitFor();
const rec = await nuevaPagina();
await login(rec, 'recepcion@demo.co');
await rec.getByRole('button', { name: 'Confirmar' }).first().click();
await rec.getByText('Cita confirmada').waitFor();
const med = await nuevaPagina();
await login(med, 'medico@demo.co');
await med.getByRole('button', { name: 'Atender' }).first().waitFor();
assert.equal(await med.getByRole('button', { name: 'Atender' }).count(), 2);
assert.equal(
  await med.locator('button:not([disabled])', { hasText: 'Atender' }).count(),
  1,
  'solo se puede atender la cita de hoy, no la de mañana',
);
await med.locator('button:not([disabled])', { hasText: 'Atender' }).click();
await med.getByLabel('Diagnóstico').fill('Control normal <img src=x onerror=alert(1)>');
await med.getByRole('button', { name: 'Guardar y cerrar cita' }).click();
await dialogo(med, 'Guardar la historia clínica')
  .getByText(/no podrá editarse/)
  .waitFor();
await dialogo(med, 'Guardar la historia clínica')
  .getByRole('button', { name: /Sí, guardar/ })
  .click();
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
  const p = await nuevaPagina();
  await p.goto(URL);
  await p.getByRole('button', { name: /Crea tu cuenta/ }).click();
  await p.getByLabel('Nombre(s)').fill('Nuevo');
  await p.getByLabel('Apellido(s)').fill('Paciente');
  await p.getByLabel('Teléfono').fill('3000000000');
  await p.getByLabel('Correo').fill(email);
  await p.getByLabel('Contraseña').fill('clave-segura-1');
  // sin aceptar el tratamiento de datos no se crea la cuenta
  await p.getByRole('button', { name: 'Registrarme' }).click();
  await p
    .getByRole('alert')
    .getByText(/aceptar el tratamiento de datos/)
    .waitFor();
  await p.getByLabel(/Autorizo el tratamiento/).check();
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
  await abrirAgenda(p);
  await p.getByRole('button', { name: '10:00 a. m.' }).waitFor();
  await p.getByRole('button', { name: '10:00 a. m.' }).click();
};
await abrir(A);
await abrir(B);
await Promise.all(
  [A, B].map((p) => dialogo(p, 'Confirma tu cita').getByRole('button', { name: 'Confirmar cita' }).click()),
);
await Promise.all(
  [A, B].map((p) =>
    p
      .locator('[role=status], [role=alert]')
      .filter({ hasText: /reservada|ocupado|reservado/ })
      .waitFor(),
  ),
);
const textos = await Promise.all(
  [A, B].map((p) =>
    p
      .locator('[role=status], [role=alert]')
      .filter({ hasText: /reservada|ocupado|reservado/ })
      .first()
      .innerText(),
  ),
);
const ganadores = textos.filter((t) => t.includes('Cita reservada')).length;
assert.equal(ganadores, 1, `exactamente una reserva debe prosperar, hubo ${ganadores}: ${textos}`);
const ganador = textos[0].includes('Cita reservada') ? A : B;
assert.ok(
  textos.some((t) => t.includes('acaba de ser reservado')),
  'el perdedor recibe un mensaje claro',
);

// 6b) El médico cancela por imprevisto: libera el horario, no penaliza y el paciente ve quién canceló
await med.reload();
await med
  .getByRole('row', { name: /Nuevo Paciente/ })
  .getByRole('button', { name: 'Cancelar' })
  .click();
await dialogo(med, 'Cancelar la cita')
  .getByText(/no genera penalización/)
  .waitFor();
await dialogo(med, 'Cancelar la cita').getByRole('button', { name: 'Sí, cancelar la cita' }).click();
await med.getByText('Cita cancelada').waitFor();
await ganador.reload();
await ganador.getByRole('link', { name: 'Citas' }).click();
await ganador.getByRole('button', { name: 'Canceladas' }).click();
await ganador.getByText('Cancelada por el médico').waitFor();

// 7) Usuario desactivado: no entra y ve un mensaje claro
const ina = await nuevaPagina();
await ina.goto(URL);
await ina.getByLabel('Correo').fill('inactivo@demo.co');
await ina.getByLabel('Contraseña').fill('demo1234');
await ina.getByRole('button', { name: 'Entrar', exact: true }).click();
await ina.getByText('Tu cuenta está desactivada').waitFor();

// 7b) Credenciales incorrectas: mensaje comprensible, sin texto técnico de Firebase
const mal = await nuevaPagina();
await mal.goto(URL);
await mal.getByLabel('Correo').fill('admin@demo.co');
await mal.getByLabel('Contraseña').fill('clave-equivocada');
await mal.getByRole('button', { name: 'Entrar', exact: true }).click();
await mal.getByRole('alert').filter({ hasText: 'Correo o contraseña incorrectos.' }).waitFor();
assert.ok(!(await mal.getByRole('alert').innerText()).includes('auth/'), 'no se debe mostrar el código técnico');

// 7c) Recuperar contraseña: la respuesta es la misma exista o no el correo (no revela qué correos están registrados)
for (const correo of ['paciente@demo.co', 'no-existe@demo.co']) {
  await mal.goto(URL);
  await mal.getByRole('button', { name: '¿Olvidaste tu contraseña?' }).click();
  await mal.getByLabel('Correo').fill(correo);
  await mal.getByRole('button', { name: 'Enviar enlace' }).click();
  await mal.getByRole('status').filter({ hasText: 'Si el correo está registrado' }).waitFor();
}

// 7d) La política de privacidad es pública (se enlaza desde el registro)
await mal.goto(URL + '/privacidad');
await mal.getByRole('heading', { name: /Política de privacidad/ }).waitFor();
await mal.getByText(/la administración del sistema no/).waitFor();
await mal.getByText(/Esta es una demo pública/).waitFor(); // aviso de demo pública (hay cuentas de demostración configuradas)

// 8) El admin no puede desactivarse a sí mismo
await adm.getByRole('button', { name: /Usuarios y roles/ }).click();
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

// 8c) Usuarios: búsqueda, filtros y confirmación (con consecuencias) antes de cambiar un rol
await adm.getByLabel('Buscar', { exact: true }).fill('cardenas'); // sin tildes ni mayúsculas
await adm.getByText(/Mostrando 1 de \d+ usuarios/).waitFor();
await adm.getByLabel('Buscar', { exact: true }).fill('');
await adm.getByRole('button', { name: /^Médico/ }).click();
await adm.getByText(/Mostrando 2 de/).waitFor();
await adm
  .getByRole('button', { name: /^Todos/ })
  .first()
  .click();
await adm.getByLabel('Rol de Rosa').selectOption('admin');
const rolDlg = dialogo(adm, /Cambiar el rol de Rosa/);
await rolDlg.getByText(/control total/).waitFor();
await rolDlg.getByRole('button', { name: 'Volver' }).click();
assert.equal(await adm.getByLabel('Rol de Rosa').inputValue(), 'recepcion', 'si cancela, el rol no cambia');

// 8c2) El admin real marca y desmarca una cuenta como «demo» (las reglas le quitan poder de administración a las marcadas)
const marcaRosa = adm.getByRole('checkbox', { name: /Cuenta de demostración de Rosa/ });
assert.equal(await marcaRosa.isChecked(), false, 'Rosa no es una cuenta demo');
assert.ok(
  await adm.getByRole('checkbox', { name: /Cuenta de demostración de Admin Demostración/ }).isChecked(),
  'la cuenta admin de los botones viene marcada',
);
assert.ok(
  await adm.getByRole('checkbox', { name: /Cuenta de demostración de Ana Admin/ }).isDisabled(),
  'nadie se marca a sí mismo',
);
await marcaRosa.click();
await dialogo(adm, /Marcar a Rosa .* como cuenta de demostración/)
  .getByText(/no podrá/)
  .waitFor();
await dialogo(adm, /Marcar a Rosa/)
  .getByRole('button', { name: 'Volver' })
  .click();
assert.equal(await marcaRosa.isChecked(), false, 'si cancela, la marca no cambia');
await marcaRosa.click();
await dialogo(adm, /Marcar a Rosa/)
  .getByRole('button', { name: /Sí, marcar como demo/ })
  .click();
await adm.getByRole('checkbox', { name: /Cuenta de demostración de Rosa/, checked: true }).waitFor();
await marcaRosa.click();
await dialogo(adm, /Quitar la marca/)
  .getByRole('button', { name: /Sí, quitar la marca/ })
  .click();
await adm.getByRole('checkbox', { name: /Cuenta de demostración de Rosa/, checked: false }).waitFor();

// 8d) Mi perfil: el paciente corrige su nombre y se refleja en la barra superior
await pac.getByRole('link', { name: 'Mi perfil' }).click();
await pac.getByLabel('Nombre(s)').fill('Pablo Andrés');
await pac.getByLabel('Teléfono').fill('abc');
await pac.getByRole('button', { name: 'Guardar cambios' }).click();
await pac
  .getByRole('alert')
  .getByText(/teléfono solo puede/)
  .waitFor();
await pac.getByLabel('Teléfono').fill('300 123 4567');
await pac.getByRole('button', { name: 'Guardar cambios' }).click();
await pac.getByText('Datos actualizados.').waitFor();
await pac.getByText(/Pablo Andrés · paciente/).waitFor();

// 9) Cancelación tardía (<24 h): el paciente cancela, recepción ve la penalización sugerida (una sola vez) y el paciente la ve
await pac.getByRole('link', { name: 'Citas' }).click();
const fila = pac.getByRole('row', { name: /Paula Mejía/ }).filter({ hasText: 'Confirmada' });
await fila.getByRole('button', { name: 'Cancelar' }).click();
const dlg = dialogo(pac, /Cancelar con menos de 24 h/);
await dlg.getByText(/penalización de/).waitFor(); // advertencia visible antes de confirmar
await dlg.getByRole('button', { name: 'Sí, cancelar la cita' }).click();
await pac.getByText('Cita cancelada').waitFor();
await rec.getByRole('link', { name: 'Citas' }).click();
await rec.reload();
await rec.getByRole('button', { name: 'Canceladas' }).click();
await rec.getByRole('button', { name: 'Evaluar penalización' }).waitFor();
await rec.getByRole('button', { name: 'Evaluar penalización' }).click();
await dialogo(rec, 'Aplicar penalización')
  .getByText(R(COP(16000)))
  .waitFor(); // 20 % de $80.000
await dialogo(rec, 'Aplicar penalización').getByRole('button', { name: 'Sí, aplicar penalización' }).click();
await rec.getByText('Penalización aplicada').waitFor();
await rec.getByRole('button', { name: 'Evaluar penalización' }).waitFor({ state: 'detached', timeout: 5000 }); // ya no se ofrece penalizar de nuevo
await pac.getByRole('link', { name: 'Penalizaciones' }).click();
await pac
  .getByRole('cell', { name: /16\.000/ })
  .first()
  .waitFor();
await pac
  .getByText(/pendientes/)
  .first()
  .waitFor();

// 9b) Inasistencia: la cita de hoy ya pasó y el paciente no llegó; recepción la marca y evalúa el 50 %
await rec.getByRole('link', { name: 'Citas' }).click();
await rec.getByRole('button', { name: 'Próximas' }).click();
await rec
  .getByRole('row', { name: /Por cerrar/ })
  .getByRole('button', { name: 'No asistió' })
  .click();
await dialogo(rec, 'Marcar inasistencia')
  .getByText(/Es definitivo/)
  .waitFor();
await dialogo(rec, 'Marcar inasistencia').getByRole('button', { name: 'Sí, no asistió' }).click();
await rec.getByText('Marcada como no asistió').waitFor();
await rec.getByRole('button', { name: 'Pasadas' }).click();
await rec.getByRole('button', { name: 'Evaluar penalización' }).click();
await dialogo(rec, 'Aplicar penalización')
  .getByText(R(COP(40000)))
  .waitFor(); // 50 % de $80.000
await dialogo(rec, 'Aplicar penalización').getByRole('button', { name: 'Sí, aplicar penalización' }).click();
await rec.getByText('Penalización aplicada').waitFor();

// 9c) Penalizaciones (recepción): total pendiente, firma de quién resuelve y estado final
await rec.getByRole('link', { name: 'Penalizaciones' }).click();
await rec.getByText(R(`Pendiente de cobro: ${COP(56000)} en 2 penalización`)).waitFor();
await rec
  .getByRole('row', { name: /Inasistencia/ })
  .getByRole('button', { name: 'Marcar pagada' })
  .click();
await dialogo(rec, 'Registrar pago').getByRole('button', { name: 'Sí, registrar pago' }).click();
await rec.getByText('Pago registrado.').waitFor();
await rec.getByText(R(`Pendiente de cobro: ${COP(16000)} en 1 penalización`)).waitFor();

// 10) Médico: agenda semanal repetida, bloqueo de un día con citas y quitar solo una franja
const f10 = new Date(Date.now() + 10 * 864e5).toLocaleDateString('en-CA');
await med.getByRole('link', { name: 'Disponibilidad' }).click();
await med.getByRole('button', { name: `Quitar día ${manana}` }).click(); // tiene una cita reservada
await med
  .getByRole('alert')
  .getByText(/1 cita\(s\) reservada\(s\)/)
  .waitFor();
await med.getByLabel('Fecha').fill(f10);
await med.getByLabel(/Repetir cada semana/).fill('2');
await med.getByRole('button', { name: 'Añadir' }).click();
await med.getByText('Se añadió disponibilidad en 2 día(s)').waitFor();
await med.getByRole('button', { name: `Quitar día ${f10}` }).click();
await dialogo(med, 'Quitar el día').getByRole('button', { name: 'Sí, quitar' }).click();
await med.getByRole('button', { name: `Quitar día ${f10}` }).waitFor({ state: 'detached' });
assert.equal((await med.getByRole('button', { name: /Quitar día/ }).count()) >= 2, true, 'queda la segunda semana');
// dos franjas el mismo día; se quita solo una
const f12 = new Date(Date.now() + 12 * 864e5).toLocaleDateString('en-CA');
await med.getByLabel('Fecha').fill(f12);
await med.getByLabel(/Repetir cada semana/).fill('1');
await med.getByLabel('Inicio').fill('08:00');
await med.getByLabel('Fin').fill('10:00');
await med.getByRole('button', { name: 'Añadir' }).click();
await med.getByText('Se añadió disponibilidad en 1 día(s)').waitFor();
await med.getByLabel('Inicio').fill('14:00');
await med.getByLabel('Fin').fill('16:00');
await med.getByRole('button', { name: 'Añadir' }).click();
await med.getByText('Se añadió disponibilidad en 1 día(s)').waitFor();
await med.getByRole('button', { name: /Quitar la franja 8:00 a\. m\. – 10:00 a\. m\./ }).click();
await dialogo(med, 'Quitar la franja').getByRole('button', { name: 'Sí, quitar' }).click();
await med.getByText('Franja quitada.').waitFor();
await med.getByText('2:00 p. m. – 4:00 p. m.').first().waitFor();
// una franja que ya terminó hoy no se puede publicar (00:00–00:30 solo "ya terminó" pasada la 00:30: entre 00:00 y 00:35 no hay franja vencida que probar)
const ahoraMin = new Date().getHours() * 60 + new Date().getMinutes();
if (ahoraMin > 35) {
  await med.getByLabel('Fecha').fill(new Date().toLocaleDateString('en-CA'));
  await med.getByLabel('Inicio').fill('00:00');
  await med.getByLabel('Fin').fill('00:30');
  await med.getByRole('button', { name: 'Añadir' }).click();
  await med
    .getByRole('alert')
    .getByText(/ya terminó hoy/)
    .waitFor();
}

// 10b) Adenda: la historia es inmutable; el médico agrega una aclaración y el paciente la ve
await med.getByRole('link', { name: 'Historia clínica' }).click();
await med.getByRole('button', { name: 'Añadir adenda' }).click();
await med.getByLabel(/Adenda/).fill('Aclaración: control en 6 meses.');
await med.getByRole('button', { name: 'Guardar adenda' }).click();
await med.getByText('Adenda registrada.').waitFor();
await pac.getByRole('link', { name: 'Historia clínica' }).click();
await pac.getByText('Aclaración: control en 6 meses.').waitFor();
assert.equal(await pac.getByRole('button', { name: 'Añadir adenda' }).count(), 0, 'el paciente no añade adendas');

// 11) Dashboard (recepción): KPIs coherentes con los datos
await rec.reload();
await rec.getByRole('link', { name: 'Métricas' }).click();
await rec.getByRole('heading', { name: 'Panel de métricas' }).waitFor();
await rec.getByText('Tasa de cancelación').waitFor();
assert.equal(await pac.getByRole('link', { name: 'Métricas' }).count(), 0, 'el paciente no ve métricas');

// 11b) Recepción agenda por un paciente: búsqueda, días sugeridos y confirmación
await rec.getByRole('link', { name: 'Agendar', exact: true }).click();
await rec.getByLabel('Buscar paciente').fill('perez'); // sin tilde
await rec.getByRole('combobox', { name: /Paciente/ }).selectOption({ index: 1 });
await rec.getByLabel('Especialidad').selectOption({ label: `Pediatría — ${COP(80000)}` });
await rec.getByLabel('Médico').selectOption({ index: 1 });
await rec.getByRole('group', { name: 'Días con horarios' }).getByRole('button').first().click();
await rec.getByRole('group', { name: 'Horarios disponibles' }).getByRole('button').first().click();
await dialogo(rec, 'Confirma tu cita').getByText(/Pablo/).waitFor(); // el resumen nombra al paciente
await dialogo(rec, 'Confirma tu cita').getByRole('button', { name: 'Confirmar cita' }).click();
await rec.getByText('Cita reservada').waitFor();
await rec.getByRole('button', { name: 'Ver las citas' }).waitFor();

// 12) Impresión/PDF de la historia clínica: en modo impresión se oculta la navegación
await pac.getByRole('button', { name: 'Descargar PDF' }).waitFor();
await pac.emulateMedia({ media: 'print' });
assert.equal(await pac.locator('header.top').isVisible(), false, 'la barra de navegación no debe imprimirse');
assert.equal(await pac.getByRole('button', { name: 'Descargar PDF' }).isVisible(), false);
await pac.emulateMedia({ media: 'screen' });

// 13) Contraseña: el paciente nuevo la cambia desde «Mi perfil» (pide la actual) y entra con la nueva
await A.getByRole('link', { name: 'Mi perfil' }).click();
await A.getByLabel('Contraseña actual').fill('incorrecta-123');
await A.getByLabel('Contraseña nueva', { exact: true }).fill('clave-nueva-123');
await A.getByLabel('Repite la contraseña nueva').fill('clave-nueva-123');
await A.getByRole('button', { name: 'Cambiar contraseña' }).click();
await A.getByRole('alert').getByText('La contraseña actual no es correcta.').waitFor();
await A.getByLabel('Contraseña actual').fill('clave-segura-1');
await A.getByRole('button', { name: 'Cambiar contraseña' }).click();
await A.getByText('Contraseña actualizada.').waitFor();
await A.getByRole('button', { name: 'Salir' }).click();
await A.getByLabel('Correo').fill(`a${sufijo}@demo.co`);
await A.getByLabel('Contraseña').fill('clave-nueva-123');
await A.getByRole('button', { name: 'Entrar', exact: true }).click();
await A.getByRole('navigation', { name: 'Principal' }).waitFor();

// 14) Sesión por inactividad: tras 30 min sin actividad se cierra sola (se adelanta el reloj, como si se cerrara la tapa)
const ocioso = await nuevaPagina();
await ocioso.clock.install();
await login(ocioso, 'paciente@demo.co');
await ocioso.clock.fastForward('31:00');
await ocioso
  .getByRole('alert')
  .getByText(/sin actividad/)
  .waitFor();

// 15) Móvil (390 px): sin desbordamiento horizontal y con las acciones de la cita al alcance
const movil = await nuevaPagina({ viewport: { width: 390, height: 780 }, isMobile: true });
await login(movil, 'recepcion@demo.co');
const desborde = await movil.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
assert.equal(desborde, 0, `no debe haber desbordamiento horizontal en móvil (${desborde}px)`);
for (const ruta of ['Agendar', 'Penalizaciones', 'Mi perfil']) {
  await movil.getByRole('link', { name: ruta }).click();
  const d = await movil.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.equal(d, 0, `${ruta}: sin desbordamiento horizontal en móvil (${d}px)`);
}

// 16) Acceso rápido a la demo: botones en el login; la cuenta de administrador de demostración es de «solo lectura» en lo delicado
const dem = await nuevaPagina();
await dem.goto(URL);
await dem.getByRole('heading', { name: '¿Solo quieres explorar?' }).waitFor();
// En el registro no se ofrecen los botones y se advierte que es una demo pública (no usar datos reales)
await dem.getByRole('button', { name: /Crea tu cuenta/ }).click();
await dem.getByText(/Esta es una demo pública/).waitFor();
assert.equal(await dem.getByRole('button', { name: /^Entrar como/ }).count(), 0, 'sin botones demo al registrarse');
await dem.getByRole('button', { name: 'Ya tengo cuenta' }).click();
for (const rol of ['paciente', 'médico', 'recepción', 'administrador'])
  assert.equal(await dem.getByRole('button', { name: `Entrar como ${rol}` }).count(), 1, `botón de ${rol}`);
await dem.getByRole('button', { name: 'Entrar como administrador' }).click();
await dem.getByRole('navigation', { name: 'Principal' }).waitFor();
await dem.getByText(/Cuenta de demostración compartida/).waitFor();
await dem.getByRole('link', { name: 'Administración' }).click();
await dem.getByRole('row', { name: /Ana Admin/ }).waitFor();
assert.ok(await dem.getByLabel('Rol de Rosa').isDisabled(), 'la demo no cambia roles');
assert.equal(await dem.getByRole('button', { name: /Editar nombre de/ }).count(), 0, 'la demo no renombra a otros');
assert.ok(
  await dem.getByRole('checkbox', { name: /Cuenta de demostración de Rosa/ }).isDisabled(),
  'la demo no marca cuentas como demo',
);
assert.ok(
  await dem.getByRole('row', { name: /Rosa/ }).getByRole('button', { name: 'Desactivar' }).isDisabled(),
  'la demo no desactiva usuarios',
);
await dem.getByRole('button', { name: /Especialidades y tarifas/ }).click();
assert.ok(
  await dem.getByRole('button', { name: 'Desactivar Cardiología' }).isDisabled(),
  'la demo no desactiva especialidades',
);
await dem.getByRole('link', { name: 'Mi perfil' }).click();
await dem.getByText(/No disponible en las cuentas de demostración/).waitFor();
assert.equal(await dem.getByLabel('Contraseña actual').count(), 0, 'la demo no cambia contraseñas');
await dem.getByText(/el nombre y el teléfono no se pueden cambiar/).waitFor();
assert.ok(await dem.getByLabel('Nombre(s)').isDisabled(), 'la demo no cambia su nombre');
assert.equal(await dem.getByRole('button', { name: 'Guardar cambios' }).count(), 0, 'la demo no guarda su perfil');
await dem.getByRole('button', { name: 'Salir' }).click();
await dem.getByRole('button', { name: 'Entrar como paciente' }).click();
await dem.getByRole('link', { name: 'Agendar', exact: true }).waitFor();

console.log('E2E OK');
await browser.close();
