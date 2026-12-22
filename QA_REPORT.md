# Informe QA: Vida Plena

Revisión de lo implementado (fases 0 a 4 del [plan](PLAN_DE_MEJORAS.md)) contra criterios de aceptación definidos de antemano. Incluye una **segunda ronda** (sección 3b) centrada en reglas de negocio, experiencia de usuario y cada rol, y una **tercera ronda** (sección 3c) que audita la demo pública con botones de acceso rápido; el recorrido pantalla por pantalla está en [`docs/UX_REVIEW.md`](docs/UX_REVIEW.md).
Método: pruebas adversariales (intentar vulnerar el sistema) escritas **antes** de corregir, ejecución en navegador real contra emuladores de Firebase, auditoría de dependencias, verificación de CSP con el build de producción y revisión automática de accesibilidad.

## 1. Resultado ejecutivo

| Indicador | Resultado |
|---|---|
| Formato (Prettier) | ✅ |
| Pruebas unitarias (lógica de negocio y componentes) | 92 / 92 ✅ |
| Pruebas de reglas de seguridad (emulador) | 118 / 118 ✅ (incluye la suite adversarial, 36 de reglas de negocio y 20 de la demo pública) |
| Pruebas de mutación de reglas (manual) | 18 / 18 mutaciones detectadas ✅ (7 de la primera ronda y 11 de la tercera) |
| Prueba E2E en navegador (30 escenarios, incluye móvil, inactividad y la demo pública) | ✅ (`npm run test:e2e`), también con la hora local simulada en 00:xx, 02:xx, 12:xx, 21:xx y 23:xx |
| Lint + TypeScript estricto + build | ✅ |
| `npm audit` (dependencias de producción) | 0 vulnerabilidades ✅ |
| Accesibilidad automática (axe-core, WCAG 2.1 A/AA) | 0 violaciones en 28 vistas ✅ (todas las pantallas por rol, diálogos, errores de validación y móvil) |
| CSP con el build de producción | 0 violaciones ✅ |

**La revisión encontró 11 brechas reales en las reglas de seguridad de la primera versión** (se demostraron con 17 pruebas que fallaban, y quedaron corregidas), más 8 defectos de interfaz, dependencias y configuración (sección 3). **La segunda ronda encontró otras 12 brechas de reglas de negocio** (sección 3b), todas cerradas con pruebas, además de decenas de mejoras de interfaz. **La tercera ronda** (sección 3c) encontró 9 hallazgos más, uno de ellos de severidad alta en la demo pública, ya corregidos.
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
| Auditoría (quién cambió qué y cuándo) | 🟡 | Penalizaciones (`creadaPor`, `resueltaPor`, `resueltaEn`), tarifas (`tarifaAnterior`, `actualizadaEn`) y adendas llevan firma. Falta un registro de auditoría central |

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
| Penalización por cancelación tardía (<24 h, 20 %) e inasistencia (50 %) | 🟡 | Cálculo probado, hora de cancelación del servidor y tope del 50 % en reglas. Es **semiautomática**: recepción la aplica con confirmación. Sin Cloud Function, no se penaliza sola |
| La clínica no penaliza al paciente cuando ella cancela | ✅ | Campo `canceladaPor` + regla |
| Historia clínica (crear, leer, inmutable, una por cita, adendas) | ✅ | Pruebas `QA-04` y `QA-12`; el admin no la lee |
| Exportar historia a PDF | ✅ | Impresión del navegador con hoja de estilos de impresión (verificado en E2E que se oculta la navegación) |
| Recordatorios por correo | ❌ | Pendiente (requiere Cloud Functions) |
| Dashboard de métricas | ✅ | KPIs, tasas y gráficos por estado/especialidad/médico; cálculos puros con 12 pruebas |

### Fase 4: Calidad y experiencia
| Criterio | Estado | Evidencia / nota |
|---|---|---|
| Componentes, sin `alert`/`prompt`/`confirm` | ✅ | Mensajes en pantalla y diálogo accesible (`<dialog>`) |
| Accesibilidad AA | 🟡 | axe-core: 0 violaciones en 28 vistas (repetida en la tercera ronda con la interfaz actual: encontró 3 violaciones nuevas, ya corregidas). Enlace de salto, títulos por página, foco en diálogos. Sin auditoría manual ni prueba con lector de pantalla |
| Responsive | ✅ | Verificado a 390 px (sin desbordamiento; tablas como tarjetas) y comprobado en la E2E |
| Pruebas unitarias + E2E + CI | 🟡 | CI en GitHub Actions (formato, lint, tipos, unitarias, reglas y build). La E2E aún no corre en CI |

### Fase 5: Despliegue
| Criterio | Estado | Nota |
|---|---|---|
| Firebase Hosting y demo pública | ✅ | <https://vida-plena-demo.web.app> (plan Spark) |
| Caso de estudio en el README | 🟡 | Texto y enlace a la demo listos; faltan métricas de rendimiento medidas |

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

## 3b. Segunda ronda: reglas de negocio, interfaz y cada rol

Método: para cada pantalla y rol se preguntó «¿qué pasa si…?» y se decidió qué regla debería existir y **dónde** (reglas del servidor, interfaz o ambas). Las brechas de servidor se demostraron primero con pruebas (`tests/rules.negocio.test.ts`, QA-08 a QA-13) y luego se corrigieron; cada regla nueva se verificó además rompiéndola a propósito (mutation testing).

| # | Sev. | Hallazgo | Corrección |
|---|---|---|---|
| 22 | Alta | Se podía agendar con un médico de una especialidad **cobrando la tarifa de otra más barata** | La regla exige `users[médico].especialidadId == especialidadId` |
| 23 | Alta | Se podía **resucitar** una cita cancelada, o reabrir una realizada | Máquina de estados: los estados finales no cambian |
| 24 | Alta | El personal podía marcar «realizada» sin historia clínica | Solo el médico, y con la historia creada en el mismo lote |
| 25 | Alta | El **admin podía leer historias clínicas** de todos los pacientes | Solo el paciente y su médico las leen |
| 26 | Media | El **personal** podía borrar cualquier reserva (liberar el horario de una cita vigente, dejándola sin bloqueo) | Para todos, la reserva solo se borra si su cita queda `cancelada` en el mismo lote |
| 27 | Media | Se podían crear especialidades con tarifa 0, negativa, decimal o absurda, y borrarlas | `validEsp`: entero entre $1.000 y $10.000.000; `delete` prohibido; se desactivan |
| 28 | Media | Se podía agendar en especialidades desactivadas | La regla exige `activa` (ausente = activa, para datos previos) |
| 29 | Media | Penalizaciones: monto decimal, sin firma, sobre citas que no las admiten, o por más del 50 % | Tipo entero, `creadaPor == uid`, solo `cancelada` por paciente o `no_asistio`, tope 50 % y resolución única firmada |
| 30 | Media | El admin podía asignar roles inventados o campos arbitrarios en un usuario | Lista blanca de roles y de claves |
| 31 | Media | Se podían escribir historias/adendas con campos extra o editar adendas | Claves estrictas; adendas inmutables y solo del médico de la historia |
| 32 | Baja | Al registrarse no quedaba constancia del consentimiento | `consentimientoEn == request.time` obligatorio |
| 33 | Baja | El cargo por inasistencia calculado con `Math.round` podía superar el 50 % por un peso en montos impares | `Math.floor`, con prueba |

**Experiencia de usuario** (detalle en [`docs/UX_REVIEW.md`](docs/UX_REVIEW.md)): tarifa con separador de miles al escribir y edición de especialidades (el caso que motivó la revisión); diálogos de confirmación con consecuencias antes de acciones irreversibles; la tarifa se vuelve a leer antes de cobrar (si cambió, se avisa); estados vacíos, carga y error en todas las listas; filtros y búsqueda sin tildes; validación en línea; foco y teclado en diálogos; cierre de sesión por inactividad; política de privacidad pública; diseño móvil revisado con capturas.

## 3c. Tercera ronda: auditoría de la demo pública

Método: se revisó como QA independiente lo implementado para la demo con botones «Entrar como…» (PR #3), con la hipótesis de que **cada afirmación de seguridad es falsa hasta demostrar lo contrario**: repositorio e historial en busca de secretos, paquete de producción compilado con y sin variables de demo, ataques directos a la API de Firestore con las claves públicas, mutación de cada regla nueva, accesibilidad con axe en todas las pantallas y la E2E con distintas horas del día simuladas.

| # | Sev. | Hallazgo | Corrección |
| --- | --- | --- | --- |
| 34 | **Alta** | Los límites de la cuenta de administrador demo eran **solo de interfaz**. Con la clave pública (que va en el JavaScript) y la `apiKey`, cualquiera podía llamar a Firestore sin pasar por la web y **desactivar al administrador real** (dejar al dueño fuera), promover cuentas, desactivar especialidades o borrar agendas. Se demostró con 20 pruebas, de las que **11 fallan** con las reglas originales (8 reproducen ataques que funcionaban; las otras 3 prueban la marca nueva) | Campo `demo: true` en `users/{uid}`, que solo un administrador real escribe (casilla «Demo» en Administración → Usuarios); las reglas definen `isDemo()` y `adminReal()` y se las exigen al administrador en `users`, `disponibilidad` y `especialidades.activa`. Nadie puede asignarse `demo` al registrarse ni cambiarlo en su propio perfil. 118 / 118 pruebas de reglas y 11 / 11 mutaciones detectadas |
| 35 | Media | Si el inicio de sesión demo era correcto pero el perfil estaba bloqueado o inactivo, los botones **quedaban deshabilitados para siempre** (el estado «ocupado» no se reiniciaba) | `finally` en `entrarDemo`; prueba de regresión que falla si se quita (verificado por mutación) |
| 36 | Media | Los datos de quienes se registran en la demo (nombre, correo, teléfono, citas) los puede ver cualquiera que entre con la cuenta demo de recepción o administración | Aviso en el registro («usa un nombre ficticio») y en la política de privacidad. Riesgo residual **R14** |
| 37 | Baja | El paquete de producción llevaba literales del emulador (`demo1234`, `@demo.co`) aunque no hubiera cuentas demo | Los valores salen de `.env.emulator`; el código no trae credenciales. Verificado compilando con y sin variables |
| 38 | Baja | `tsconfig.tsbuildinfo` (archivo generado) estaba versionado y bloqueaba `git pull` en otras máquinas | Sacado del repositorio (`.gitignore` ya lo cubría). *Error mío: lo había dejado versionado en un commit anterior y lo detecté en esta auditoría* |
| 39 | Baja | Tres violaciones de accesibilidad que la revisión anterior (6 vistas, interfaz antigua) no podía ver: el nombre accesible del botón de día no contenía su texto visible, el de «Quitar día» tampoco, y la lista de errores de especialidades tenía `role="alert"` sobre el `<ul>` (los `<li>` perdían su semántica) | Corregidas; axe en 28 vistas: 0 |
| 40 | Baja | La E2E dependía de la hora del día: entre las 00:00 y las 00:35 fallaba el paso «franja que ya terminó hoy». Es el segundo fallo de este tipo (el primero estaba en los datos de prueba y se corrigió en el PR #2) | Paso condicionado a la hora; se repite la E2E completa simulando 5 horas locales distintas |
| 41 | Baja | Cualquier visitante podía **cambiar el nombre y el teléfono** de una cuenta demo compartida (el nombre sale en la barra superior, en las listas y en las citas nuevas de todos los demás visitantes): un grafiti visible para quien evalúe el proyecto | La regla de edición del propio perfil exige `!isDemo()`; «Mi perfil» muestra los datos de las cuentas demo en solo lectura. 2 pruebas de reglas (mutación detectada) y 2 unitarias (mutación detectada) |
| 42 | Media | **Una cuenta demo compartida se puede inutilizar desde fuera de Firestore**: con la clave pública, cualquiera puede **cambiar la contraseña o borrar la cuenta** con la API de Firebase Auth (se comprobó en el emulador: 200 en ambos casos; en producción, la API es la misma). Los límites de contraseña de la pantalla son solo cortesía. **Las reglas de Firestore no gobiernan Firebase Auth** y en el plan gratuito no hay funciones que lo bloqueen | No tiene corrección posible en Spark. **Detección**: `npm run verificar:demo` falla con un mensaje que explica la causa. **Recuperación documentada** en la guía (sección 8.3): restablecer la clave, o volver a registrar la cuenta y repetir roles y marca. Riesgo residual **R17** |

**Afirmaciones que no se sostuvieron.** Dos afirmaciones mías anteriores eran inexactas y se corrigen aquí: (1) que lo peor que podía hacer un visitante con conocimientos técnicos «es lo que haría cualquier administrador» (no es cierto: podía dejar fuera al dueño, hallazgo 34); (2) que «la demo no tiene datos reales» (los tiene si alguien se registra con los suyos, y los ve el personal demo, hallazgo 36).

**Herramientas nuevas.** `npm run verificar:demo` ([`scripts/verificar-demo.mjs`](scripts/verificar-demo.mjs)) comprueba contra Firebase real, sin modificar datos, que las cuentas demo existen, están verificadas, con el rol y la marca correctos, que el administrador demo recibe `403` donde debe, y que el médico y el paciente están en condiciones de usarse. También corre dentro de la E2E. Se probó rompiendo las reglas a propósito: falla en ambos controles. Guía de operación: [`docs/GUIA_PUESTA_EN_MARCHA.md`](docs/GUIA_PUESTA_EN_MARCHA.md).

## 4. Riesgos y brechas abiertas

| # | Sev. | Riesgo | Recomendación |
|---|---|---|---|
| R1 | **Alta (acción tuya)** | El proyecto Firebase **antiguo** (`citas-medicas-de-una-clinica`) tuvo su configuración publicada en GitHub, y no sabemos qué reglas tiene su Firestore. El historial de git conserva esos valores | Abre su consola: si las reglas son abiertas, ciérralas (`allow read, write: if false`) o elimina el proyecto. Restringe o rota la apiKey |
| R2 | ~~Media~~ **Cerrado** | Auto-registro sin verificación de correo | Resuelto: las reglas exigen `email_verified` para reservar. Sigue abierto el abuso con correos desechables verificados (ver R3) |
| R3 | Media | **Sin App Check ni límites de uso en el servidor.** El tope de 3 citas vigentes y el choque de horarios del paciente se validan solo en la interfaz: un cliente manipulado podría reservar muchos horarios | Activar App Check y limitar citas activas por paciente (Cloud Function o plan Blaze) |
| R4 | Media | Las reglas no impiden reservar horarios **pasados** ni crear disponibilidad en el pasado (la interfaz sí los oculta) | Validar contra `request.time` o limpiar disponibilidad vencida con una función |
| R5 | Baja | `pacienteNombre` y `medicoNombre` los envía el cliente: un paciente podría poner un nombre falso en su cita | Cloud Function que los rellene desde `users` |
| R6 | Baja | Las reservas son legibles por cualquier usuario autenticado (necesario para ver horarios ocupados). Expone el UID (opaco) de quien reservó, sin datos personales | Mover a un documento solo con "horarios ocupados" |
| R7 | Baja | El monto de la penalización (20 % / 50 %) lo calcula el navegador de recepción; las reglas exigen que sea entero, positivo, firmado y no pase del 50 % de la cita | Cloud Function con la regla exacta |
| R8 | Baja | Fechas y horas son texto en hora local (Colombia, UTC-5). Si se usa en otra zona horaria, los cálculos de 24 h se desvían | Guardar `Timestamp` UTC y la zona de la clínica |
| R9 | Info | Las reglas solo se probaron en el **emulador**. Los índices de Firestore y la CSP en Hosting no se verificaron en un proyecto real | Primer despliegue en un proyecto de pruebas y repetir E2E |
| R10 | Info | 8 vulnerabilidades en dependencias **de desarrollo** (`firebase-tools`); no se publican con la app | Actualizar cuando `firebase-tools` y `rules-unit-testing` soporten Firebase 13 |
| R12 | Baja | Quitar días o franjas con citas reservadas, «atender solo desde el día de la cita» y «no asistió solo tras la hora» se controlan en la interfaz, no en reglas | Comparar contra `request.time` con zona horaria de la clínica (ver R8) |
| R13 | Info | Alta de personal: se registra como paciente y el admin le cambia el rol (no hay alta directa) | Segunda instancia de Firebase Auth en el cliente o Cloud Function |
| R14 | Media | **Datos de quienes se registran en la demo pública, visibles para las cuentas demo de recepción y administración**, cuyas claves son públicas (y esas cuentas pueden cancelar sus citas o registrar penalizaciones). Las reglas no separan datos «reales» de «de demostración» sin marcar cada documento | Aviso en registro y privacidad (aplicado). Mejora futura: marcar con `demo` los usuarios y citas de demostración y limitar la lectura del personal demo a ellos (cambia consultas en varias pantallas) |
| R15 | Baja | Estado compartido de la demo: el paciente demo tiene tope de 3 citas vigentes (solo en la interfaz), los horarios se consumen y la agenda del médico demo caduca (máximo 12 semanas). Además, el **texto libre** (diagnósticos y adendas, nombres y tarifas de especialidades, datos de las citas) puede ensuciarse o vandalizarse; las historias clínicas son inmutables, así que se limpian desde la consola de Firebase | Mantenimiento semanal con `npm run verificar:demo`, que avisa de ambos casos. Mejora futura: botón «reiniciar demo» |
| R16 | Baja | El formulario «¿Olvidaste tu contraseña?» puede enviar correos de restablecimiento al Gmail exclusivo de la demo (molestia, no vulnerabilidad). Con las claves públicas también se puede gastar la cuota diaria gratuita (servicio detenido hasta el día siguiente; sin cobros por ser plan Spark) | Gmail exclusivo; ver R3 (App Check) |
| R17 | Media | **Disponibilidad de la demo**: quien tenga la clave pública puede cambiar la contraseña o borrar una cuenta demo con la API de Firebase Auth (hallazgo 42), dejando fuera a los demás visitantes hasta que el dueño la restablezca. No afecta a datos ni a otras cuentas | Detección con `npm run verificar:demo`; recuperación en 5 minutos (guía, sección 8.3). Solución de fondo: funciones de bloqueo (Identity Platform, plan Blaze) o cuentas efímeras por visitante (autenticación anónima con datos de ejemplo) |
| R11 | Info | Datos de salud: aunque la demo es sintética, usarla con pacientes reales exige revisión legal (Ley 1581 de 2012 y normativa de historia clínica) | Revisión jurídica antes de cualquier uso real |

## 5. Cómo reproducir esta revisión

```bash
npm run test:all        # formato + lint + tipos + unitarias + pruebas de reglas
npm run test:e2e        # E2E: levanta emuladores, datos y servidor, y corre el navegador
npm run verificar:demo  # contra Firebase real: cuentas demo, reglas desplegadas y agenda (lee .env.local)

# Para verlo a mano:
npm run demo                           # emuladores (terminal 1)
npm run seed && npm run dev:emu        # datos + app (terminal 2)
```
