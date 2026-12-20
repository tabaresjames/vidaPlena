# Informe QA: Vida Plena

Revisión de lo implementado (fases 0, 1 y parte de 3 del [plan](PLAN_DE_MEJORAS.md)) contra criterios de aceptación definidos de antemano.
Método: pruebas adversariales (intentar vulnerar el sistema) escritas **antes** de corregir, ejecución en navegador real contra emuladores de Firebase, auditoría de dependencias, verificación de CSP con el build de producción y revisión automática de accesibilidad.

## 1. Resultado ejecutivo

| Indicador | Resultado |
|---|---|
| Formato (Prettier) | ✅ |
| Pruebas unitarias (lógica de negocio) | 29 / 29 ✅ |
| Pruebas de reglas de seguridad (emulador) | 58 / 58 ✅ (29 pertenecen a la suite adversarial) |
| Prueba E2E en navegador (13 escenarios, incluye móvil) | ✅ (`npm run test:e2e`) |
| Lint + TypeScript estricto + build | ✅ |
| `npm audit` (dependencias de producción) | 0 vulnerabilidades ✅ |
| Accesibilidad automática (axe-core, WCAG 2.1 AA) | 0 violaciones en 6 vistas ✅ |
| CSP con el build de producción | 0 violaciones ✅ |

**La revisión encontró 11 brechas reales en las reglas de seguridad de la primera versión** (se demostraron con 17 pruebas que fallaban, y quedaron corregidas), más 8 defectos de interfaz, dependencias y configuración. Los detalles están en la sección 3.
Hay criterios que **no se cumplen todavía** (sección 2) y riesgos abiertos (sección 4).

## 2. Criterios de aceptación por fase

Leyenda: ✅ cumple · 🟡 parcial · ❌ no implementado

### Fase 0: Base profesional
| Criterio | Estado | Evidencia / nota |
|---|---|---|
| Vite + TypeScript estricto + ESLint | ✅ | `npm run lint`, `npm run typecheck` |
| Prettier / EditorConfig | ✅ | `npm run format:check` (también en CI) |
| Una sola configuración de Firebase por variables de entorno | ✅ | `src/lib/firebase.ts`, `.env.example` |
| Referencias rotas y typos corregidos | ✅ | El código viejo queda en `legacy/` tal cual (con sus fallos) como referencia |
| README real, bilingüe, con cómo correrlo | ✅ | Capturas añadidas; falta el enlace a la demo pública |

### Fase 1: Seguridad y autenticación
| Criterio | Estado | Evidencia / nota |
|---|---|---|
| Autenticación y 4 roles | ✅ | Roles en el documento `users` (no *custom claims*: no requiere Cloud Functions ni plan de pago) |
| Reglas por rol con pruebas automatizadas | ✅ | 52 pruebas; rol, propiedad, forma de datos, precio, horario y transiciones |
| El paciente solo ve lo suyo; historiales protegidos | ✅ | Pruebas `Historias clínicas` y `QA-03/04` |
| Protección contra XSS | ✅ | React escapa por defecto; E2E inyecta `<img onerror>` y verifica que no se crea |
| CSP y cabeceras | 🟡 | Verificado con el build de producción en un servidor local con la misma CSP. **No verificado en Firebase Hosting real** (aún no desplegado). SRI no aplica: ya no hay scripts de CDN |
| Verificación de correo para reservar | ✅ | Reglas exigen `email_verified`; pantalla de verificación; E2E verifica el flujo completo (en el emulador el enlace se toma de su API) |
| Borrado lógico | ✅ | Ninguna colección permite `delete`; los usuarios se desactivan |
| Auditoría (quién cambió qué y cuándo) | ❌ | Solo hay `creadaEn`/`canceladaEn`. Pendiente un registro de auditoría |

### Fase 2: Datos y rendimiento
| Criterio | Estado | Evidencia / nota |
|---|---|---|
| Esquema limpio (IDs de Firestore, estados como enumeración) | ✅ | Estados validados por las reglas |
| Eliminar consultas N+1 | ✅ | Una consulta por pantalla; nombres desnormalizados en la cita |
| Mantener sincronizados los nombres desnormalizados | ❌ | Si cambia el nombre de un usuario, las citas viejas no se actualizan (haría falta una Cloud Function) |
| Datos de prueba reproducibles | ✅ | `npm run seed` (sintéticos) |
| Métricas de rendimiento antes/después | ❌ | No se midieron |
| Migración de datos del proyecto antiguo | ❌ | No aplica: se parte de un proyecto nuevo con datos sintéticos |

### Fase 3: Funcionalidad de negocio
| Criterio | Estado | Evidencia / nota |
|---|---|---|
| Agendar sin doble reserva | ✅ | Reserva con ID determinista + reglas. E2E: dos pacientes pulsan el mismo horario a la vez y **solo uno** lo consigue |
| El precio no lo decide el cliente | ✅ | La regla compara el monto con la tarifa de la especialidad |
| Solo se agenda en horarios que el médico ofrece | ✅ | Las reglas consultan la disponibilidad |
| Disponibilidad recurrente, bloqueos y vacaciones | 🟡 | ✅ Repetición semanal (hasta 12 semanas), validación de solapes y quitar días (con guarda si hay citas). ❌ Vacaciones por rango: se quitan día a día |
| Penalización por cancelación tardía (<24 h, 20 %) | 🟡 | Cálculo probado y hora de cancelación del servidor. Es **semiautomática**: recepción la aplica con un clic. Sin Cloud Function, no se penaliza sola ni las inasistencias |
| La clínica no penaliza al paciente cuando ella cancela | ✅ | Campo `canceladaPor` + regla |
| Historia clínica (crear, leer, inmutable, una por cita) | ✅ | Pruebas `QA-04` |
| Exportar historia a PDF | ✅ | Impresión del navegador con hoja de estilos de impresión (verificado en E2E que se oculta la navegación) |
| Recordatorios por correo | ❌ | Pendiente (requiere Cloud Functions) |
| Dashboard de métricas | ✅ | KPIs, tasas y gráficos por estado/especialidad/médico; cálculos puros con 12 pruebas |

### Fase 4: Calidad y experiencia
| Criterio | Estado | Evidencia / nota |
|---|---|---|
| Componentes, sin `alert`/`prompt`/`confirm` | ✅ | Mensajes en pantalla y diálogo accesible (`<dialog>`) |
| Accesibilidad AA | 🟡 | axe-core: 0 violaciones en 6 vistas. Sin auditoría manual ni prueba con lector de pantalla |
| Responsive | ✅ | Verificado a 390 px (sin desbordamiento; tablas como tarjetas) y comprobado en la E2E |
| Pruebas unitarias + E2E + CI | 🟡 | CI en GitHub Actions **ejecutado con éxito** (lint, tipos, unitarias, 52 de reglas y build). La E2E aún no corre en CI |

### Fase 5: Despliegue
| Criterio | Estado | Nota |
|---|---|---|
| Firebase Hosting y demo pública | ❌ | Requiere el proyecto de Firebase (lo crea la persona dueña de la cuenta) |
| Caso de estudio en el README | 🟡 | Texto listo; faltan métricas y el enlace a la demo |

## 3. Hallazgos corregidos durante la revisión

Los hallazgos 1 a 11 son brechas de las reglas de seguridad: se **demostraron con pruebas que fallaban antes de la corrección** (`tests/rules.qa.test.ts`). Los hallazgos 12 a 19 se detectaron con la prueba E2E, la revisión visual, la auditoría de dependencias o la lectura del código.

| # | Sev. | Hallazgo | Corrección |
|---|---|---|---|
| 1 | Alta | El paciente podía crear una cita con **monto 0** (o cualquiera) | La regla exige monto = tarifa de la especialidad |
| 2 | Alta | Se podía agendar fuera del horario del médico, en días sin agenda o con un "médico" que no lo es | Las reglas validan horario y rol del médico |
| 3 | Alta | Se podía crear una cita **sin reserva**, saltándose el control de doble reserva | Cita y reserva deben nacer en el mismo lote y apuntarse mutuamente |
| 4 | Alta | El personal podía cambiar monto, paciente o médico de una cita existente | Solo se permite cambiar estado y metadatos de cancelación |
| 5 | Alta | El paciente podía **cancelar una cita ya realizada** | Solo se cancelan citas pendientes o confirmadas |
| 6 | Media | El paciente podía liberar su horario sin cancelar la cita | La reserva solo se borra si la cita queda cancelada en el mismo lote |
| 7 | Alta | Un médico podía crear historias para citas o pacientes ajenos, o duplicadas | La historia usa el ID de la cita y debe coincidir médico, paciente y estado |
| 8 | Media | Un médico podía leer datos personales de **todos** los pacientes | Los médicos ya no leen perfiles de pacientes |
| 9 | Media | Se podía penalizar una cita no cancelada, a otro paciente, por más del valor de la cita o más de una vez | Penalización con ID = cita, validada contra ella |
| 10 | Media | La clínica podía generar penalizaciones por cancelaciones hechas por ella misma | `canceladaPor` debe ser `paciente` |
| 11 | Media | Un admin podía quitarse el rol o desactivarse (auto-bloqueo) | Bloqueado en reglas y en la interfaz |
| 12 | Media | Recepción agendaba citas **a su propio nombre** | Selector de paciente para el personal |
| 13 | Media | Un usuario desactivado hacía login y quedaba en pantalla sin mensaje | Mensaje claro y cierre de sesión |
| 14 | Media | Los pacientes no podían listar médicos (bug de reglas encontrado por la E2E) | Directorio de médicos activos |
| 15 | Baja | Tabla de citas desalineada (`display:flex` sobre un `td`) | Corregido |
| 16 | Baja | Penalizaciones mostraba un ID interno en vez de la fecha de la cita | Corregido |
| 17 | Baja | Contraseña mínima de 6 caracteres | Subida a 8 |
| 18 | Media | `@grpc/grpc-js` vulnerable (solo Node; no va al navegador) | Resolución forzada a ≥ 1.14.7: producción en 0 vulnerabilidades |
| 20 | Baja | En móvil las acciones de la tabla de citas quedaban fuera de pantalla | Tablas como tarjetas apiladas en pantallas angostas |
| 21 | Baja | En móvil las barras del dashboard eran ilegibles | Barras a todo el ancho |
| 19 | Info | La configuración real del proyecto Firebase antiguo estaba en `legacy/` | Sustituida por marcadores `REDACTED_*` (el historial de git la conserva; ver riesgo R1) |

## 4. Riesgos y brechas abiertas

| # | Sev. | Riesgo | Recomendación |
|---|---|---|---|
| R1 | **Alta (acción tuya)** | El proyecto Firebase **antiguo** (`citas-medicas-de-una-clinica`) tuvo su configuración publicada en GitHub, y no sabemos qué reglas tiene su Firestore. El historial de git conserva esos valores | Abre su consola: si las reglas son abiertas, ciérralas (`allow read, write: if false`) o elimina el proyecto. Restringe o rota la apiKey |
| R2 | ~~Media~~ **Cerrado** | Auto-registro sin verificación de correo | Resuelto: las reglas exigen `email_verified` para reservar. Sigue abierto el abuso con correos desechables verificados (ver R3) |
| R3 | Media | **Sin App Check ni límites de uso.** Un paciente podría reservar todos los horarios de un médico, o automatizar registros | Activar App Check y limitar citas activas por paciente (Cloud Function) |
| R4 | Media | Las reglas no impiden reservar horarios **pasados** ni crear disponibilidad en el pasado (la interfaz sí los oculta) | Validar contra `request.time` o limpiar disponibilidad vencida con una función |
| R5 | Baja | `pacienteNombre` y `medicoNombre` los envía el cliente: un paciente podría poner un nombre falso en su cita | Cloud Function que los rellene desde `users` |
| R6 | Baja | Las reservas son legibles por cualquier usuario autenticado (necesario para ver horarios ocupados). Expone el UID (opaco) de quien reservó, sin datos personales | Mover a un documento solo con "horarios ocupados" |
| R7 | Baja | El monto de la penalización (20 %) lo calcula el navegador de recepción; las reglas solo exigen que no pase del valor de la cita | Cloud Function con la regla exacta |
| R8 | Baja | Fechas y horas son texto en hora local (Colombia, UTC-5). Si se usa en otra zona horaria, los cálculos de 24 h se desvían | Guardar `Timestamp` UTC y la zona de la clínica |
| R9 | Info | Las reglas solo se probaron en el **emulador**. Los índices de Firestore y la CSP en Hosting no se verificaron en un proyecto real | Primer despliegue en un proyecto de pruebas y repetir E2E |
| R10 | Info | 8 vulnerabilidades en dependencias **de desarrollo** (`firebase-tools`); no se publican con la app | Actualizar cuando `firebase-tools` y `rules-unit-testing` soporten Firebase 13 |
| R11 | Info | Datos de salud: aunque la demo es sintética, usarla con pacientes reales exige revisión legal (Ley 1581 de 2012 y normativa de historia clínica) | Revisión jurídica antes de cualquier uso real |

## 5. Cómo reproducir esta revisión

```bash
npm run test:all    # formato + lint + tipos + unitarias + pruebas de reglas
npm run test:e2e    # E2E: levanta emuladores, datos y servidor, y corre el navegador

# Para verlo a mano:
npm run demo                           # emuladores (terminal 1)
npm run seed && npm run dev:emu        # datos + app (terminal 2)
```
