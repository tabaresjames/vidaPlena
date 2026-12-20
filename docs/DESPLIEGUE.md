# Despliegue gratuito (plan Spark de Firebase)

Todo el proyecto funciona en el plan **Spark (gratis, sin tarjeta)**: Authentication, Firestore y Hosting.
Cloud Functions **no** está disponible en Spark; por eso la penalización la aplica recepción con un clic y los
recordatorios por correo quedan fuera de esta versión.

Cuotas gratuitas relevantes: Firestore 1 GiB, 50 000 lecturas y 20 000 escrituras por día; Hosting 10 GB y ~360 MB/día de transferencia.

## Pasos

1. Crear el proyecto en <https://console.firebase.google.com> (sin Google Analytics, plan Spark).
2. Agregar una app web (`</>`) y copiar la configuración a `.env.local` (ver `.env.example`, con `VITE_USE_EMULATORS=false`).
3. Authentication → Método de acceso → activar **Correo electrónico/contraseña**.
4. Firestore Database → Crear base de datos → **modo producción** (las reglas reales se despliegan en el paso 6).
5. `npx firebase login` y `npx firebase use --add` (elegir el proyecto; crea `.firebaserc`).
6. `npm run deploy` publica reglas, índices y la app en Hosting.
7. Crear el primer administrador: registrarse en la app y, en la consola de Firestore, cambiar `rol` a `admin` en `users/{uid}`
   (la consola no pasa por las reglas; es la única vía y es intencional).
