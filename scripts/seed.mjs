// Datos SINTÉTICOS para el emulador (nunca datos reales). Uso: npm run seed (con los emuladores arriba).
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo';
const FS = 'http://127.0.0.1:8080/v1/projects/demo-vida-plena/databases/(default)/documents';
const H = { 'Content-Type': 'application/json', Authorization: 'Bearer owner' }; // "owner" salta las reglas en el emulador

const val = (v) => typeof v === 'number' ? { doubleValue: v } : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: String(v) };
const put = (path, data) => fetch(`${FS}/${path}`, {
  method: 'PATCH', headers: H, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, val(v)])) }),
}).then((r) => { if (!r.ok) throw new Error(`${path}: ${r.status}`); });
const signUp = async (email) => (await (await fetch(AUTH, { method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password: 'demo1234', returnSecureToken: true }) })).json()).localId;

export const PASSWORD = 'demo1234';
const demo = [
  ['admin@demo.co', 'Ana', 'Admin', 'admin'],
  ['recepcion@demo.co', 'Rosa', 'Recepción', 'recepcion'],
  ['medico@demo.co', 'Mateo', 'Cardenas', 'medico', 'cardio'],
  ['pediatra@demo.co', 'Paula', 'Mejía', 'medico', 'pedia'],
  ['paciente@demo.co', 'Pablo', 'Pérez', 'paciente'],
];
await put('especialidades/cardio', { nombre: 'Cardiología', tarifaBase: 120000 });
await put('especialidades/pedia', { nombre: 'Pediatría', tarifaBase: 80000 });
const ids = {};
for (const [email, nombre, apellido, rol, esp] of demo) {
  const uid = await signUp(email); ids[rol + (esp ?? '')] = uid;
  await put(`users/${uid}`, { nombre, apellido, email, rol, activo: true, ...(esp ? { especialidadId: esp } : {}) });
}
const d = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toLocaleDateString('en-CA'); };
for (const n of [1, 2, 3]) {
  await put(`disponibilidad/cardio-${n}`, { medicoId: ids.medicocardio, fecha: d(n), horaInicio: '08:00', horaFin: '12:00' });
  await put(`disponibilidad/pedia-${n}`, { medicoId: ids.medicopedia, fecha: d(n), horaInicio: '14:00', horaFin: '17:00' });
}
console.log('Seed listo. Usuarios (clave demo1234):', demo.map((x) => x[0]).join(', '));
