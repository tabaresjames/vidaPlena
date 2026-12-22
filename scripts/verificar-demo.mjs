// Verifica las cuentas de demostración contra Firebase REAL (o contra el emulador con --emulador).
//
//   npm run verificar:demo                 lee .env.local (producción)
//   npm run verificar:demo -- --emulador   lee .env.emulator (con emuladores y `npm run seed` arriba)
//
// No modifica datos: la única «escritura» es una prueba inofensiva que las reglas deben RECHAZAR
// (si llegara a aceptarse, no cambia nada: reescribe el mismo valor). Termina con código 1 si algo falla.
// Lee las variables con la misma función que usa Vite al compilar, así que comprueba lo que de verdad llevará la web.
import { existsSync } from 'node:fs';
import { loadEnv } from 'vite';

const emulador = process.argv.includes('--emulador');
const archivo = emulador ? '.env.emulator' : '.env.local';
if (!existsSync(archivo)) {
  console.error(`No encuentro ${archivo} en esta carpeta. Ejecuta el comando desde la carpeta del proyecto.`);
  process.exit(2);
}
const env = loadEnv(emulador ? 'emulator' : 'production', process.cwd(), 'VITE_');
const proyecto = emulador ? 'demo-vida-plena' : env.VITE_FIREBASE_PROJECT_ID;
const apiKey = emulador ? 'fake-api-key' : env.VITE_FIREBASE_API_KEY;
const AUTH = emulador
  ? 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1'
  : 'https://identitytoolkit.googleapis.com/v1';
const FS_BASE = emulador
  ? `http://127.0.0.1:8080/v1/projects/${proyecto}/databases/(default)/documents`
  : `https://firestore.googleapis.com/v1/projects/${proyecto}/databases/(default)/documents`;
// Por si algún día restringes la apiKey a tu dominio: así se presenta como la web.
const REFERER = `https://${proyecto}.web.app/`;

const resultados = [];
const marca = (nivel, texto) => {
  resultados.push(nivel);
  console.log(`  [${nivel}] ${texto}`);
};
const ok = (t) => marca('OK', t);
const aviso = (t) => marca('AVISO', t);
const fallo = (t) => marca('FALLO', t);

if (!proyecto || (!emulador && !apiKey)) {
  console.error(`Faltan VITE_FIREBASE_PROJECT_ID o VITE_FIREBASE_API_KEY en ${archivo}.`);
  process.exit(2);
}
if (!env.VITE_DEMO_PASSWORD) {
  console.error(`Falta VITE_DEMO_PASSWORD en ${archivo}: sin ella la web no mostrará los botones «Entrar como…».`);
  process.exit(2);
}

console.log(`Verificando la demo de «${proyecto}» (${emulador ? 'emulador' : 'Firebase real'})\n`);
console.log('CONFIGURACIÓN');
if (!emulador) {
  if (String(env.VITE_USE_EMULATORS).trim() === 'true')
    fallo(
      `${archivo} tiene VITE_USE_EMULATORS=true: la web compilada hablaría con emuladores que no existen en internet. Pon VITE_USE_EMULATORS=false.`,
    );
  else ok('VITE_USE_EMULATORS no está activo (la web hablará con Firebase real)');
  for (const v of ['VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_APP_ID'])
    if (!env[v]) fallo(`falta ${v} en ${archivo}: copia la configuración web completa de Firebase.`);
}
if (/[^A-Za-z0-9]/.test(env.VITE_DEMO_PASSWORD))
  aviso(
    'la clave de la demo tiene caracteres que no son letras ni números. Vite trata # y $ de forma especial y puede recortarla; si el inicio de sesión falla, usa solo letras y números (12 a 16).',
  );
else if (env.VITE_DEMO_PASSWORD.length < 8)
  fallo('la clave de la demo tiene menos de 8 caracteres: Firebase de este proyecto exige 8 o más.');
else ok('la clave de la demo solo usa letras y números (Vite la lee tal cual)');
console.log('');

const post = async (url, body, token) => {
  const r = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Referer: REFERER,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: r.status, json: await r.json().catch(() => ({})) };
};
const fs = async (metodo, ruta, token, body) => {
  const r = await fetch(`${FS_BASE}/${ruta}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', Referer: REFERER, Authorization: `Bearer ${token}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, json: await r.json().catch(() => ({})) };
};
const valor = (campo) =>
  campo === undefined
    ? undefined
    : (campo.stringValue ?? campo.booleanValue ?? campo.integerValue ?? campo.doubleValue ?? campo.arrayValue ?? campo);

const AYUDA_LOGIN = {
  EMAIL_NOT_FOUND:
    'esa cuenta no existe (¿alguien la borró con la API de Firebase Auth?): regístrala de nuevo con ese correo y repite los roles y la marca Demo (guía, sección 8.3).',
  INVALID_PASSWORD:
    'la contraseña no coincide con VITE_DEMO_PASSWORD. Causas posibles: la clave lleva # o $ (Vite la recorta) o alguien cambió la clave de la cuenta con la API de Firebase Auth: restablécela (guía, sección 8.3).',
  INVALID_LOGIN_CREDENTIALS:
    'correo o contraseña incorrectos: revisa VITE_DEMO_PASSWORD, que sea la misma en las 4 cuentas y que no lleve # ni $ (Vite los recorta). Si todo está bien, alguien pudo cambiar la clave de la cuenta (guía, sección 8.3).',
  USER_DISABLED: 'la cuenta está deshabilitada en Firebase Authentication.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Firebase bloqueó temporalmente los intentos; espera unos minutos y repite.',
};

const CUENTAS = [
  ['paciente', 'VITE_DEMO_EMAIL_PACIENTE'],
  ['medico', 'VITE_DEMO_EMAIL_MEDICO'],
  ['recepcion', 'VITE_DEMO_EMAIL_RECEPCION'],
  ['admin', 'VITE_DEMO_EMAIL_ADMIN'],
];
const hoy = new Date().toLocaleDateString('en-CA');
const sesiones = {};

console.log('CUENTAS');
for (const [rol, variable] of CUENTAS) {
  const email = (env[variable] ?? '').trim();
  console.log(`${rol.toUpperCase()}${email ? ` (${email})` : ''}`);
  if (!email) {
    aviso(`${variable} está vacío: no habrá botón para este rol.`);
    continue;
  }

  // 1) Inicio de sesión con la clave de las variables
  const login = await post(`${AUTH}/accounts:signInWithPassword?key=${apiKey}`, {
    email,
    password: env.VITE_DEMO_PASSWORD,
    returnSecureToken: true,
  });
  if (login.status !== 200) {
    const codigo = String(login.json?.error?.message ?? login.status).split(' ')[0];
    fallo(`no pudo iniciar sesión (${codigo}): ${AYUDA_LOGIN[codigo] ?? 'revisa el correo y la contraseña.'}`);
    continue;
  }
  const { idToken, localId: uid } = login.json;
  sesiones[rol] = { idToken, uid };
  ok('inicia sesión con la clave configurada');

  // 2) Correo verificado (las reglas lo exigen para operar)
  const info = await post(`${AUTH}/accounts:lookup?key=${apiKey}`, { idToken });
  if (info.json?.users?.[0]?.emailVerified) ok('correo verificado');
  else
    fallo('el correo NO está verificado: abre el enlace que Firebase envió a ese correo (o pide otro desde la web).');

  // 3) Perfil: rol, estado y marca demo
  const perfil = await fs('GET', `users/${uid}`, idToken);
  if (perfil.status !== 200) {
    fallo('no tiene perfil en la colección users: debe registrarse desde la web para crearlo.');
    continue;
  }
  const f = perfil.json.fields ?? {};
  if (valor(f.rol) === rol) ok(`rol correcto (${rol})`);
  else fallo(`tiene el rol «${valor(f.rol)}» y debería ser «${rol}»: cámbialo en Administración → Usuarios.`);
  if (valor(f.activo) === true) ok('cuenta activa');
  else fallo('la cuenta está desactivada: actívala en Administración → Usuarios.');
  if (valor(f.demo) === true) ok('marcada como cuenta de demostración');
  else if (rol === 'admin')
    fallo(
      'el administrador demo NO está marcado como demo: tiene poder total y su clave es pública. Márcalo en Administración → Usuarios (casilla «Demo»).',
    );
  else
    aviso(
      'sin la marca «Demo»: cualquier visitante podría cambiarle el nombre y el teléfono (grafiti visible para todos) y la pantalla no avisa de que es una cuenta compartida. Márcala en Administración → Usuarios (casilla «Demo»).',
    );
  sesiones[rol].perfil = { activo: valor(f.activo) === true, especialidadId: valor(f.especialidadId) };
}

// ---- Comprobaciones por rol ----
console.log('\nCOMPROBACIONES');

if (sesiones.admin?.perfil) {
  const victima = sesiones.paciente;
  if (!victima?.perfil)
    aviso('no se pudo probar el bloqueo del administrador demo (falta la sesión del paciente demo).');
  else {
    // Escribe el MISMO valor que ya tiene: si las reglas fallaran, no cambia nada.
    const intento = await fs('PATCH', `users/${victima.uid}?updateMask.fieldPaths=activo`, sesiones.admin.idToken, {
      fields: { activo: { booleanValue: victima.perfil.activo } },
    });
    if (intento.status === 403)
      ok('el administrador demo NO puede modificar usuarios (reglas desplegadas y marca activa)');
    else
      fallo(
        `el administrador demo SÍ pudo escribir en users (HTTP ${intento.status}). Despliega las reglas (npm run deploy:rules) y marca la cuenta como demo.`,
      );
  }
  // Borra un documento que NO existe: si las reglas lo permitieran, no se pierde nada.
  const borrar = await fs('DELETE', 'disponibilidad/zz_verificar_demo', sesiones.admin.idToken);
  if (borrar.status === 403) ok('el administrador demo NO puede borrar agendas de médicos');
  else
    fallo(
      `el administrador demo SÍ pudo borrar en disponibilidad (HTTP ${borrar.status}). Despliega las reglas (npm run deploy:rules).`,
    );
}

if (sesiones.medico?.perfil) {
  const { idToken, uid, perfil } = sesiones.medico;
  if (!perfil.especialidadId)
    fallo('el médico demo no tiene especialidad: no aparecerá al agendar. Asígnala en Administración → Usuarios.');
  else {
    const esp = await fs('GET', `especialidades/${perfil.especialidadId}`, idToken);
    const e = esp.json.fields ?? {};
    if (esp.status !== 200) fallo(`la especialidad «${perfil.especialidadId}» del médico demo no existe.`);
    else if (valor(e.activa) === false) fallo(`la especialidad «${valor(e.nombre)}» del médico demo está desactivada.`);
    else ok(`especialidad activa: ${valor(e.nombre)}`);
  }
  const ref = (id) => `projects/${proyecto}/databases/(default)/documents/disponibilidad/${id}`;
  const consulta = await post(
    `${FS_BASE}:runQuery`,
    {
      structuredQuery: {
        from: [{ collectionId: 'disponibilidad' }],
        where: {
          compositeFilter: {
            op: 'AND',
            filters: [
              {
                fieldFilter: {
                  field: { fieldPath: '__name__' },
                  op: 'GREATER_THAN_OR_EQUAL',
                  value: { referenceValue: ref(`${uid}_${hoy}`) },
                },
              },
              {
                fieldFilter: {
                  field: { fieldPath: '__name__' },
                  op: 'LESS_THAN',
                  value: { referenceValue: ref(`${uid}_9999-12-31`) },
                },
              },
            ],
          },
        },
      },
    },
    idToken,
  );
  const dias = (Array.isArray(consulta.json) ? consulta.json : []).filter(
    (x) => x.document && (x.document.fields?.slots?.arrayValue?.values ?? []).length > 0,
  ).length;
  if (dias === 0)
    fallo(
      'el médico demo no tiene horarios de hoy en adelante: nadie podrá agendar. Entra como médico → Disponibilidad y publica la agenda.',
    );
  else if (dias < 5)
    aviso(`al médico demo solo le quedan ${dias} día(s) con horarios: conviene ampliar su agenda pronto.`);
  else ok(`agenda del médico demo: ${dias} día(s) con horarios`);
}

if (sesiones.paciente?.perfil) {
  const { idToken, uid } = sesiones.paciente;
  const citas = await post(
    `${FS_BASE}:runQuery`,
    {
      structuredQuery: {
        from: [{ collectionId: 'citas' }],
        where: { fieldFilter: { field: { fieldPath: 'pacienteId' }, op: 'EQUAL', value: { stringValue: uid } } },
      },
    },
    idToken,
  );
  const vigentes = (Array.isArray(citas.json) ? citas.json : []).filter((x) => {
    const c = x.document?.fields ?? {};
    return ['pendiente', 'confirmada'].includes(valor(c.estado)) && String(valor(c.fecha)) >= hoy;
  }).length;
  if (vigentes >= 3)
    aviso(
      `el paciente demo ya tiene ${vigentes} citas vigentes (el límite es 3): los visitantes no podrán agendar hasta que alguien cancele. Entra como paciente y cancela las de prueba.`,
    );
  else ok(`el paciente demo tiene ${vigentes} cita(s) vigente(s): aún pueden agendar`);
}

const n = (nivel) => resultados.filter((x) => x === nivel).length;
console.log(`\nResumen: ${n('OK')} correctas, ${n('AVISO')} avisos, ${n('FALLO')} fallos.`);
if (n('FALLO') > 0) {
  console.log('Corrige los FALLO antes de publicar los botones de demostración.');
  process.exit(1);
}
console.log(n('AVISO') ? 'Sin fallos. Revisa los avisos cuando puedas.' : 'Todo en orden.');
