# Demo pública: acceso rápido para quien evalúa el proyecto

En el login aparece «¿Solo quieres explorar?» con cuatro botones (paciente, médico, recepción y administrador). Quien visita no necesita registrarse ni verificar un correo.

> Paso a paso para ponerlo en marcha en tu PC con Windows: [`GUIA_PUESTA_EN_MARCHA.md`](GUIA_PUESTA_EN_MARCHA.md).

![Login con los botones «Entrar como…»](screenshots/login-demo.png)

## Cómo funciona

- Los botones inician sesión con cuentas reales de Firebase Auth. No hay ningún atajo en las reglas: son usuarios normales con su rol.
- **En el emulador** (`npm run dev:emu`) usan los usuarios de `npm run seed` (definidos en `.env.emulator`) y funcionan solos.
- **En producción** el código no trae correos ni clave: salen de variables `VITE_DEMO_*` en `.env.local` al compilar (ver `.env.example`). Si faltan, los botones no aparecen. Todo lo que lleva prefijo `VITE_` termina en el JavaScript público: por eso son cuentas exclusivas de demo.
- La clave es la misma para las cuatro cuentas, de **12 a 16 caracteres solo con letras y números**. Vite recorta en silencio un `#` sin comillas y expande `$`, y el resultado es un botón que dice «Correo o contraseña incorrectos».

## Qué limita cada capa

La interfaz **no** es una barrera: con la clave pública y la `apiKey` (también pública) cualquiera puede hablar con Firestore sin pasar por la web. Por eso lo que importa se exige en las reglas del servidor, mediante el campo `demo: true` del documento `users/{uid}`, que solo un administrador real puede poner o quitar (casilla **Demo** en Administración → Usuarios).

| Capa | Qué limita a una cuenta de demostración | Dónde |
| --- | --- | --- |
| **Reglas del servidor** (`firestore.rules`: `isDemo()` y `adminReal()`) | El administrador demo **no puede** crear usuarios, cambiar roles, activar/desactivar cuentas, renombrar, ni tocar la marca `demo` (tampoco la de otros); no puede publicar ni borrar agendas de médicos; no puede activar/desactivar especialidades. Ninguna cuenta demo cambia su **propio** nombre o teléfono (sería un grafiti para todos los visitantes). **Sí puede** crear/editar especialidades y tarifas, ver métricas y gestionar citas como cualquier personal | `tests/rules.demo.test.ts` (20 pruebas; 11 fallan con las reglas originales) |
| **Interfaz** | Esos mismos controles aparecen deshabilitados o ausentes; las cuentas demo no cambian contraseña, nombre ni teléfono. Es cortesía para el visitante, no seguridad (la contraseña ni siquiera se puede proteger en el servidor: ver «Riesgos que se aceptan») | E2E (escenario 16) |
| **Verificador** (`npm run verificar:demo`) | Comprueba contra Firebase que lo anterior está de verdad desplegado | ver abajo |

Auto-registro: nadie puede crearse una cuenta con `demo` (la regla de registro no admite ese campo) ni cambiar el suyo.

## Puesta en marcha en producción (resumen; detalle en la guía)

1. Publica las reglas y la web nuevas **sin** variables de demo (`npm run deploy`).
2. Crea un **Gmail exclusivo** y registra 4 cuentas con alias `+paciente`, `+medico`, `+recepcion`, `+admin` (la misma clave) y verifica cada correo.
3. Con tu administrador real, en **Administración → Usuarios**: marca la casilla **Demo** en las 4 (empezando por la de administrador) y asigna los roles (médico con especialidad, recepción y administrador).
4. Publica la agenda del médico demo (**Disponibilidad**) y, si quieres, una cita de ejemplo.
5. En `.env.local` (no se sube a GitHub):

   ```
   VITE_DEMO_PASSWORD=ClaveSoloLetrasYNumeros
   VITE_DEMO_EMAIL_PACIENTE=vidaplena.demo+paciente@gmail.com
   VITE_DEMO_EMAIL_MEDICO=vidaplena.demo+medico@gmail.com
   VITE_DEMO_EMAIL_RECEPCION=vidaplena.demo+recepcion@gmail.com
   VITE_DEMO_EMAIL_ADMIN=vidaplena.demo+admin@gmail.com
   ```

6. `npm run verificar:demo` debe terminar con **0 fallos**; después `npm run deploy`.

## El verificador

```bash
npm run verificar:demo                # producción: lee .env.local
npm run verificar:demo -- --emulador  # emuladores: lee .env.emulator (corre dentro de la E2E)
```

Lee las variables con la misma función que Vite al compilar, de modo que prueba lo que de verdad llevará la web. No modifica datos. Comprueba:

- Configuración: `VITE_USE_EMULATORS` apagado (un build con `true` hablaría con emuladores inexistentes), configuración de Firebase completa y clave sin caracteres problemáticos.
- Por cuenta: inicia sesión con la clave, correo verificado, rol correcto, cuenta activa y marca `demo` (el administrador sin la marca es un **FALLO**).
- Que el administrador demo recibe `403` al escribir en `users` y al borrar en `disponibilidad` (las pruebas usan datos inofensivos: reescribir el mismo valor y borrar un documento que no existe). Si las reglas nuevas no están publicadas, el script falla.
- Que el médico tiene especialidad activa y horarios de hoy en adelante, y cuántas citas vigentes tiene el paciente (el límite es 3).

Probado rompiendo las reglas a propósito: con las protecciones quitadas, el verificador falla en ambos controles.

## Mantenimiento

Las cuentas son compartidas: se ensucian con el uso.

- Corre `npm run verificar:demo` cada semana y antes de enseñar la demo.
- La agenda del médico se repite como máximo 12 semanas: vuelve a publicarla antes de que se acabe (el script avisa).
- El paciente demo no puede tener más de 3 citas vigentes (límite de la interfaz): cuando las usan, los siguientes visitantes no pueden agendar hasta que alguien cancele. Cancélalas desde **Citas**.
- Si se abusa, quita los botones (borra las líneas `VITE_DEMO_*` y `npm run deploy`) o cambia la clave de las 4 cuentas.

## Riesgos que se aceptan (y por qué)

- **Los datos de quien se registre son visibles para la demo de recepción y administración.** Recepción necesita ver pacientes y citas para trabajar, y la clave de esas cuentas es pública. El registro y la política de privacidad lo advierten («usa un nombre ficticio»); las reglas no pueden separar datos «reales» de «de demostración» sin marcar cada documento (riesgo R14 del [informe QA](../QA_REPORT.md)). La demo no es para datos reales de nadie.
- El personal demo también puede cancelar citas y registrar penalizaciones de otros usuarios (misma causa).
- El administrador demo puede crear y editar especialidades y tarifas: es una función que se quiere mostrar. Las citas ya agendadas conservan su precio y se puede revertir, pero también se podría poner un nombre ofensivo: si lo ves, corrígelo con tu administrador real.
- El texto libre (diagnósticos, adendas, datos de citas) también se puede ensuciar. Las historias clínicas no se pueden editar desde la web (son inmutables): se limpian desde la consola de Firebase.
- Alguien con las claves públicas podría gastar la cuota diaria gratuita de Firebase (Spark). El servicio se detiene hasta el día siguiente; no genera cobros. No hay App Check (R3).
- El formulario «¿Olvidaste tu contraseña?» puede enviar correos de restablecimiento al Gmail exclusivo de la demo (molesto, no peligroso). Por eso ese Gmail no debe ser tuyo de verdad.
- **Cualquiera con la clave puede cambiar la contraseña de una cuenta demo o borrarla con la API de Firebase Auth** (se comprobó en el emulador). Las reglas de Firestore no gobiernan Firebase Auth y en el plan gratuito no hay funciones de bloqueo, así que no se puede impedir: el botón de esa cuenta deja de funcionar para todos hasta que la restablezcas. `npm run verificar:demo` lo detecta (falla el inicio de sesión) y la [guía](GUIA_PUESTA_EN_MARCHA.md#83-si-alguien-daña-una-cuenta-demo) explica cómo recuperarla.
- Cualquiera con la clave puede entrar a las cuentas. Es intencional: son públicas.

> **Corrección.** La primera versión de este documento decía que los límites eran solo de interfaz y que «lo peor que puede hacer [un visitante técnico] es lo que haría cualquier administrador». Era inexacto: con la clave pública se podía desactivar al administrador real (dejar al dueño fuera) o promover cuentas. La auditoría lo demostró y lo cerró en las reglas (informe QA, hallazgo 34).
