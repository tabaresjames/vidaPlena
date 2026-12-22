// Datos SINTÉTICOS para el emulador (nunca datos reales). Uso: npm run seed (con los emuladores arriba).
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo';
const FS = 'http://127.0.0.1:8080/v1/projects/demo-vida-plena/databases/(default)/documents';
const H = { 'Content-Type': 'application/json', Authorization: 'Bearer owner' }; // "owner" salta las reglas en el emulador

const val = (v) =>
  Array.isArray(v)
    ? { arrayValue: { values: v.map(val) } }
    : typeof v === 'object'
      ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, val(x)])) } }
      : typeof v === 'number'
        ? { doubleValue: v }
        : typeof v === 'boolean'
          ? { booleanValue: v }
          : { stringValue: String(v) };
const put = (path, data) =>
  fetch(`${FS}/${path}`, {
    method: 'PATCH',
    headers: H,
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, val(v)])) }),
  }).then((r) => {
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
  });
const signUp = async (email, verified = true) => {
  const uid = (
    await (
      await fetch(AUTH, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: 'demo1234', returnSecureToken: true }),
      })
    ).json()
  ).localId;
  // El emulador permite marcar el correo como verificado con credencial "owner" (en producción lo hace el enlace del correo).
  if (verified)
    await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-vida-plena/accounts:update', {
      method: 'POST',
      headers: H,
      body: JSON.stringify({ localId: uid, emailVerified: true }),
    });
  return uid;
};

export const PASSWORD = 'demo1234';
const demo = [
  ['admin@demo.co', 'Ana', 'Admin', 'admin'],
  ['demo.admin@demo.co', 'Admin', 'Demostración', 'admin', undefined, true], // cuenta del botón «Entrar como administrador» (marca demo)
  ['recepcion@demo.co', 'Rosa', 'Recepción', 'recepcion'],
  ['medico@demo.co', 'Mateo', 'Cardenas', 'medico', 'cardio'],
  ['pediatra@demo.co', 'Paula', 'Mejía', 'medico', 'pedia'],
  ['paciente@demo.co', 'Pablo', 'Pérez', 'paciente'],
];
await put('especialidades/cardio', { nombre: 'Cardiología', tarifaBase: 120000, activa: true });
await put('especialidades/pedia', { nombre: 'Pediatría', tarifaBase: 80000, activa: true });
const ids = {};
for (const [email, nombre, apellido, rol, esp, esDemo] of demo) {
  const uid = await signUp(email);
  ids[rol + (esp ?? '')] ??= uid; // con dos admins, `ids.admin` es el primero
  await put(`users/${uid}`, {
    nombre,
    apellido,
    email,
    rol,
    activo: true,
    ...(esp ? { especialidadId: esp } : {}),
    ...(esDemo ? { demo: true } : {}),
  });
}
const slots = (a, b) => {
  const m = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
  const out = [];
  for (let t = m(a); t + 30 <= m(b); t += 30)
    out.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
  return out;
};
const disp = (medicoId, fecha, a, b) =>
  put(`disponibilidad/${medicoId}_${fecha}`, {
    medicoId,
    fecha,
    ventanas: [{ horaInicio: a, horaFin: b }],
    slots: slots(a, b),
  });
const d = (n) => {
  const x = new Date();
  x.setDate(x.getDate() + n);
  return x.toLocaleDateString('en-CA');
};
for (const n of [1, 2, 3]) {
  await disp(ids.medicocardio, d(n), '08:00', '12:00');
  await disp(ids.medicopedia, d(n), '14:00', '17:00');
}
// Cita confirmada que ocurre en ~3 h: sirve para demostrar la penalización por cancelación tardía.
const t = new Date(Date.now() + 3 * 36e5);
const fT = t.toLocaleDateString('en-CA');
const hT = `${String(t.getHours()).padStart(2, '0')}:${t.getMinutes() < 30 ? '00' : '30'}`;
await put('citas/tarde', {
  pacienteId: ids.paciente,
  medicoId: ids.medicopedia,
  pacienteNombre: 'Pablo Pérez',
  medicoNombre: 'Paula Mejía',
  especialidadId: 'pedia',
  fecha: fT,
  hora: hT,
  estado: 'confirmada',
  monto: 80000,
});
await put(`reservas/${ids.medicopedia}_${fT}_${hT}`, {
  medicoId: ids.medicopedia,
  pacienteId: ids.paciente,
  fecha: fT,
  citaId: 'tarde',
});
// Dos citas confirmadas de hoy cuya hora ya pasó: una para atender (médico) y otra para marcar inasistencia (recepción).
// Si "hace N horas" cae en el día anterior (p. ej. a las 01:00), se usa el inicio de hoy: la cita sigue siendo de hoy y ya pasó.
const pasada = (horasAtras) => {
  const inicioHoy = new Date().setHours(0, 0, 0, 0);
  const x = new Date(Math.max(Date.now() - horasAtras * 36e5, inicioHoy));
  return [
    x.toLocaleDateString('en-CA'),
    `${String(x.getHours()).padStart(2, '0')}:${x.getMinutes() < 30 ? '00' : '30'}`,
  ];
};
for (const [id, medico, medicoNombre, esp, monto, horas] of [
  ['hoyAtender', ids.medicocardio, 'Mateo Cardenas', 'cardio', 120000, 2],
  ['hoyNoAsistio', ids.medicopedia, 'Paula Mejía', 'pedia', 80000, 3],
]) {
  const [f, h] = pasada(horas);
  await put(`citas/${id}`, {
    pacienteId: ids.paciente,
    medicoId: medico,
    pacienteNombre: 'Pablo Pérez',
    medicoNombre,
    especialidadId: esp,
    fecha: f,
    hora: h,
    estado: 'confirmada',
    monto,
  });
  await put(`reservas/${medico}_${f}_${h}`, { medicoId: medico, pacienteId: ids.paciente, fecha: f, citaId: id });
}
// Usuario desactivado, para probar que no puede entrar.
const uid = await signUp('inactivo@demo.co');
await put(`users/${uid}`, {
  nombre: 'Ines',
  apellido: 'Inactiva',
  email: 'inactivo@demo.co',
  rol: 'paciente',
  activo: false,
});
console.log('Seed listo. Usuarios (clave demo1234):', demo.map((x) => x[0]).join(', '));
