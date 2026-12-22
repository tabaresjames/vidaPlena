# Arquitectura y decisiones de diseño

## 1. Visión general

Aplicación de una sola página (React + TypeScript) que habla directamente con Firebase. No hay servidor propio: **la seguridad vive en las reglas de Firestore**, que se prueban de forma automática.

```mermaid
flowchart LR
  U[Usuario<br/>paciente · médico · recepción · admin] --> SPA[React SPA<br/>Vite + TypeScript]
  SPA -->|login, verificación de correo| AUTH[Firebase Auth]
  SPA -->|lecturas y escrituras| FS[(Firestore)]
  RULES{{firestore.rules<br/>rol · propiedad · precio · horario · estados}} -.protege.-> FS
  TESTS[118 pruebas de reglas<br/>emulador] -.verifican.-> RULES
  CI[GitHub Actions<br/>lint · tipos · unitarias · reglas · E2E · build] -.ejecuta.-> TESTS
```

**Por qué este diseño:** una clínica pequeña no necesita operar servidores. Firebase da autenticación, base de datos y hosting con poco costo operativo, a cambio de que las reglas de seguridad sean la única barrera, por eso se tratan como código de primera clase (con pruebas adversariales).

## 2. Modelo de datos

```mermaid
erDiagram
  users ||--o{ citas : "paciente"
  users ||--o{ citas : "médico"
  especialidades ||--o{ citas : "tarifa"
  users ||--o{ disponibilidad : "agenda del médico"
  citas ||--|| reservas : "bloquea el horario"
  citas ||--o| historiales : "una por cita"
  citas ||--o| penalizaciones : "una por cita"
  users { string id PK "uid de Auth" string rol "paciente|medico|recepcion|admin" bool activo string especialidadId bool demo "solo la escribe un admin real" }
  especialidades { string id PK string nombre number tarifaBase bool activa number tarifaAnterior }
  disponibilidad { string id PK "medicoId_fecha" list ventanas list slots }
  reservas { string id PK "medicoId_fecha_hora" string citaId string pacienteId }
  citas { string id PK string estado "pendiente|confirmada|cancelada|realizada|no_asistio" number monto string canceladaPor }
  historiales { string id PK "= id de la cita" string diagnostico string receta }
  historiales ||--o{ adendas : "aclaraciones inmutables"
  adendas { string id PK string medicoId string texto timestamp creadoEn }
  penalizaciones { string id PK "= id de la cita" number monto string estado }
```

### IDs deterministas: integridad sin servidor

Varias colecciones usan un ID calculado en lugar de uno aleatorio. Es la técnica central del proyecto:

| Colección | ID | Qué garantiza |
|---|---|---|
| `reservas` | `medico_fecha_hora` | Un horario solo puede reservarse una vez. Crear sobre un ID existente cuenta como *update*, que las reglas prohíben |
| `disponibilidad` | `medico_fecha` | Un documento por médico y día; las reglas leen su lista de horarios (`slots`) para validar reservas |
| `historiales` | id de la cita | Una historia por cita |
| `penalizaciones` | id de la cita | Una penalización por cita (no se puede cobrar dos veces) |

## 3. Flujo de reserva (el caso más delicado)

```mermaid
sequenceDiagram
  participant P as Paciente
  participant App as React
  participant FS as Firestore + reglas
  P->>App: elige especialidad, médico, fecha
  App->>FS: lee disponibilidad del día y reservas ocupadas
  App-->>P: muestra solo horarios libres
  P->>App: pulsa 09:00
  App->>FS: lote atómico: crea cita + crea reserva(medico_fecha_09:00)
  FS->>FS: ¿correo verificado? ¿monto = tarifa? ¿09:00 está ofrecido?<br/>¿la reserva existe y apunta a esta cita?
  alt otra persona reservó antes
    FS-->>App: rechazado (la reserva ya existe)
    App-->>P: "Ese horario acaba de ser reservado"
  else libre
    FS-->>App: confirmado
    App-->>P: cita pendiente
  end
```

Ni el precio, ni el horario, ni el paciente los decide el navegador: los valida el servidor. Una prueba E2E lanza dos reservas simultáneas del mismo horario y comprueba que **solo una** prospera.

## 4. Ciclo de vida de la cita (máquina de estados en las reglas)

```mermaid
stateDiagram-v2
  [*] --> pendiente: agenda paciente o recepción
  pendiente --> confirmada: recepción / médico
  pendiente --> cancelada
  confirmada --> cancelada: paciente, recepción o médico (canceladaPor)
  confirmada --> realizada: solo el médico, con historia creada en el mismo lote
  confirmada --> no_asistio: recepción o médico
  cancelada --> [*]
  realizada --> [*]
  no_asistio --> [*]
```

- Los estados finales no se reabren (cierra el hueco de «resucitar» una cita cancelada).
- Un médico que cancela queda marcado (`canceladaPor: 'medico'`) y **no** genera penalización al paciente.
- Solo se crean penalizaciones para citas canceladas por el paciente o con inasistencia, con tope del 50 % del valor, firmadas con `creadaPor` y resueltas una sola vez (`pendiente → pagada | anulada`).
- Para agendar, la regla comprueba que el médico pertenece a la especialidad cobrada (no se puede pagar la tarifa de otra más barata) y que la especialidad está activa.
- Las historias clínicas no son legibles por el admin; las correcciones son **adendas** (`historiales/{cita}/adendas/*`) que solo puede crear el médico de la historia y no se editan.

## 5. Roles

| Rol | Puede |
|---|---|
| Paciente (correo verificado) | Reservar, ver y cancelar sus citas, ver su historia (y adendas) y sus penalizaciones |
| Médico | Gestionar su agenda, confirmar, atender o cancelar sus citas, registrar historias y adendas |
| Recepción | Agendar por pacientes, confirmar/cancelar, marcar inasistencias, aplicar penalizaciones, ver métricas |
| Admin | Todo lo de recepción (menos leer historias clínicas) + usuarios, roles, especialidades y tarifas (no puede desactivarse ni degradarse a sí mismo) |

## 6. Decisiones y compromisos (*trade-offs*)

| Decisión | Alternativa | Por qué |
|---|---|---|
| Roles en un documento `users` | *Custom claims* de Auth | No requiere Cloud Functions ni plan de pago. Costo: las reglas hacen una lectura extra por operación |
| Sin Cloud Functions por ahora | Penalizaciones y recordatorios automáticos | Requieren plan Blaze. La lógica está aislada en funciones puras (`src/lib`) y se puede mover a una función sin reescribirla |
| Nombres desnormalizados en la cita | Leer `users` por cada fila | Evita el problema N+1; costo: si cambia un nombre, las citas viejas conservan el anterior |
| Horarios como texto `HH:MM` y fecha `YYYY-MM-DD` | `Timestamp` UTC | Más simple para una clínica en una sola zona horaria (Colombia). Ver riesgo R8 en `QA_REPORT.md` |
| Gráficas hechas con HTML/CSS | Librería de gráficos | Sin dependencias, accesible (los valores están como texto) y ligero |
| PDF con la impresión del navegador | Librería de PDF | Sin dependencias; hoja de estilos de impresión |
| Límite de 3 citas vigentes y choque de horario del paciente solo en el cliente | Contadores transaccionales / Cloud Function | Spark no tiene funciones; la reserva por horario sí es inviolable. Ver brecha B1 en `docs/UX_REVIEW.md` |
| Especialidades se desactivan, no se borran | `delete` permitido | Las citas antiguas las referencian; `tarifaAnterior` deja rastro del cambio de precio |

## 7. Mejora frente a la versión original (N+1)

Estimación **a partir del código**, no medida:

| Pantalla | Versión original | Esta versión |
|---|---|---|
| Lista de N citas | 1 consulta + por cada fila: paciente, búsqueda de médico principal y médico → **≈ 3N consultas encadenadas** | **1 consulta** (nombres ya en la cita) |
| Lista de N historiales | 1 consulta + por cada fila: médico, paciente y cita → **≈ 3N consultas encadenadas** | **1 consulta** por historiales + 1 por citas del usuario |

Con 100 citas: de ~300 viajes de red secuenciales a 1.

## 8. Cómo se prueba

| Capa | Herramienta | Cantidad |
|---|---|---|
| Lógica de negocio y UI pura (dinero, fechas, citas, inactividad, campo de tarifa, horarios, penalizaciones, métricas) | Vitest + Testing Library | 92 |
| Reglas de seguridad (catálogo, agendar, máquina de estados, penalizaciones, historias/adendas, usuarios; adversariales) | Emulador de Firestore + `rules-unit-testing` | 118 |
| Flujos completos en navegador (móvil, carrera de reservas, cambio de tarifa en vivo, XSS, impresión, inactividad con reloj simulado) | Playwright | 1 guion, 30 escenarios (también con la hora local simulada) |
| Calidad de las pruebas de reglas | *Mutation testing* manual: 18 reglas rotas a propósito, las 18 detectadas | n/a |
| Accesibilidad | axe-core (revisión puntual) | 0 violaciones en 28 vistas |
