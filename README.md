# Vida Plena

**🇪🇸 Español** · [🇬🇧 English](#english)

Sistema web de **gestión de citas médicas** para una clínica: agendamiento por parte del paciente, agenda de médicos, historia clínica y penalizaciones por cancelación tardía. Nació como proyecto académico y se rediseñó con foco en **seguridad, integridad de datos y calidad de ingeniería**.

> 🌐 **Demo pública: <https://vida-plena-demo.web.app>** (Firebase Hosting, plan gratuito) · Datos 100 % sintéticos. En el login, «¿Solo quieres explorar?» permite entrar como paciente, médico, recepción o administrador sin registrarse ([`docs/DEMO.md`](docs/DEMO.md)).

## Capturas

| Agendar: resumen de confirmación (paciente) | Citas (recepción) |
|---|---|
| ![Agendar](docs/screenshots/agendar-resumen.png) | ![Citas](docs/screenshots/citas-recepcion.png) |
| **Especialidades y tarifas (admin)** | **Usuarios y roles (admin)** |
| ![Especialidades](docs/screenshots/admin-especialidades.png) | ![Usuarios](docs/screenshots/admin-usuarios.png) |

<p align="center"><img src="docs/screenshots/movil-citas.png" alt="Citas en móvil" width="260"></p>

## El problema

La versión inicial (carpeta [`legacy/`](legacy)) funcionaba, pero tenía fallos serios para un sistema que maneja datos de salud:

| Problema detectado | Solución |
|---|---|
| Sin autenticación: cualquiera podía leer/editar/borrar todo | Firebase Auth + 4 roles (paciente, médico, recepción, admin) |
| Historiales médicos de todos los pacientes visibles para cualquiera | Reglas de Firestore por rol; historias inmutables y solo legibles por su paciente y su médico |
| XSS por `innerHTML` con datos sin escapar | React (escapado por defecto) + CSP |
| Se podía agendar dos veces el mismo horario / el paciente no podía agendar | Reserva con ID determinista + reglas: la doble reserva es **imposible**, incluso con un cliente manipulado |
| Consultas N+1 (2-3 lecturas por fila) | Nombres desnormalizados en la cita; consultas filtradas por rol |
| Configuración duplicada 6 veces, 3 versiones del SDK | Un solo módulo, variables de entorno |
| Archivos referenciados inexistentes, typos, sin pruebas | TypeScript estricto, ESLint, pruebas y CI |

## Arquitectura de seguridad

Principio: **denegar por defecto**. El cliente nunca es de confianza; las reglas ([`firestore.rules`](firestore.rules)) validan rol, propiedad, forma de los datos y transiciones de estado.

- Auto-registro solo como `paciente`; ningún usuario puede cambiar su propio rol.
- El paciente solo cancela **su** cita; la hora de cancelación es la del servidor (no falsificable) y de ella depende la penalización.
- Penalizaciones y historias clínicas no se borran (se anulan / se corrige con un nuevo registro).
- Usuarios desactivados pierden todos sus privilegios.

- Máquina de estados de la cita en el servidor: `pendiente → confirmada → realizada | no_asistio | cancelada`; los estados finales no se reabren.
- Una cita solo se agenda con el precio de la especialidad **del médico elegido** y con la especialidad activa.
- Las historias clínicas no las lee ni el admin; se corrigen con **adendas** inmutables, nunca editándolas.
- Las penalizaciones llevan la firma de quién las crea y resuelve, y no pueden superar el 50 % de la cita.
- Consentimiento de tratamiento de datos registrado con hora del servidor.
- Las cuentas de la demo pública (cuya clave es pública por diseño) llevan una marca `demo` que **las reglas** hacen cumplir: el administrador demo no puede cambiar roles, desactivar cuentas ni tocar agendas, aunque hable con la API sin pasar por la web ([`docs/DEMO.md`](docs/DEMO.md)).

**118 pruebas automáticas de reglas** (emulador, incluidas las adversariales) lo verifican: `npm run test:rules`. Además se hizo *mutation testing* manual (se rompe una regla a propósito y se comprueba que alguna prueba falle). Informe completo en [`QA_REPORT.md`](QA_REPORT.md).

## Funcionalidades

- Registro de pacientes con **verificación de correo**, consentimiento de datos y recuperación de contraseña (sin revelar qué correos existen); 4 roles con permisos distintos.
- **Agendamiento** por especialidad, médico y día sugerido, con resumen de confirmación, política de cancelación a la vista y sin doble reserva (ni cuando dos personas pulsan a la vez, ni cuando la tarifa cambia mientras se decide).
- **Especialidades y tarifas** editables: separador de miles automático al escribir, aviso ante tarifas atípicas, detección de duplicados, historial de la tarifa anterior y desactivación en lugar de borrado.
- **Usuarios**: búsqueda, filtros, cambio de rol con explicación de consecuencias y desactivación con aviso de citas próximas.
- Agenda del médico: horarios por día de la semana, **repetición semanal**, bloqueo de días/franjas con guarda si ya hay citas.
- Atención: diagnóstico y receta, **adendas** inmutables y **PDF** de un solo registro; el médico también puede cancelar por imprevisto sin penalizar al paciente.
- **Inasistencias y penalizaciones** (20 % por cancelación tardía, 50 % por inasistencia) con confirmación, totales y firma de quién resuelve.
- **Panel de métricas** (ingresos, cancelación, inasistencia, por especialidad y médico).
- Cierre de sesión por inactividad (30 min), política de privacidad pública, **Mi perfil** y cambio de contraseña.
- Diseño **responsive** y accesible (enlace de salto, títulos por página, foco en diálogos, 0 violaciones automáticas de WCAG 2.1 AA).

Detalle técnico en [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md) y, pantalla por pantalla y rol por rol («¿qué pasa si…?» y qué regla lo impide), en [`docs/UX_REVIEW.md`](docs/UX_REVIEW.md).

## Regla de negocio

Cancelar con menos de 24 h de antelación genera una penalización del 20 % de la tarifa; no presentarse a la cita, del 50 % (lógica pura y probada en [`src/lib/penalizaciones.ts`](src/lib/penalizaciones.ts)). Recepción la evalúa y aplica con confirmación. Las reglas del servidor limitan el monto al 50 % del valor de la cita.

## Stack

React 19 · TypeScript · Vite · React Router · Firebase (Auth, Firestore, Hosting) · Vitest · Playwright · ESLint · GitHub Actions

## Ejecutar en local (sin cuenta de Firebase)

```bash
npm install
npm run demo        # emuladores de Auth y Firestore (necesita Java 21+)
npm run seed        # en otra terminal: datos sintéticos
npm run dev:emu     # en otra terminal: la app en http://localhost:5173
```

Usuarios demo (clave `demo1234`): `admin@demo.co`, `recepcion@demo.co`, `medico@demo.co`, `pediatra@demo.co`, `paciente@demo.co`.

## Pruebas

```bash
npm run test:all    # formato + lint + tipos + 92 unitarias + 118 de reglas de seguridad
npm run test:e2e    # flujo completo en navegador, 30 escenarios (levanta emuladores, datos y servidor)
npm run verificar:demo   # contra Firebase real: cuentas demo, reglas publicadas y agenda (lee .env.local)
```

## Usar Firebase real

1. Crea un proyecto en Firebase y activa **Authentication (correo/contraseña)** y **Firestore**.
2. Copia `.env.example` a `.env.local`, completa los valores y pon `VITE_USE_EMULATORS=false`.
3. `npm run deploy` (compila y publica reglas, índices y Hosting; **reglas y página deben subirse juntas**).

## Hoja de ruta

Recordatorios por correo y penalización automática (Cloud Functions) · límite de citas por paciente en el servidor · alta directa de personal · auditoría de cambios · App Check · vacaciones por rango · multi-clínica · pagos en línea. Las brechas conocidas están listadas en [`docs/UX_REVIEW.md`](docs/UX_REVIEW.md#brechas-conocidas-no-se-pueden-cerrar-en-el-plan-gratuito-spark-o-requieren-una-decisión-de-negocio).

> ⚠️ Proyecto de portafolio. No usar con datos reales de pacientes sin una revisión legal (Ley 1581 de 2012 y normativa de historia clínica en Colombia).

---

<a id="english"></a>
## 🇬🇧 English

**Vida Plena** is a **medical appointment management** web app for a clinic: patient self-booking, doctor schedules, medical records and late-cancellation penalties. It started as a university project and was redesigned around **security, data integrity and engineering quality**.

> 🌐 **Live demo: <https://vida-plena-demo.web.app>** (Firebase Hosting, free tier) · All data is synthetic. The login page has one-click «Enter as patient / doctor / front desk / admin» buttons ([`docs/DEMO.md`](docs/DEMO.md), Spanish).

### The problem

The original version (see [`legacy/`](legacy)) worked, but had serious flaws for a system handling health data:

| Issue found | Fix |
|---|---|
| No authentication: anyone could read/edit/delete everything | Firebase Auth + 4 roles (patient, doctor, front desk, admin) |
| Every patient's medical records visible to anyone | Role-based Firestore rules; records are immutable and readable only by their patient and doctor |
| XSS via `innerHTML` with unescaped data | React (escaped by default) + CSP |
| Double booking possible / patients couldn't book at all | Deterministic reservation IDs + rules: double booking is **impossible**, even from a tampered client |
| N+1 queries (2-3 reads per row) | Denormalized names on the appointment; role-scoped queries |
| Config copied 6 times, 3 SDK versions | Single module, environment variables |
| Missing referenced files, typos, no tests | Strict TypeScript, ESLint, tests and CI |

### Security architecture

Principle: **deny by default**. The client is never trusted; [`firestore.rules`](firestore.rules) validate role, ownership, data shape and state transitions.

- Self-signup is always `paciente`; nobody can change their own role.
- Patients can only cancel **their own** appointment; the cancellation time is the server's (unforgeable) and drives the penalty.
- Penalties and medical records are never deleted (voided / corrected by a new record).
- Deactivated users lose all privileges.

- Server-side appointment state machine: `pending → confirmed → done | no-show | cancelled`; final states never reopen.
- An appointment can only be booked at the price of the **chosen doctor's** specialty, and only while that specialty is active.
- Medical records are unreadable even for the admin; corrections are immutable **addenda**, never edits.
- Penalties carry who created/resolved them and can never exceed 50 % of the appointment.
- Data-processing consent is stored with the server's timestamp.
- The public demo accounts (whose password is public by design) carry a `demo` flag that the **rules** enforce: the demo admin cannot change roles, deactivate accounts or touch schedules, even when calling the API directly ([`docs/DEMO.md`](docs/DEMO.md), Spanish).

**118 automated rules tests** (emulator, adversarial ones included) verify this: `npm run test:rules`. Manual *mutation testing* was also done (a rule is broken on purpose and at least one test must fail). Full report in [`QA_REPORT.md`](QA_REPORT.md).

### Features

- Patient sign-up with **email verification**, data-processing consent and password reset (without revealing which emails exist); 4 roles with distinct permissions.
- **Booking** by specialty, doctor and suggested day, with a confirmation summary, the cancellation policy up front, and no double booking (not when two people click at once, nor when the fee changes while someone is deciding).
- Editable **specialties and fees**: automatic thousands separator while typing, warning on unusual fees, duplicate detection, previous fee kept, and deactivation instead of deletion.
- **Users**: search, filters, role change with a consequences dialog, deactivation warning when upcoming appointments exist.
- Doctor schedule: per-weekday hours, **weekly repetition**, day/slot removal guarded when appointments exist.
- Care: diagnosis and prescription, immutable **addenda** and **PDF** of a single record; doctors can also cancel for emergencies without penalizing the patient.
- **No-shows and penalties** (20 % late cancellation, 50 % no-show) with confirmation, totals and who-resolved signature.
- **Metrics dashboard** (revenue, cancellation, no-show, by specialty and doctor).
- 30-minute inactivity logout, public privacy policy, **My profile** and password change.
- **Responsive** and accessible (skip link, per-page titles, dialog focus, 0 automated WCAG 2.1 AA violations).

Technical details in [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md) and, screen by screen and role by role («what if…?» and which rule prevents it), in [`docs/UX_REVIEW.md`](docs/UX_REVIEW.md) (Spanish).

### Business rule

Cancelling less than 24 h ahead incurs a 20 % penalty on the fee; not showing up, 50 % (pure, tested logic in [`src/lib/penalizaciones.ts`](src/lib/penalizaciones.ts)). Front desk reviews and applies it with a confirmation. Server rules cap the amount at 50 % of the appointment value.

### Stack

React 19 · TypeScript · Vite · React Router · Firebase (Auth, Firestore, Hosting) · Vitest · Playwright · ESLint · GitHub Actions

### Run locally (no Firebase account needed)

```bash
npm install
npm run demo        # Auth + Firestore emulators (needs Java 21+)
npm run seed        # another terminal: synthetic data
npm run dev:emu     # another terminal: app at http://localhost:5173
```

Demo users (password `demo1234`): `admin@demo.co`, `recepcion@demo.co`, `medico@demo.co`, `pediatra@demo.co`, `paciente@demo.co`.

### Tests

```bash
npm run test:all    # format + lint + types + 92 unit + 118 security-rules tests
npm run test:e2e    # full browser flow, 30 scenarios (starts emulators, data and dev server)
npm run verificar:demo   # against real Firebase: demo accounts, published rules and schedule (reads .env.local)
```

### Use real Firebase

1. Create a Firebase project; enable **Authentication (email/password)** and **Firestore**.
2. Copy `.env.example` to `.env.local`, fill it in and set `VITE_USE_EMULATORS=false`.
3. `npm run deploy` (builds and publishes rules, indexes and Hosting; **rules and app must ship together**).

### Roadmap

Email reminders and automatic penalties (Cloud Functions) · server-side per-patient appointment limit · direct staff onboarding · audit log · App Check · date-range time off · multi-clinic · online payments. Known gaps are listed in [`docs/UX_REVIEW.md`](docs/UX_REVIEW.md).

> ⚠️ Portfolio project. Do not use with real patient data without legal review.
