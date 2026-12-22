# Demo pública: acceso rápido para quien evalúa el proyecto

En el login aparece «¿Solo quieres explorar?» con cuatro botones (paciente, médico, recepción y administrador). Quien visita no necesita registrarse ni verificar un correo.

## Cómo funciona

- Los botones inician sesión con cuentas reales de Firebase Auth. No hay ningún atajo en las reglas: son usuarios normales con su rol.
- **En el emulador** (`npm run dev:emu`) usan los usuarios de `npm run seed` y funcionan solos.
- **En producción** el código no trae correos ni clave: salen de variables `VITE_DEMO_*` en `.env.local` al compilar (ver `.env.example`). Si faltan, los botones no aparecen.
- Las cuentas de demo tienen límites **en la interfaz**: no cambian contraseña, no cambian roles, no desactivan usuarios ni especialidades. Así nadie bloquea la demo para el siguiente visitante. Los límites no son reglas del servidor (ver «Qué no protege»).

## Puesta en marcha en producción (una sola vez)

1. **Crea una cuenta de Gmail exclusiva para la demo** (por ejemplo `vidaplena.demo@gmail.com`). Los correos de las cuentas terminan en el JavaScript público y en los documentos de usuarios que ve el administrador de demostración: no uses tu correo personal.
2. Con esa cuenta y alias `+paciente`, `+medico`, `+recepcion`, `+admin`, regístrate cuatro veces en la app (todas con la **misma clave**) y verifica cada correo.
3. Entra con tu administrador real y, en **Administración → Usuarios**, cambia el rol de tres de ellas (médico con especialidad, recepción y administrador). La de paciente queda como está.
4. Carga la agenda del médico demo (**Disponibilidad**) y crea algunas citas para que haya qué ver.
5. En `.env.local` (no se sube a GitHub):

   ```
   VITE_DEMO_PASSWORD=la-clave-de-las-cuentas-demo
   VITE_DEMO_EMAIL_PACIENTE=vidaplena.demo+paciente@gmail.com
   VITE_DEMO_EMAIL_MEDICO=vidaplena.demo+medico@gmail.com
   VITE_DEMO_EMAIL_RECEPCION=vidaplena.demo+recepcion@gmail.com
   VITE_DEMO_EMAIL_ADMIN=vidaplena.demo+admin@gmail.com
   ```

6. `npm run deploy`.

## Qué no protege

- Un visitante con conocimientos técnicos puede saltarse los límites de la interfaz con las herramientas del navegador, porque las reglas del servidor no distinguen «cuenta de demo». Lo peor que puede hacer es lo que haría cualquier administrador: por eso la demo no tiene datos reales ni la clave de nada importante.
- Los datos se ensucian con el uso. Se pueden limpiar a mano desde la consola de Firebase o rehaciendo los datos de ejemplo.
- Cualquiera con la clave puede entrar a las cuentas. Es intencional: son públicas.
