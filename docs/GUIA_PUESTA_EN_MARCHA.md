# Guía de puesta en marcha: de tu PC con Windows a la demo pública funcionando

Guía paso a paso para quien mantiene el proyecto. Terminal: **cmd** de Windows. Requisitos: Node 22.12 o superior, Git y el proyecto ya clonado y desplegado una vez (como hiciste con `vida-plena-demo`).

**Qué lograrás** (1½ a 2 horas, sin prisa):

1. Unir a `main` los cambios de la auditoría (botones de demo + reglas nuevas + correcciones).
2. Publicar las **reglas nuevas** y la web, que deben subir juntas.
3. Crear las 4 cuentas de demostración y dejarlas **marcadas como demo** (esto es lo que impide que un visitante con conocimientos técnicos las use para dañar la demo).
4. Activar los botones «Entrar como…» y comprobar que todo funciona con un script y con una revisión manual.
5. Dejar al día la seguridad de GitHub y de Firebase, y saber cómo mantener y revertir.

## Cómo usar esta guía

- Hazla **en orden**. Cada paso dice qué deberías ver; si algo no coincide, mira la [sección 8](#8-si-algo-sale-mal) antes de seguir.
- Marcas: 🟢 obligatorio · 🟡 recomendado · ⚪ opcional.
- Cada comando está en su propio bloque. Copia **uno**, pégalo en cmd (clic derecho), pulsa Enter y espera a que termine antes del siguiente.
- Lo que está en `MAYÚSCULAS` lo cambias por tus datos.
- Nunca pegues en un chat, en una incidencia de GitHub ni en capturas el contenido de `.env.local`.

| Parte | Qué haces | Tiempo | |
| --- | --- | --- | --- |
| [0](#0-antes-de-empezar) | Preparar la ventana de cmd y anotar dónde estás | 5 min | 🟢 |
| [1](#1-unir-los-cambios-a-main-en-github) | Unir el Pull Request #3 a `main` | 10 min | 🟢 |
| [2](#2-actualizar-tu-pc) | Traer los cambios a tu PC y comprobar que compila | 15 min | 🟢 |
| [3](#3-publicar-reglas-y-web-todavía-sin-botones) | Publicar reglas nuevas + web (sin botones aún) | 10 min | 🟢 |
| [4](#4-crear-las-cuentas-de-demostración) | Crear y preparar las 4 cuentas demo | 40 min | 🟢 |
| [5](#5-activar-los-botones-y-verificar) | Activar los botones, verificar y publicar | 20 min | 🟢 |
| [6](#6-seguridad-y-limpieza) | Dependabot, proyecto viejo, identidad de Git | 20 min | 🟡 |
| [7](#7-mantenimiento-de-la-demo) | Qué revisar cada semana | 5 min/sem | 🟡 |
| [8](#8-si-algo-sale-mal) | Problemas frecuentes y cómo volver atrás | | |
| [9](#9-lista-final-de-verificación) | Lista final para marcar | 5 min | 🟢 |

---

## 0. Antes de empezar

**Necesitas abierto:**

- El navegador con sesión en **GitHub** (la cuenta dueña del repositorio) y en **Firebase** (la cuenta de Google dueña de `vida-plena-demo`).
- Una ventana de **incógnito** (Ctrl+Shift+N) para probar la web sin tu sesión de administrador.

**Abre cmd dentro de la carpeta del proyecto:** Explorador de archivos → entra a la carpeta del proyecto (la que contiene `package.json`) → clic en la barra de direcciones → escribe `cmd` → Enter.

Comprueba que estás en la carpeta correcta:

```bat
dir package.json
```

Debe mostrar el archivo. Si dice «no se encuentra el archivo», estás en otra carpeta.

Comprueba las versiones:

```bat
node -v
```

Debe empezar por `v22`, `v23`… (tú tienes la 26). Y:

```bat
git --version
```

**Anota dónde estás** (sirve para volver atrás si algo sale mal):

```bat
git rev-parse --short HEAD
```

Apunta el código de 7 caracteres que muestra. En esta guía lo llamamos **ANTES**.

---

## 1. Unir los cambios a `main` en GitHub

🟢 Se hace en el navegador, no en cmd.

1. Abre <https://github.com/tabaresjames/vidaPlena/pull/3>.
2. En la pestaña **Conversation**, baja hasta el recuadro de verificaciones. Debe decir **«All checks have passed»** (✓ verde). Si hay una ✗ roja o una ruedita amarilla, **no unas todavía**: espera a que termine o cuéntame qué dice.
3. 🟡 Si quieres revisar, abre **Files changed**: son reglas de Firestore, la interfaz de demo, pruebas, scripts y documentos. No hay claves ni datos personales (el repositorio es público).
4. Pulsa el botón verde **Merge pull request**. Deja la opción **Create a merge commit** (la misma que usaste en los PR #1 y #2) y pulsa **Confirm merge**.
5. Cuando diga «Pull request successfully merged», puedes pulsar **Delete branch** (la rama ya no hace falta).
6. Abre la pestaña **Actions**: aparecerá una ejecución nueva sobre `main`. En 2 o 3 minutos debe quedar ✓ verde.

**Deberías ver:** el PR #3 en morado («Merged») y `main` con el CI en verde.

---

## 2. Actualizar tu PC

🟢 De vuelta en cmd, dentro de la carpeta del proyecto.

**2.1 Mira qué hay pendiente en tu copia local:**

```bat
git status
```

- Si dice `nothing to commit, working tree clean`, sigue al paso 2.2.
- Si aparece **`modified: tsconfig.tsbuildinfo`** (es normal: lo genera cada compilación y antes estaba versionado por error), descártalo así:

  ```bat
  git restore tsconfig.tsbuildinfo
  ```

- Si aparece **otro archivo modificado** que tú editaste a propósito, guárdalo aparte antes de seguir:

  ```bat
  git stash
  ```

  (Después de terminar, lo recuperas con `git stash pop`.)

**2.2 Trae lo nuevo y ponte en `main`:**

```bat
git fetch --all --prune
```

```bat
git checkout main
```

```bat
git pull
```

**Deberías ver** una lista de archivos que cambian, entre ellos `docs/GUIA_PUESTA_EN_MARCHA.md`, `scripts/verificar-demo.mjs`, `firestore.rules`, y la línea `delete mode 100644 tsconfig.tsbuildinfo`.

> Si `git pull` se queja de que «Your local changes … would be overwritten», repite el paso 2.1 (`git restore` del archivo que nombre, o `git stash`) y vuelve a ejecutar `git pull`.

**2.3 Instala dependencias** (por si hay alguna nueva):

```bat
npm install
```

Termina con algo como `added … packages` o `up to date`. Puede decir «N vulnerabilities»: son de herramientas de desarrollo y no se publican. Compruébalo:

```bat
npm audit --omit=dev
```

Debe decir `found 0 vulnerabilities`.

**2.4 Comprueba tu configuración local.** El archivo `.env.local` (que **no** está en GitHub) debe seguir diciendo que usas Firebase real:

```bat
findstr VITE_USE_EMULATORS .env.local
```

Debe mostrar exactamente `VITE_USE_EMULATORS=false`. Si dice `true`, edítalo (`notepad .env.local`), cámbialo a `false` y guarda.

**2.5 Comprueba que el proyecto compila:**

```bat
npm run build
```

Debe terminar con `✓ built in …` sin errores en rojo.

**2.6 🟡 Pruebas completas** (tardan de 3 a 6 minutos; usan Java para el emulador de Firestore):

```bat
npm run test:all
```

Al final deben aparecer `Tests 92 passed` y `Tests 118 passed`. Pueden salir avisos sobre `::1` o «MOTD»: son inofensivos. Esto ya corrió igual en GitHub, así que si fallara por algo de tu PC (Java, puertos) **no bloquea** los pasos siguientes; cuéntame el mensaje.

---

## 3. Publicar reglas y web, todavía sin botones

🟢 Este cambio incluye **reglas nuevas de Firestore** (la marca `demo` en los usuarios). Las reglas y la web deben subir juntas, y `npm run deploy` hace las dos cosas. Lo hacemos **primero sin las variables de demo**, para que nadie vea botones de cuentas que aún no existen.

**3.1 Verifica que `.env.local` todavía no tiene variables de demo:**

```bat
findstr VITE_DEMO .env.local
```

No debe imprimir nada. Si imprime líneas, bórralas por ahora (`notepad .env.local`).

**3.2 Comprueba tu sesión de Firebase y el proyecto:**

```bat
npx firebase login:list
```

Debe mostrar la cuenta de Google dueña del proyecto. Si dice «No authorized accounts»:

```bat
npx firebase login
```

```bat
npx firebase use
```

Debe mencionar `vida-plena-demo`.

**3.3 Publica:**

```bat
npm run deploy
```

**Deberías ver** (en este orden, con tildes verdes):

```
✔  firestore: released rules firestore.rules to cloud.firestore
✔  hosting[vida-plena-demo]: release complete
✔  Deploy complete!
Hosting URL: https://vida-plena-demo.web.app
```

**3.4 Compruébalo en el navegador** (Ctrl+F5 para saltarte la caché):

1. Abre <https://vida-plena-demo.web.app>. El login **no** debe mostrar todavía «¿Solo quieres explorar?».
2. Entra con **tu** cuenta de administrador real → **Administración** → **Usuarios y roles**. Ahora hay una columna **Demo** con casillas (todas vacías). Eso confirma que la web y las reglas nuevas están publicadas.

---

## 4. Crear las cuentas de demostración

🟢 Son 4 cuentas reales de Firebase Auth que comparten la misma clave. **Su clave y sus correos terminarán en el JavaScript público**: por eso se usa un correo exclusivo y una clave que no uses en ningún otro sitio.

### 4.1 Un Gmail exclusivo para la demo

Crea una cuenta de Gmail nueva solo para esto (por ejemplo `vidaplena.demo.2026@gmail.com`; cambia el número si ya existe). No uses tu correo personal ni el de la empresa. Guarda su contraseña en tu gestor de contraseñas.

Gmail ignora lo que va después de un `+`. Así, estas 4 direcciones llegan a la **misma bandeja** pero Firebase las trata como cuentas distintas:

```
vidaplena.demo.2026+paciente@gmail.com
vidaplena.demo.2026+medico@gmail.com
vidaplena.demo.2026+recepcion@gmail.com
vidaplena.demo.2026+admin@gmail.com
```

Cambia `vidaplena.demo.2026` por el nombre de **tu** Gmail exclusivo. En el resto de la guía las llamo **las 4 direcciones**.

### 4.2 La clave de las cuentas demo

Elige una clave de **12 a 16 caracteres, solo letras y números** (por ejemplo `PlenaDemo2026Ok`). Es la misma para las 4 cuentas.

> ⚠ Nada de `#`, `$`, espacios, comillas, `%`, `^`, `&` ni `\`. La herramienta que compila la web (Vite) trata `#` y `$` de forma especial y recorta la clave sin avisar; el resultado es que el botón dice «Correo o contraseña incorrectos».

### 4.3 Registrar las 4 cuentas

Para cada fila de la tabla, en una **ventana de incógnito** nueva:

1. Abre <https://vida-plena-demo.web.app> → **¿Eres paciente nuevo? Crea tu cuenta**.
2. Rellena los campos con los datos de la tabla. El teléfono es opcional: déjalo vacío.
3. Marca «Autorizo el tratamiento de mis datos personales…» y pulsa **Registrarme**.
4. Aparece «Verifica tu correo». Abre la bandeja del Gmail exclusivo, busca el correo de Firebase (asunto parecido a «Verifica tu dirección de correo electrónico para vida-plena-demo»; mira también **Spam**), pulsa su enlace y, de vuelta en la web, **Ya verifiqué mi correo**.
5. Pulsa **Salir** y cierra la ventana de incógnito.

| Cuenta | Nombre(s) | Apellido(s) | Correo |
| --- | --- | --- | --- |
| Paciente | Paciente | Demostración | `…+paciente@gmail.com` |
| Médico | Médico | Demostración | `…+medico@gmail.com` |
| Recepción | Recepción | Demostración | `…+recepcion@gmail.com` |
| Administrador | Admin | Demostración | `…+admin@gmail.com` |

Contraseña: la clave del paso 4.2, igual en las cuatro.

### 4.4 Roles y marca «Demo» (con tu administrador real)

Entra a <https://vida-plena-demo.web.app> **con tu cuenta de administrador real** (ventana normal) → **Administración** → **Usuarios y roles**. Escribe `Demostración` en el buscador: aparecen las 4 cuentas, todas como Paciente.

Hazlo **en este orden**:

1. **Marca la casilla «Demo» en las 4 filas**, empezando por la de **Admin**. Cada una pide confirmación: **Sí, marcar como demo**. (Si la marca va primero, la cuenta de administrador demo nunca existe sin su limitación.)
2. **Médico Demostración:** en la columna Rol abre el selector y elige `medico` → confirma («Sí, cambiar a médico»). Aparece el selector **Especialidad**: elige una activa (la que más te guste mostrar). Si aún no tienes especialidades, créalas antes en la pestaña **Especialidades y tarifas**.
3. **Recepción Demostración:** Rol → `recepcion` → confirma.
4. **Admin Demostración:** Rol → `admin` → confirma («Sí, cambiar a administrador»).
5. **Paciente Demostración:** se queda como `paciente`.

> Los selectores de rol muestran los nombres internos: `paciente`, `medico`, `recepcion` y `admin`.

**Deberías ver** en la tabla: la columna Demo con ✔ en las 4 filas, los roles correctos y estado Activo. Así se ve la columna (captura del entorno de pruebas, con usuarios de ejemplo: la fila «Admin Demostración» ya está marcada, y tu propia fila siempre sale con la casilla deshabilitada):

![Administración, Usuarios y roles: columna Demo con una cuenta marcada](screenshots/usuarios-demo.png)

> La marca «Demo» hace dos cosas, y las dos las exigen las reglas del servidor: a la cuenta de **administrador** le quita el poder de administrar a otros (no cambia roles, no activa ni desactiva cuentas, no publica agendas de otros, no activa/desactiva especialidades), y a **las 4** les impide cambiar su propio nombre y teléfono (para que ningún visitante les ponga un grafiti que vean los demás). Márcalas todas.

### 4.5 Cargar la agenda del médico demo

1. En una **ventana de incógnito**, entra con `…+medico@gmail.com` y la clave de las cuentas demo (con el formulario normal del login).
2. **Disponibilidad**. Rellena: **Fecha** = el próximo lunes · **Inicio** `08:00` · **Fin** `12:00` · **Repetir cada semana durante** `12`.
3. Al poner 12 semanas aparecen las casillas **Días de la semana**: marca Lun, Mar, Mié, Jue y Vie, y pulsa **Añadir**. Debe decir «Se añadió disponibilidad en N día(s)».
4. Repite con `14:00` a `17:00` para tener tarde también.
5. **Salir**.

> La repetición máxima es de 12 semanas: dentro de unos 3 meses habrá que volver a publicar (ver [sección 7](#7-mantenimiento-de-la-demo)).

### 4.6 🟡 Una cita de ejemplo

Para que médico y recepción tengan algo que ver: en incógnito, entra como paciente demo → **Agendar** → elige la especialidad, el médico, un día y un horario → confirma. **Una sola cita** (el paciente demo tiene un tope de 3 vigentes, y si se llena, los visitantes no podrán agendar hasta que alguien cancele).

---

## 5. Activar los botones y verificar

### 5.1 Agrega las variables de demo a `.env.local`

```bat
notepad .env.local
```

Baja al final del archivo, asegúrate de que la última línea existente termina con Enter y agrega estas 5 líneas con **tus** valores, **sin comillas, sin espacios alrededor del `=`**:

```
VITE_DEMO_PASSWORD=LA_CLAVE_DEL_PASO_4_2
VITE_DEMO_EMAIL_PACIENTE=vidaplena.demo.2026+paciente@gmail.com
VITE_DEMO_EMAIL_MEDICO=vidaplena.demo.2026+medico@gmail.com
VITE_DEMO_EMAIL_RECEPCION=vidaplena.demo.2026+recepcion@gmail.com
VITE_DEMO_EMAIL_ADMIN=vidaplena.demo.2026+admin@gmail.com
```

Guarda (Ctrl+S) y cierra el Bloc de notas. Si el Bloc de notas te propone crear un archivo nuevo, estás en la carpeta equivocada.

### 5.2 Ejecuta el verificador

```bat
npm run verificar:demo
```

Lee exactamente lo que usará la web y consulta Firebase **sin modificar nada**. Revisa: inicio de sesión con la clave, correo verificado, rol correcto, cuenta activa, marca demo, que el administrador demo **no puede** escribir en usuarios ni borrar agendas (eso prueba que las reglas nuevas están publicadas), especialidad activa, agenda y citas del paciente.

**Debe terminar así:**

```
Resumen: 27 correctas, 0 avisos, 0 fallos.
Todo en orden.
```

(El número exacto de «correctas» puede variar; lo importante es **0 fallos**.)

- **FALLO**: corrígelo y repite. La sección 8 explica cada mensaje. **No publiques los botones con fallos.**
- **AVISO**: no bloquea, pero léelo (agenda corta, paciente con 3 citas, falta de marca en una cuenta no administradora).

### 5.3 Publica con los botones

```bat
npm run deploy
```

Mismo resultado de siempre (`✔  Deploy complete!`).

### 5.4 Revisión manual en la web (ventana de incógnito, Ctrl+F5)

Abre <https://vida-plena-demo.web.app> y comprueba:

- [ ] El login muestra **¿Solo quieres explorar?** con 4 botones, como en esta captura:

  ![Login con los cuatro botones «Entrar como…»](screenshots/login-demo.png)


- [ ] **Entrar como paciente:** barra superior con «Cuenta de demostración compartida»; **Agendar** funciona; en **Mi perfil** el nombre y el teléfono salen deshabilitados y no hay formulario de cambio de contraseña.
- [ ] **Entrar como médico:** ve sus citas y **Disponibilidad** con la agenda cargada.
- [ ] **Entrar como recepción:** ve **Citas**, puede agendar por un paciente y ve **Métricas**.
- [ ] **Entrar como administrador:** en **Administración**, los selectores de rol, los botones **Desactivar** y las casillas **Demo** están deshabilitados, no aparece el enlace «Editar» junto a los nombres, y en **Especialidades y tarifas** no se puede desactivar ninguna.
- [ ] En **Crea tu cuenta** aparece el aviso «Esta es una demo pública…».
- [ ] Abre las herramientas de desarrollo (F12) → **Console**: no debe haber errores en rojo que mencionen *Content Security Policy*. Si los hay, copia el texto y pásamelo.
- [ ] Desde tu **celular**: login, un botón de demo y la pantalla de citas se ven bien.

Cuando todo esté marcado, **la demo está lista**: ya puedes poner el enlace en tu hoja de vida y en tu portafolio.

---

## 6. Seguridad y limpieza

🟡 Recomendado, ordenado de más a menos útil.

### 6.1 Alertas de dependencias en GitHub

Repositorio → **Settings** → **Advanced Security** (o **Code security**) → activa **Dependabot alerts** y **Dependabot security updates**. Confirma que **Secret scanning** y **Push protection** siguen activos (lo estaban).

Es normal que aparezcan alertas de `firebase-tools` y similares: son herramientas de desarrollo que no se publican (riesgo R10 en el [informe QA](../QA_REPORT.md)). Dependabot puede abrir PRs de actualización: no los unas a ciegas; mira que el CI quede en verde.

También abre la pestaña **Security** del repositorio y mira qué es el aviso que te marcaba «1» (no pude leerlo desde aquí): cuéntame qué dice.

### 6.2 El proyecto Firebase viejo

El proyecto antiguo (`citas-medicas-de-una-clinica`) ya tiene sus reglas en `false`, lo cual lo deja cerrado. Pero su clave de API sigue en el historial público de Git (riesgo R1). La limpieza definitiva, **solo si no necesitas esos datos viejos**:

- Consola de Firebase → el proyecto viejo → ⚙ **Configuración del proyecto** → **General** → baja hasta **Eliminar proyecto**. Google lo guarda 30 días por si te arrepientes.
- Alternativa: Google Cloud Console → **APIs y servicios** → **Credenciales** → elimina o restringe la clave de ese proyecto.

No reescribas el historial de Git para esconderla: cambia los códigos de todos los commits y no aporta nada si el proyecto está cerrado o eliminado.

### 6.3 Identidad de Git en tu PC

Los commits más antiguos del repositorio están firmados con `…@gmial.com` (una errata, por eso GitHub no los asocia a tu perfil). Para los próximos, y sin publicar tu correo personal:

```bat
git config --global user.name "TU NOMBRE"
```

```bat
git config --global user.email "163368717+tabaresjames@users.noreply.github.com"
```

(Es el correo «noreply» que GitHub ya te asignó; aparece en tus *merge commits*. Se confirma en GitHub → **Settings** → **Emails** → «Keep my email addresses private».)

### 6.4 ⚪ Restringir la clave de API del navegador a tu dominio

No es un secreto (así lo define Firebase), pero restringirla evita que otro sitio la use. Google Cloud Console → proyecto `vida-plena-demo` → **APIs y servicios** → **Credenciales** → la clave «Browser key (auto created by Firebase)» → **Restricciones de aplicación** → **Sitios web** → agrega:

```
https://vida-plena-demo.web.app/*
https://vida-plena-demo.firebaseapp.com/*
http://localhost:5173/*
```

Guarda y espera unos 5 minutos. Prueba el login en la web y `npm run verificar:demo` (el script se presenta con ese dominio). **Si algo deja de funcionar**, vuelve a poner «Ninguna». La protección de fondo contra abusos sería App Check (riesgo R3), que no se incluye en este plan.

### 6.5 Tu `.env.local` nunca se sube

Comprueba que Git lo ignora:

```bat
git check-ignore -v .env.local
```

Debe mostrar la línea de `.gitignore` que lo excluye. Si no muestra nada, avísame antes de hacer cualquier `git add`.

---

## 7. Mantenimiento de la demo

Las cuentas demo son compartidas y públicas: se ensucian con el uso. Cinco minutos por semana bastan.

| Qué | Cada cuánto | Cómo |
| --- | --- | --- |
| Comprobar que todo sigue bien | Cada semana y **antes de enseñarla** | `npm run verificar:demo` |
| Volver a publicar la agenda del médico demo | Cada 10 semanas como máximo (la repetición llega a 12) | [4.5](#45-cargar-la-agenda-del-médico-demo); el script avisa cuando quedan menos de 5 días |
| Liberar al paciente demo | Cuando el script avise de 3 citas vigentes | Entra como paciente demo → **Citas** → cancela las de prueba |
| Revisar el consumo gratuito | Mensual | Consola de Firebase → **Firestore** → **Uso** y **Hosting** (Spark: 50 000 lecturas y 20 000 escrituras al día) |
| Cambiar la clave de la demo | Si se abusa de ella | Consola de Firebase → **Authentication** → ⋮ de cada cuenta → **Restablecer contraseña** (llega al Gmail exclusivo) → actualiza `VITE_DEMO_PASSWORD` → `npm run verificar:demo` → `npm run deploy` |
| Quitar los botones de inmediato | Si hay abuso | Borra las 5 líneas `VITE_DEMO_*` de `.env.local` y `npm run deploy` |

**Recuerda:** quien se registre con datos reales en la demo pública puede ser visto por quien entre como recepción o administración de demo (riesgo R14). La web lo advierte, pero conviene no usar datos reales tuyos ni de nadie.

---

## 8. Si algo sale mal

### 8.1 Volver atrás

**La web** (1 minuto, sin comandos): Consola de Firebase → **Hosting** → **Historial de versiones** (*Release history*) → en la versión anterior pulsa ⋮ → **Revertir** (*Rollback*).

**Las reglas** (con el código ANTES que anotaste en el paso 0, o con el historial de Git):

```bat
git log --oneline -3 -- firestore.rules
```

La **segunda** línea es la versión anterior de las reglas. Con su código (`HASH`):

```bat
git checkout HASH -- firestore.rules
```

```bat
npm run deploy:rules
```

```bat
git checkout HEAD -- firestore.rules
```

(El último comando deja tu archivo local otra vez como la versión actual.) Si vuelves a las reglas viejas **después** de marcar cuentas como demo, el administrador no podrá editar esas cuentas hasta que despliegues las nuevas otra vez; nada más se rompe.

### 8.2 Mensajes y síntomas frecuentes

| Síntoma | Causa probable | Qué hacer |
| --- | --- | --- |
| `git pull`: «Your local changes … tsconfig.tsbuildinfo … would be overwritten» | Archivo generado que antes estaba versionado | `git restore tsconfig.tsbuildinfo` y repite `git pull` |
| `git pull` se queja de otro archivo | Editaste algo a mano | `git stash`, repite `git pull`, luego `git stash pop` |
| `npm run deploy`: «Failed to authenticate» / «Authentication Error» | La sesión de Firebase venció | `npx firebase login --reauth` |
| `npm run deploy`: «HTTP Error: 403 … permission» | Cuenta de Google equivocada | `npx firebase login:list`, y `npx firebase login --reauth` con la dueña del proyecto |
| `npm run build` falla con un error de TypeScript | Cambios locales sin guardar | `git status`. Si no editaste nada a propósito: `git restore .` (descarta cambios locales) |
| `npm run verificar:demo`: «No encuentro .env.local» | Carpeta equivocada | Abre cmd dentro de la carpeta del proyecto (paso 0) |
| Verificador: `no pudo iniciar sesión (EMAIL_NOT_FOUND)` | La cuenta no existe o el correo está mal escrito en `.env.local` | Regístrala (4.3) o corrige el correo |
| Verificador: `INVALID_LOGIN_CREDENTIALS` / `INVALID_PASSWORD` | La clave no coincide, o Vite la recortó por llevar `#` o `$` | Usa solo letras y números, igual en las 4 cuentas y en `.env.local` |
| Verificador: `no pudo iniciar sesión` en una sola cuenta, con `.env.local` correcto | Alguien cambió su clave o la borró con la API de Firebase Auth | Sección [8.3](#83-si-alguien-daña-una-cuenta-demo) |
| Verificador: «el correo NO está verificado» | No abriste el enlace del correo | Revisa Spam; en la web, **Reenviar correo** |
| Verificador: «NO está marcado como demo» o «sin la marca Demo» | Falta la casilla Demo | Paso 4.4 |
| Verificador: «el administrador demo SÍ pudo escribir / borrar» | En Firebase siguen las reglas viejas | `npm run deploy:rules` y repite el verificador |
| Verificador: «tiene el rol … y debería ser …» | Falta cambiar el rol | Paso 4.4 |
| Verificador: «el médico demo no tiene especialidad» o «no tiene horarios» | Falta asignar la especialidad o publicar la agenda | Pasos 4.4 y 4.5 |
| Verificador: `VITE_USE_EMULATORS=true` | `.env.local` apunta a emuladores | Cámbialo a `false` y compila de nuevo |
| Los botones no aparecen en la web | Las variables no estaban al compilar | Revisa los nombres exactos en `.env.local`, ejecuta `npm run deploy` y Ctrl+F5 |
| Al pulsar un botón: «Correo o contraseña incorrectos» | Cuenta o clave | `npm run verificar:demo` dice cuál |
| `.env.local` se guardó como `.env.local.txt` | Pasa con el Bloc de notas | `ren .env.local.txt .env.local` |
| `.env.local` creado con PowerShell (`>`) no se lee | PowerShell lo guarda en UTF-16 | Recréalo con el Bloc de notas |
| La casilla Demo de una fila está deshabilitada | Es tu propia cuenta (nadie se marca a sí mismo) o entraste con una cuenta demo | Normal. Usa otro administrador real si hace falta |
| Los correos de verificación no llegan | Spam, o Firebase tardó | Mira Spam; busca «noreply@vida-plena-demo.firebaseapp.com»; **Reenviar correo** |
| Error rojo «Content Security Policy» en la consola | La política de seguridad bloquea algo | Copia el mensaje completo y pásamelo |

### 8.3 Si alguien daña una cuenta demo

Las cuentas son públicas, y **Firebase Authentication permite que quien inicia sesión cambie la contraseña de la cuenta o la borre** (las reglas de Firestore no controlan eso y en el plan gratuito no hay forma de impedirlo). Es raro, pero si pasa, el botón de esa cuenta deja de funcionar para todos y `npm run verificar:demo` lo avisa (falla el inicio de sesión de esa cuenta).

**La contraseña fue cambiada** (el verificador dice `INVALID_LOGIN_CREDENTIALS` o `INVALID_PASSWORD` aunque `.env.local` esté bien):

1. En la web, **¿Olvidaste tu contraseña?** con el correo de esa cuenta (o Consola de Firebase → **Authentication** → ⋮ de la cuenta → **Restablecer contraseña**).
2. Abre el correo en el Gmail exclusivo, pulsa el enlace y vuelve a poner **la clave de las cuentas demo** (la de `VITE_DEMO_PASSWORD`).
3. `npm run verificar:demo`. No hace falta publicar de nuevo.

**La cuenta fue borrada** (el verificador dice `EMAIL_NOT_FOUND`):

1. Vuelve a registrarla con el mismo correo y la misma clave (4.3) y verifica el correo. Queda como una cuenta **nueva** (otro identificador interno).
2. Con tu administrador real, en **Usuarios y roles**: marca **Demo**, asigna el rol (y la especialidad, si es el médico). Si es el médico demo, vuelve a publicar su agenda (4.5): la anterior pertenecía a la cuenta borrada.
3. En la misma tabla verás el perfil **viejo** de esa cuenta (el nombre repetido, de una cuenta que ya no existe): desactívalo con **Desactivar**; si era el médico, evita que aparezca duplicado al agendar.
4. `npm run verificar:demo`.

---

## 9. Lista final de verificación

- [ ] PR #3 unido a `main` y CI de `main` en verde.
- [ ] Tu PC en `main`, `git status` limpio, `npm run build` sin errores.
- [ ] `npm run deploy` publicó reglas y web (primera vez, sin botones).
- [ ] Gmail exclusivo creado; clave de 12 a 16 caracteres (solo letras y números) guardada en tu gestor.
- [ ] 4 cuentas registradas y con correo verificado.
- [ ] Roles asignados (médico con especialidad, recepción, administrador) y **casilla Demo marcada en las 4**.
- [ ] Agenda del médico demo publicada (12 semanas).
- [ ] `.env.local` con las 5 variables `VITE_DEMO_*` y `VITE_USE_EMULATORS=false`.
- [ ] `npm run verificar:demo` termina con **0 fallos**.
- [ ] `npm run deploy` publicó los botones.
- [ ] Probados los 4 botones y el aviso del registro; sin errores de CSP; revisado en el celular.
- [ ] 🟡 Dependabot activado; revisado el aviso de la pestaña **Security**.
- [ ] 🟡 Decidido qué hacer con el proyecto Firebase viejo.
- [ ] 🟡 Identidad de Git configurada.

---

## 10. Resumen de comandos (en orden)

```bat
git status
```

```bat
git restore tsconfig.tsbuildinfo
```

```bat
git fetch --all --prune
```

```bat
git checkout main
```

```bat
git pull
```

```bat
npm install
```

```bat
npm run build
```

```bat
npm run deploy
```

```bat
npm run verificar:demo
```

```bat
npm run deploy
```

El primer `npm run deploy` va **sin** variables `VITE_DEMO_*`; el segundo, después de crear las cuentas y de que el verificador diga «0 fallos».
