# Clínica Vida Plena

Aplicación web académica para administrar información y procesos de una clínica. Este repositorio conserva la versión inicial del proyecto y servirá como base para documentar y desarrollar mejoras.

## Tecnologías

- HTML, CSS y JavaScript sin framework.
- Firebase Firestore mediante Firebase SDK compat 9.6.10.
- Flatpickr cargado desde jsDelivr.

## Módulos incluidos

- `index.html`: interfaz principal.
- `administracion.html`: panel de administración.
- `citas.html`: gestión de citas.
- `historial.html`: historial de citas.
- `penalizaciones.html`: interfaz de penalizaciones.
- Archivos JavaScript y CSS asociados a los módulos.

## Ejecución local

Abre una terminal en la carpeta del proyecto y ejecuta:

```powershell
py -m http.server 8080
```

Luego visita <http://localhost:8080>.

También existe una configuración de depuración de VS Code que espera el sitio en ese puerto.

## Estado inicial

Este código es un prototipo en desarrollo. Algunas páginas hacen referencia a recursos que no están incluidos todavía (`usuarios.js`, `style.css` y `js/penalizaciones.js`); se deben revisar al comenzar la etapa de mejoras.

La configuración del cliente Firebase está en `firebase-init.js`. Antes de usar datos reales, verifica las reglas de seguridad de Firestore y limita el acceso de acuerdo con la autenticación y los permisos de la aplicación. No agregues credenciales administrativas ni claves privadas al repositorio.

## Próximas mejoras

- Completar y validar las dependencias referenciadas por cada página.
- Añadir autenticación y permisos por rol.
- Revisar validaciones, manejo de errores y diseño adaptable.
- Documentar el modelo de datos y las reglas de Firestore.
- Incorporar pruebas y un flujo de despliegue.
