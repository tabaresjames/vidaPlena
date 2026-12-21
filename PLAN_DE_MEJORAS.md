# Vida Plena: diagnóstico y plan de mejora

Objetivo: convertir el proyecto académico en una pieza de portafolio que muestre
**resolución de problemas reales**, buenas prácticas y capacidad de escalar.

## Estado de avance (actualizado)

| Fase | Estado | Pendiente |
|---|---|---|
| 0. Base profesional | ✅ Completa | n/a |
| 1. Seguridad y autenticación | ✅ Completa; 2.ª ronda de reglas de negocio cerrada (máquina de estados, tarifas, historias, penalizaciones) | Registro de auditoría central y App Check |
| 2. Modelo de datos y rendimiento | ✅ Completa salvo sincronización de nombres | Cloud Function que mantenga los nombres desnormalizados; medición real de rendimiento |
| 3. Funcionalidad de negocio | ✅ Completa en plan gratuito (agendar con resumen, agenda semanal, edición de especialidades/tarifas, usuarios, inasistencias, penalizaciones, historia + adendas + PDF, métricas, cancelación por el médico) | Recordatorios por correo y penalización 100 % automática (Cloud Functions, plan Blaze); vacaciones por rango; límites de citas en servidor |
| 4. Calidad y experiencia | ✅ Completa (rediseño visual, validaciones, estados vacíos/errores, confirmaciones, móvil, 80 unitarias, 98 de reglas, E2E de ~35 escenarios) | Auditoría manual de accesibilidad con lector de pantalla; E2E en CI |
| 5. Despliegue y portafolio | ✅ Demo en <https://vida-plena-demo.web.app> (Spark, sin tarjeta) | Datos de demostración completos (especialidades, agendas), GIF/capturas actualizadas |

Detalle criterio por criterio en [`QA_REPORT.md`](QA_REPORT.md). Recorrido por pantalla y rol («¿qué pasa si…?», regla asociada y brechas conocidas) en [`docs/UX_REVIEW.md`](docs/UX_REVIEW.md).

## 1. Diagnóstico

### 1.1 Seguridad (crítico)

| # | Hallazgo | Dónde | Riesgo |
|---|----------|-------|--------|
| S1 | **No hay autenticación ni roles.** Cualquiera que abra la URL puede ver, crear, editar y borrar usuarios, citas, penalizaciones e historiales. | Todo el proyecto | Crítico |
| S2 | **Historiales médicos legibles por cualquiera.** `historial.html` descarga la colección completa (`HistorialesMedicos`) y no filtra por el `?id=` que recibe. | `historial.html` | Crítico (datos sensibles de salud) |
| S3 | **No hay `firestore.rules` en el repo.** La seguridad real depende de reglas que no se ven. Con apiKey pública y sin reglas estrictas, la base queda abierta desde fuera de la app. La apiKey de Firebase no es secreta, pero sin reglas no protege nada. | Repo | Crítico |
| S4 | **XSS.** Datos de Firestore se insertan con `innerHTML` y plantillas sin escapar (`nombre`, `motivo`, `diagnostico`, `receta`, etc.). Un `nombre` con `<img onerror=...>` ejecuta código. También hay `onclick="...('${id}')"` armados con datos. | `index.html`, `citas.html`, `penalizaciones.*`, `disponibilidad.js`, `historial.html` | Alto |
| S5 | Sin validación en servidor. Montos, estados y fechas se aceptan tal cual. Un cliente manipulado puede escribir cualquier cosa. | Todo | Alto |
| S6 | Borrado físico de usuarios y penalizaciones, sin auditoría. | `index.html`, `penalizaciones.js` | Medio |
| S7 | Sin CSP ni cabeceras de seguridad. Scripts de CDN sin `integrity` (SRI). | Todos los HTML | Medio |
| S8 | **Marco legal:** hay datos personales y de salud. En Colombia aplican la Ley 1581 de 2012 (habeas data) y la normativa de historia clínica. En un proyecto de portafolio basta con datos sintéticos y un aviso. Aun así, la documentación debe mostrar que lo tuviste en cuenta. | N/A | Medio |

### 1.2 Bugs y deficiencias técnicas

- **Archivos inexistentes referenciados:** `administracion.html` carga `usuarios.js` y `style.css`, que no existen. `penalizaciones.html` carga `js/penalizaciones.js`, y esa carpeta no existe.
- **Código duplicado:** la lógica de penalizaciones está en `penalizaciones.js` y otra vez, inline, en `penalizaciones.html`. La configuración de Firebase está copiada **6 veces**.
- **Tres versiones del SDK mezcladas:** 9.6.10 (compat), 9.22.0 y 9.23.0. Los `storageBucket` también son inconsistentes (`appspot.com` y `firebasestorage.app`).
- **Typo que rompe una función:** `citas.html` tiene `indow.location.href` (falta la `w`) en `verDetalleCita`.
- **Consultas N+1:** `citas.html` e `historial.html` hacen 2-3 lecturas a Firestore **por cada fila**, dentro de un `for`, de forma secuencial. Con 500 citas son más de 1500 lecturas y la pantalla tarda en cargar, además de costar dinero.
- **Modelo de datos inconsistente:** `id_medico` es un número (`Date.now()` o `parseInt`) en `disponibilidad`, pero los médicos son documentos de `Usuarios` con ID string. No se pueden relacionar. `cita_medicos.principal == 1` usa un número como booleano.
- **IDs con `Date.now()`** en lugar de los IDs de Firestore. Hay riesgo de colisión y no aportan nada.
- **Disponibilidad:** el campo se llama `dia_semana` pero guarda una fecha. No valida que `hora_fin > hora_inicio` ni que no se solapen horarios. La edición se hace con `prompt()`.
- **Especialidades:** solo se pueden crear (no editar ni borrar). `viewDoctorsBySpecialty` es un placeholder. Quedan restos de `[cite: 2]` en comentarios.
- **Penalizaciones:** sin validar `monto` (puede ser `NaN`). `usuario_penalizado` es texto libre, sin relación con un usuario real. No hay regla de negocio que genere penalizaciones.
- **El flujo central no existe:** ningún paciente puede **agendar** una cita. Solo se listan y se cambia su estado.
- **UX:** `alert`/`prompt`/`confirm` por todos lados. El splash de 4 s bloquea la pantalla. Los botones "Historial Citas" y "Disponibilidad" solo muestran un `alert`. No hay estados de carga ni de error, ni paginación. La accesibilidad es mínima.
- **Higiene del repo:** hay un archivo de texto en UTF-16 dentro de `.vscode/`. No hay `package.json`, linter, pruebas ni CI. El README es corto.

### 1.3 Lo que ya está bien (para contarlo en el portafolio)

- Dominio claro y con sentido (clínica, citas, médicos, especialidades, penalizaciones).
- Modelo de datos con relaciones (citas, médicos por cita, historiales).
- `.gitignore` ya previsto para credenciales.
- Firestore elegido como backend sin servidor.

## 2. Plan de acción por fases

Cada fase termina con algo **demostrable** y un commit/PR limpio. La historia del repo también es parte del portafolio.

### Fase 0: Base profesional (½ día)
- `package.json`, **Vite**, ESLint + Prettier, `.editorconfig`.
- Estructura `src/` con módulos, y un único `firebase.ts` de configuración (variables `VITE_*`).
- Corregir referencias rotas y el typo de `citas.html`. Eliminar duplicados.
- README real: problema, solución, capturas, cómo correrlo.
- *Por qué:* es la base de todo lo demás y elimina deuda inmediata.

### Fase 1: Seguridad y autenticación (la fase que más impresiona)
- **Firebase Authentication** (email/contraseña) y **roles con custom claims**: `admin`, `recepcion`, `medico`, `paciente`.
- **`firestore.rules`** por rol:
  - El paciente solo lee lo suyo.
  - El médico solo ve historiales de sus pacientes.
  - Solo admin gestiona usuarios.
- Escapar HTML (o renderizar con `textContent`/framework). Agregar CSP y SRI.
- Borrado lógico (`activo`, `eliminado_en`) y **auditoría** (quién cambió qué y cuándo).
- **Pruebas de las reglas** con Firebase Emulator (`@firebase/rules-unit-testing`).
- *Resultado demostrable:* "descubrí que la base estaba abierta, la cerré y lo demuestro con tests".

### Fase 2: Modelo de datos y rendimiento
- Redefinir el esquema: IDs de Firestore, referencias consistentes, estados como enumeración (`pendiente | confirmada | cancelada | realizada`), booleanos reales.
- Eliminar el N+1: **desnormalizar** nombres de paciente y médico en la cita (con Cloud Function que los mantenga), más consultas con `where`, `orderBy`, paginación e índices.
- Script de **migración** y de **datos de prueba** (seed sintético).
- *Resultado demostrable:* métrica de antes y después (lecturas por pantalla, tiempo de carga).

### Fase 3: Funcionalidad de negocio (el problema real que resuelve)
1. **Agendamiento de citas por el paciente:** elige especialidad, médico, ve huecos libres (según disponibilidad) y reserva. Una **transacción** de Firestore evita la doble reserva del mismo horario.
2. **Disponibilidad recurrente:** horarios semanales por médico, bloqueos y vacaciones, con validación de solapes.
3. **Política de penalizaciones automática:** una Cloud Function aplica un cargo si el paciente cancela con menos de N horas de antelación o no asiste.
4. **Recordatorios por correo** (24 h antes), con Cloud Functions programadas y la extensión *Trigger Email* o similar.
5. **Historia clínica:** el médico registra diagnóstico y receta al cerrar la cita. El paciente la consulta. Exportación a PDF.
6. **Dashboard con métricas:** citas por especialidad, tasa de cancelación, ingresos, ocupación por médico.

### Fase 4: Calidad y experiencia
- Migrar la UI a **componentes** (ver decisión abajo) y reemplazar `alert/prompt` por modales y toasts.
- Diseño responsive, **accesibilidad (WCAG AA)**, estados de carga y vacío, validación de formularios con mensajes claros.
- Pruebas unitarias (Vitest) y E2E (Playwright) del flujo "agendar → confirmar → atender".
- **CI con GitHub Actions:** lint, tests y build en cada push.

### Fase 5: Despliegue y portafolio
- **Firebase Hosting** con despliegue automático desde GitHub Actions (preview por PR).
- Demo pública con **usuarios de prueba por rol** (botón "entrar como médico/paciente/admin").
- README de caso de estudio: problema, decisiones, arquitectura (diagrama), seguridad, métricas, aprendizajes, capturas y GIF.
- Opcional: i18n es/en, PWA instalable.

### Ideas a futuro (para el discurso de "venderlo")
Multi-clínica (multi-tenant) con plan por suscripción, pagos en línea (Wompi/Stripe) para las tarifas y penalizaciones, telemedicina, integración con WhatsApp, y facturación electrónica.

## 3. Tecnologías propuestas

| Necesidad | Tecnología | Por qué |
|-----------|-----------|---------|
| Build | Vite | Estándar actual, rápido |
| Lenguaje | TypeScript | Tipado del modelo de datos, menos bugs |
| UI | React (o Vue/Svelte) | Es lo que más piden las empresas; componentes reutilizables |
| Backend | Firebase Auth, Firestore, Cloud Functions, Hosting | Lo que ya usas, ahora bien usado |
| Seguridad | Security Rules + custom claims + Emulator | Control de acceso real y probado |
| Pruebas | Vitest, Playwright, rules-unit-testing | Confianza al refactorizar |
| Calidad | ESLint, Prettier, Husky | Código consistente |
| CI/CD | GitHub Actions | Automatización visible en el repo |
| Gráficas | Chart.js o Recharts | Dashboard |

## 4. Orden recomendado

`Fase 0 → 1 → 2 → 3 (agendamiento y penalizaciones primero) → 4 → 5`.
Con Fase 0 y 1 el proyecto ya cuenta una buena historia de seguridad.
Con la 3 resuelve un problema real, y con la 5 queda listo para mostrar.

## 5. Decisiones pendientes

1. ¿React, Vue, Svelte o mantener JavaScript sin framework (solo módulos)? Recomiendo **React + TypeScript** por empleabilidad.
2. ¿Conservar el proyecto de Firebase actual o crear uno nuevo y limpio? Recomiendo uno nuevo para la demo, ya que el actual tiene la configuración pública y datos de origen desconocido.
3. ¿Español, o español e inglés? Para empresas internacionales, el README en inglés suma.
