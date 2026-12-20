# Vida Plena

**🇪🇸 Español** · [🇬🇧 English](#english)

Sistema web de **gestión de citas médicas** para una clínica: agendamiento por parte del paciente, agenda de médicos, historia clínica y penalizaciones por cancelación tardía. Nació como proyecto académico y se rediseñó con foco en **seguridad, integridad de datos y calidad de ingeniería**.

> 🚧 Demo pública: _próximamente (Firebase Hosting)_ · Datos 100 % sintéticos.

## Capturas

| Agendar (recepción) | Citas (recepción) |
|---|---|
| ![Agendar](docs/screenshots/04-recepcion-agendar.png) | ![Citas](docs/screenshots/03-recepcion-citas.png) |
| **Administración** | **Penalizaciones (paciente)** |
| ![Admin](docs/screenshots/02-admin.png) | ![Penalizaciones](docs/screenshots/08-paciente-penalizaciones.png) |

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

**58 pruebas automáticas de reglas** (emulador), 29 de ellas adversariales, lo verifican: `npm run test:rules`. Informe completo en [`QA_REPORT.md`](QA_REPORT.md).

## Funcionalidades

- Registro de pacientes con **verificación de correo**; 4 roles con permisos distintos.
- **Agendamiento** por especialidad, médico y horario libre, sin doble reserva.
- Agenda del médico: horarios por día, **repetición semanal** y bloqueo de días.
- Atención: el médico registra diagnóstico y receta; el paciente la consulta y la **descarga en PDF**.
- **Penalización** por cancelación tardía, con advertencia previa al paciente.
- **Panel de métricas** (ingresos, cancelación, inasistencia, por especialidad y médico).
- Diseño **responsive** y accesible (0 violaciones automáticas de WCAG 2.1 AA).

Más detalle técnico en [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md).

## Regla de negocio

Cancelar con menos de 24 h de antelación genera una penalización del 20 % de la tarifa (lógica pura y probada en [`src/lib/penalizaciones.ts`](src/lib/penalizaciones.ts)). Recepción la evalúa y aplica con un clic.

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
npm run test:all    # formato + lint + tipos + unitarias + reglas de seguridad
npm run test:e2e    # flujo completo en navegador (levanta emuladores, datos y servidor)
```

## Usar Firebase real

1. Crea un proyecto en Firebase y activa **Authentication (correo/contraseña)** y **Firestore**.
2. Copia `.env.example` a `.env.local`, completa los valores y pon `VITE_USE_EMULATORS=false`.
3. `npx firebase deploy --only firestore:rules,hosting`.

## Hoja de ruta

Recordatorios por correo y penalización automática (Cloud Functions) · auditoría de cambios · App Check · vacaciones por rango · multi-clínica · pagos en línea.

> ⚠️ Proyecto de portafolio. No usar con datos reales de pacientes sin una revisión legal (Ley 1581 de 2012 y normativa de historia clínica en Colombia).

---

<a id="english"></a>
## 🇬🇧 English

**Vida Plena** is a **medical appointment management** web app for a clinic: patient self-booking, doctor schedules, medical records and late-cancellation penalties. It started as a university project and was redesigned around **security, data integrity and engineering quality**.

> 🚧 Live demo: _coming soon (Firebase Hosting)_ · All data is synthetic.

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

**58 automated rules tests** (emulator), 29 of them adversarial, verify this: `npm run test:rules`. Full report in [`QA_REPORT.md`](QA_REPORT.md).

### Features

- Patient sign-up with **email verification**; 4 roles with distinct permissions.
- **Booking** by specialty, doctor and free slot, with no double booking.
- Doctor schedule: per-day hours, **weekly repetition** and day blocking.
- Care: the doctor records diagnosis and prescription; the patient views it and **downloads it as PDF**.
- **Late-cancellation penalty**, with a warning shown to the patient first.
- **Metrics dashboard** (revenue, cancellation, no-show, by specialty and doctor).
- **Responsive** and accessible (0 automated WCAG 2.1 AA violations).

Technical details in [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md) (Spanish).

### Business rule

Cancelling less than 24 h ahead incurs a 20 % penalty on the fee (pure, tested logic in [`src/lib/penalizaciones.ts`](src/lib/penalizaciones.ts)). Front desk reviews and applies it in one click.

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
npm run test:all    # format + lint + types + unit + security rules
npm run test:e2e    # full browser flow (starts emulators, data and dev server)
```

### Use real Firebase

1. Create a Firebase project; enable **Authentication (email/password)** and **Firestore**.
2. Copy `.env.example` to `.env.local`, fill it in and set `VITE_USE_EMULATORS=false`.
3. `npx firebase deploy --only firestore:rules,hosting`.

### Roadmap

Email reminders and automatic penalties (Cloud Functions) · audit log · App Check · date-range time off · multi-clinic · online payments.

> ⚠️ Portfolio project. Do not use with real patient data without legal review.
