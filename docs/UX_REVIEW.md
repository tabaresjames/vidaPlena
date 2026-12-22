# Revisión funcional y de experiencia de usuario (por pantalla y por rol)

Segunda ronda de mejoras de **Clínica Vida Plena**. Para cada pantalla se preguntó: *¿qué pasa si…?* y *¿qué regla debería existir?*,
mirándolo desde cada rol, y luego se implementó. Este documento es la matriz resultante: qué escenario se cubrió, qué regla de negocio lo
gobierna, **dónde se aplica** y **qué prueba lo protege**.

- **Reglas** = `firestore.rules` (el servidor: no se puede saltar desde el navegador). Pruebas en `tests/rules*.test.ts`.
- **UI** = la regla se aplica en la interfaz (ayuda a la persona, pero un usuario malicioso con la consola podría saltarla). Se dice explícitamente.
- **E2E** = `tests/e2e/flujo.mjs` (navegador real contra los emuladores).

## Decisiones de negocio asumidas

Son supuestos razonables para una clínica; están en constantes para cambiarlos en un solo sitio.

| Decisión | Valor | Dónde vive |
| --- | --- | --- |
| Cancelación sin costo hasta | 24 h antes | `src/lib/penalizaciones.ts` (`HORAS_MINIMAS_CANCELACION`) |
| Cancelación tardía | 20 % de la tarifa | `PORCENTAJE_PENALIZACION` |
| Inasistencia sin cancelar | 50 % de la tarifa (se redondea hacia abajo) | `PORCENTAJE_INASISTENCIA` |
| Tope absoluto de cualquier penalización | 50 % de la cita | `firestore.rules` (servidor) |
| Rango de una tarifa | $ 1.000 – $ 10.000.000 (avisa fuera de $ 20.000 – $ 1.000.000) | `src/lib/dinero.ts` + `firestore.rules` |
| Citas vigentes por paciente | máximo 3 (solo pacientes) | `src/lib/citas.ts` — **solo UI** |
| Cierre de sesión por inactividad | 30 min | `src/lib/inactividad.ts` |
| Duración de una cita | 30 min | `src/lib/slots.ts` |
| Quién lee la historia clínica | el paciente y su médico; **no** el administrador del sistema | `firestore.rules` |

## Transversal (todas las pantallas)

| Escenario | Regla / mejora | Dónde |
| --- | --- | --- |
| Doble clic en un botón (reserva, pago, penalización) | Un solo envío: los botones se bloquean mientras la acción está en curso | UI (`useAccion`) |
| Acción irreversible o con dinero de por medio | Siempre pide confirmación y explica las consecuencias antes | UI (`ConfirmDialog`) |
| La acción falla | Mensaje en español, sin códigos técnicos; los errores se anuncian como alerta (lectores de pantalla) | UI (`mensajeError`, `Aviso`) |
| Lista vacía | Estado vacío que explica qué falta y ofrece el siguiente paso | UI (`Vacio`) |
| Navegación con teclado / lector de pantalla | Enlace «Saltar al contenido», un `h1` por sección, título de pestaña por sección, foco visible | UI (`App.tsx`) |
| Persona deja el equipo abierto (recepción, consultorio) | La sesión se cierra a los 30 min sin actividad y lo dice (también si el equipo estuvo suspendido) | UI · unit + E2E |
| Fechas y horas | «lun, 5 ene 2026 · 2:30 p. m.» en lugar de `2026-01-05 14:30` | UI (`fechas.ts`) |
| Móvil (390 px) | Las tablas se apilan como tarjetas; sin desbordamiento horizontal | UI · E2E |
| Estados con color | Cada estado tiene texto además de color (no depende solo del color) | UI (`Badge`) |

## Acceso y registro (visitante / paciente nuevo)

| ¿Qué pasa si…? | Regla | Dónde | Prueba |
| --- | --- | --- | --- |
| Olvidé mi contraseña | «¿Olvidaste tu contraseña?» envía un enlace. La respuesta es idéntica exista o no el correo (no revela quién está registrado) | UI + Firebase Auth | E2E |
| Me equivoco al escribir la contraseña | Botón «Mostrar contraseña»; mínimo 8 caracteres con ayuda visible | UI | E2E |
| Intento registrarme sin aceptar el tratamiento de datos | No se crea la cuenta. El consentimiento se guarda con la hora del servidor | UI + **Reglas** (`consentimientoEn == request.time`) | E2E + rules |
| Escribo un teléfono inválido o gigante | 7–15 dígitos; máximo 20 caracteres | UI + **Reglas** | unit + rules |
| Me registro con el correo de otra persona | No puedo reservar hasta verificar el correo | **Reglas** (`email_verified`) | rules + E2E |
| Mi cuenta fue desactivada | Mensaje claro; sin acceso a citas, historias ni penalizaciones (tampoco a las propias) | UI + **Reglas** (`active()`) | E2E + rules |
| Necesito saber cómo tratan mis datos | Página pública `/privacidad` enlazada desde el registro | UI | E2E (enlace) |
| Quiero explorar la demo sin registrarme | «¿Solo quieres explorar?» con 4 botones «Entrar como…» (solo si hay cuentas demo configuradas); en el registro no se ofrecen | UI | E2E + unit |
| Me registro en la demo pública con mis datos reales | Aviso visible en el registro y en privacidad: las cuentas demo de recepción y administración pueden ver a quien se registra; usa un nombre ficticio | UI (ver brecha B8) | E2E + unit |

## Mi perfil (todos los roles)

| ¿Qué pasa si…? | Regla | Dónde | Prueba |
| --- | --- | --- | --- |
| Escribí mal mi nombre | Puedo corregirlo; las citas ya creadas conservan el nombre con el que se agendaron (se explica) | UI + Reglas (solo nombre/apellido/teléfono) | E2E + rules |
| Quiero cambiar mi contraseña | Pide la actual (reautenticación); mensaje específico si la actual es incorrecta; la nueva debe ser distinta | UI + Firebase Auth | E2E |
| Intento cambiarme el rol o el correo | Imposible: solo el administrador cambia el rol | **Reglas** | rules |
| Guardo sin haber cambiado nada | El botón está deshabilitado hasta que haya cambios | UI | — |
| Entro con una cuenta de demostración | Aparece un aviso «cuenta compartida»; no se puede cambiar la contraseña, el nombre ni el teléfono (los datos salen deshabilitados), porque la usan todos los visitantes | UI + **Reglas** (el nombre y el teléfono) | E2E + unit + rules |

## Agendar cita (paciente · recepción · administración)

| ¿Qué pasa si…? | Regla | Dónde | Prueba |
| --- | --- | --- | --- |
| Dos personas eligen el mismo horario a la vez | Solo una gana; la otra recibe «ese horario acaba de ser reservado» | **Reglas** (id determinista `medico_fecha_hora`) | rules + E2E |
| La tarifa cambió mientras tenía el resumen abierto | No se cobra el precio viejo: se relee la tarifa y se avisa «cambió de $X a $Y» | UI + **Reglas** (monto = tarifa vigente) | E2E + rules |
| La especialidad se desactivó mientras tanto | No se puede agendar; se avisa | UI + **Reglas** (`activa`) | rules |
| Elijo un médico de otra especialidad más barata | Imposible: el médico solo cobra la tarifa de **su** especialidad | **Reglas** | rules |
| No sé qué día tiene cupo | Se sugieren los próximos días con horarios libres (con cuántos hay) | UI | E2E |
| Ya tengo una cita a esa misma hora con otro médico | Se bloquea la confirmación y se dice con quién | UI (solo cliente; ver brechas) | unit |
| Tengo 3 citas vigentes | No puedo agendar una cuarta hasta que se atienda o cancele alguna | UI (solo cliente; ver brechas) | unit |
| Tengo penalizaciones pendientes | Se muestra el monto; **no** impide agendar (se cobra en recepción) | UI | — |
| Reservo y luego no sé qué sigue | Pantalla de éxito: «queda pendiente hasta que la clínica confirme», política de cancelación y botones «Ver mis citas» / «Agendar otra» | UI | E2E |
| Antes de confirmar quiero estar seguro | Resumen: especialidad, médico, fecha y hora, valor y política de cancelación | UI | E2E |
| Recepción agenda por un paciente | Búsqueda por nombre/correo (sin importar tildes); no deja reservar sin elegir paciente; el resumen nombra al paciente | UI | E2E |
| No hay especialidades/médicos activos | Estado vacío explicativo (no un formulario muerto) | UI | — |
| Reservo para el pasado | Los horarios pasados de hoy no se ofrecen | UI (y el calendario tiene `min`) | unit |

## Citas (todos los roles)

Vista por pestañas: **Próximas · Pasadas · Canceladas · Todas**, con contadores y búsqueda. Una cita de hoy cuya hora ya pasó sigue en
«Próximas» con la etiqueta **Por cerrar**, porque es justo cuando hay que atenderla o marcar la inasistencia.

Máquina de estados (servidor):

```
pendiente  ─► confirmada ─► realizada   (solo el médico, y solo junto con su historia clínica)
    │             ├───────► no_asistio
    └────► cancelada ◄─────┘
(realizada, no_asistio y cancelada son finales)
```

| Rol | ¿Qué pasa si…? | Regla | Dónde | Prueba |
| --- | --- | --- | --- | --- |
| Paciente | Cancelo con más de 24 h | Sin costo; el horario se libera | UI + Reglas | E2E |
| Paciente | Cancelo con menos de 24 h | Se advierte la penalización **antes** de confirmar | UI | E2E |
| Paciente | Intento cancelar una cita ya realizada o falsificar la hora de cancelación | Imposible | **Reglas** | rules |
| Paciente | Mi cita fue cancelada | Veo **quién** la canceló (paciente, médico o clínica) | UI | E2E |
| Recepción / admin | Cancelo una cita | La cancelación de la clínica **nunca** penaliza al paciente; se explica en el diálogo | **Reglas** | rules |
| Recepción / admin | El paciente no llegó | «No asistió» (solo cuando la hora ya empezó), con confirmación; después puedo evaluar la penalización (50 %) | UI + **Reglas** (transición `confirmada → no_asistio`) | E2E + rules |
| Recepción / admin | Quiero reabrir una cita cancelada | **Imposible**: dejaría una cita sin horario reservado (riesgo de doble reserva). Se agenda una nueva | **Reglas** | rules |
| Recepción / admin | Aplico una penalización dos veces | Una por cita (id = id de la cita) | **Reglas** | rules |
| Médico | Intento atender una cita de mañana | El botón «Atender» queda deshabilitado hasta el día de la cita | UI (solo cliente) | E2E |
| Médico | Me surge un imprevisto | Puedo **cancelar** mis citas: libera el horario, no penaliza al paciente y queda registrado como «cancelada por el médico» | **Reglas** | E2E + rules |
| Médico | Marco «realizada» sin historia clínica | Imposible: la cita solo pasa a realizada en el mismo lote que su historia | **Reglas** | rules |
| Médico | Toco una cita de otro médico | Imposible | **Reglas** | rules |
| Cualquiera | Hay citas que debieron cerrarse y siguen abiertas | Aviso «Por cerrar» con el conteo | UI | E2E |
| Nadie | Libera un horario «a mano» (sin cancelar la cita) | Imposible: ni personal ni admin | **Reglas** | rules |

## Mi disponibilidad (médico)

| ¿Qué pasa si…? | Regla | Dónde | Prueba |
| --- | --- | --- | --- |
| Trabajo lunes, miércoles y viernes | Repetición semanal con selección de días de la semana | UI | unit |
| Publico una franja que ya existe o se solapa | Se omite ese día y se informa cuáles | UI | E2E |
| Publico una franja de menos de 30 min o con el fin antes del inicio | Se rechaza con el motivo | UI | E2E |
| Publico una franja que ya terminó hoy | Se rechaza | UI | E2E |
| Publico 12 semanas y falla a la mitad | Todo o nada (un solo lote) | UI + Firestore (batch) | — |
| Quiero quitar un día con citas reservadas | Se bloquea y dice cuántas hay | UI (ver brechas) | E2E |
| Quiero quitar solo una franja de las dos del día | Se quita solo esa; si deja sin horario una cita reservada, se rechaza | UI | E2E |
| Quiero saber cómo va mi agenda | «3 de 8 horarios reservados» por día; los días pasados están ocultos (con opción de mostrarlos) | UI | — |

## Historia clínica (médico · paciente)

| ¿Qué pasa si…? | Regla | Dónde | Prueba |
| --- | --- | --- | --- |
| El médico se equivoca en un diagnóstico | La historia es **inmutable**; se corrige con una **adenda** (con fecha, inmutable, solo del médico tratante) | **Reglas** | E2E + rules |
| El administrador del sistema curiosea | No puede leer historias ni adendas (secreto profesional) | **Reglas** | rules |
| Otro médico o paciente intenta leerla | Imposible | **Reglas** | rules |
| El médico guarda por error | Diálogo de confirmación que explica que no podrá editarse | UI | E2E |
| Diagnóstico con HTML/JS malicioso | Se muestra como texto; nunca se ejecuta | UI (React escapa) | E2E |
| Descargo el PDF con varias historias | Se imprime **solo** el registro elegido | UI (`@media print`) | E2E (impresión) |
| Un médico con muchas historias busca una | Búsqueda por paciente o diagnóstico | UI | — |

## Penalizaciones (recepción · administración · paciente)

| ¿Qué pasa si…? | Regla | Dónde | Prueba |
| --- | --- | --- | --- |
| Se aplica una penalización | Solo por cancelación tardía del paciente o por inasistencia; máximo 50 %; queda **quién** la creó | **Reglas** | rules + E2E |
| Marco pagada una penalización | Pide confirmación; deja quién y cuándo; **es final** | **Reglas** | E2E + rules |
| Quiero anular por un error o una excepción | «Anular» con confirmación; también final y con firma; nunca se borra | **Reglas** | rules |
| Intento cambiar el monto al resolver o reabrir una resuelta | Imposible | **Reglas** | rules |
| Necesito saber cuánto hay por cobrar | «Pendiente de cobro: $X en N penalizaciones», filtros por estado y total de la vista | UI | E2E |
| El paciente quiere saber qué debe | Banner con el total pendiente y dónde pagarlo | UI | E2E |

## Administración → Usuarios

| ¿Qué pasa si…? | Regla | Dónde | Prueba |
| --- | --- | --- | --- |
| Hay muchos usuarios | Búsqueda (sin tildes), filtros por rol y estado, contadores | UI | E2E |
| Cambio un rol por error | Confirmación que explica qué podrá hacer la persona; si cancelo, el selector no cambia | UI | E2E |
| Cambio a alguien de médico a otro rol | Se le quita la especialidad y se avisa si tiene citas próximas | UI | — |
| Desactivo a alguien con citas próximas | El diálogo dice cuántas tiene; siguen agendadas (se cancelan desde Citas) | UI | — |
| Asigno un rol inventado o me degrado a mí mismo | Imposible | **Reglas** | rules |
| Un médico no tiene especialidad | Aviso «no aparece al agendar» | UI | — |
| Necesito dar de alta personal | Se registra como paciente y el admin le cambia el rol (explicado en pantalla). *Mejora futura*: alta directa con una segunda instancia de Firebase Auth | UI | — |
| Entro con la cuenta de **administrador de demostración** | No puede cambiar roles, activar/desactivar cuentas, renombrar, marcar demo, publicar agendas ni activar/desactivar especialidades: los controles aparecen deshabilitados o ausentes. **Aunque salte la interfaz y hable con Firestore directamente, las reglas lo rechazan** | UI + **Reglas** (`adminReal()`) | E2E + rules (20 pruebas) |
| Quiero que una cuenta pública pierda poder de administración | Casilla **Demo** por fila, con diálogo que explica qué pierde. Solo un administrador real la marca o la quita; nadie se marca a sí mismo; el valor debe ser booleano | UI + **Reglas** | E2E + rules |
| Registro una cuenta nueva y alguien intenta nacer como «demo» | Imposible: el auto-registro no admite el campo `demo` y nadie cambia el suyo | **Reglas** | rules |

## Administración → Especialidades y tarifas

| ¿Qué pasa si…? | Regla | Dónde | Prueba |
| --- | --- | --- | --- |
| Escribo la tarifa | Los puntos de miles se ponen **mientras escribo** (`1200000` → `1.200.000`); acepta pegar «$ 120,000»; solo números; el cursor no salta | UI | unit + E2E |
| Me equivoqué en la tarifa o el nombre | **Editar** en la misma fila | UI + **Reglas** | E2E + rules |
| Cambio una tarifa | Diálogo: «pasa de $X a $Y; las citas ya agendadas conservan su precio; las nuevas usarán $Y». Se guarda la tarifa anterior | UI + Reglas | E2E |
| Escribo un cero de más o de menos | Aviso («muy alta / muy baja, ¿seguro?») antes de guardar | UI | unit + E2E |
| Tarifa fuera de $ 1.000 – $ 10.000.000, decimales o texto | Imposible | **Reglas** | rules |
| Creo «Cardiología» y «cardiologia» | Se detecta el duplicado (sin tildes ni mayúsculas); si está desactivada, sugiere activarla | UI (solo cliente; ver brechas) | unit + E2E |
| Quiero «borrar» una especialidad | No se borra (las citas antiguas la referencian): se **desactiva**; ya no se ofrece al agendar; las citas existentes no cambian | **Reglas** (`delete: false`, `activa`) | rules + E2E |
| Desactivo una con médicos asignados | El diálogo lista los médicos afectados | UI | — |
| Escribo «medicina interna» | Se normaliza a «Medicina Interna» | UI | unit |
| El administrador de demostración intenta desactivar una especialidad | Bloqueado (el resto de la edición, incluida la tarifa, se permite para poder mostrarla) | UI + **Reglas** | E2E + rules |

## Brechas conocidas (no se pueden cerrar en el plan gratuito Spark o requieren una decisión de negocio)

| # | Brecha | Mitigación actual | Qué haría falta |
| --- | --- | --- | --- |
| B1 | El límite de 3 citas vigentes, el choque de horario del paciente y los nombres de especialidad duplicados se validan **solo en el cliente** | Verificación de correo obligatoria; una cita no cancelada solo ocupa un horario; todo es visible para la clínica | Cloud Functions (plan Blaze) o contadores transaccionales con un modelo de datos distinto |
| B2 | Quitar días/franjas con citas reservadas lo impide la UI, no el servidor | Solo afecta al propio médico | Cloud Function que revise reservas, o reservas con referencia a la franja |
| B3 | «Solo se atiende desde el día de la cita» y «No asistió solo tras la hora» son de UI | Es el propio personal quien actúa; todo queda registrado | Comparar contra `request.time` con zona horaria de la clínica en las reglas |
| B4 | Las penalizaciones se **sugieren y aplican a mano** (no son automáticas) | El tope del 50 % y la firma de quién las crea las limitan en el servidor | Cloud Function programada (plan Blaze) |
| B5 | No hay recordatorios por correo/SMS ni auditoría centralizada | — | Cloud Functions + servicio de correo |
| B6 | Un médico solo ve las historias que él registró (no las de otros médicos del mismo paciente) | Decisión consciente de mínimo privilegio | Consentimiento explícito del paciente para compartir su historia entre médicos |
| B7 | Las reglas solo se prueban en el emulador (no contra el Firestore real) | Mismas reglas desplegadas con `npm run deploy`; `npm run verificar:demo` comprueba contra Firebase real, sin modificar datos, que las reglas de la demo están publicadas | Ampliar ese script al resto de las reglas |
| B8 | Quien se registre en la demo pública con datos reales es visible para las cuentas demo de recepción y administración (claves públicas) | Aviso en el registro y en privacidad; ver R14 del [informe QA](../QA_REPORT.md) | Marcar con `demo` los usuarios y citas de demostración y limitar la lectura del personal demo a ellos |
| B9 | Estado compartido de la demo: el paciente demo (tope de 3 citas, solo en la interfaz) y la agenda del médico demo (máximo 12 semanas) | `npm run verificar:demo` avisa; mantenimiento semanal ([guía](GUIA_PUESTA_EN_MARCHA.md#7-mantenimiento-de-la-demo)) | Botón «reiniciar demo» |
| B10 | Una cuenta demo se puede dejar inservible cambiando su contraseña o borrándola con la API de Firebase Auth (las reglas de Firestore no gobiernan Auth) | `npm run verificar:demo` lo detecta; recuperación en [la guía](GUIA_PUESTA_EN_MARCHA.md#83-si-alguien-daña-una-cuenta-demo) | Funciones de bloqueo (Identity Platform, plan Blaze) o cuentas efímeras por visitante |
