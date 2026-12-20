/**
 * Traduce errores técnicos (Firebase Auth / Firestore / red) a mensajes que una persona entienda.
 * Regla de seguridad: en el inicio de sesión NO se distingue entre "correo inexistente" y "clave incorrecta",
 * para no revelar qué correos están registrados.
 */
const MENSAJES: Record<string, string> = {
  // Autenticación
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/user-not-found': 'Correo o contraseña incorrectos.',
  'auth/invalid-email': 'El correo no tiene un formato válido.',
  'auth/missing-password': 'Escribe tu contraseña.',
  'auth/email-already-in-use': 'Ya existe una cuenta con ese correo. Inicia sesión o usa otro correo.',
  'auth/weak-password': 'La contraseña es muy débil. Usa al menos 8 caracteres.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
  'auth/user-disabled': 'Tu cuenta está desactivada. Contacta a la clínica.',
  'auth/network-request-failed': 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',
  'auth/operation-not-allowed': 'El inicio de sesión con correo no está habilitado. Contacta al administrador.',
  'auth/configuration-not-found': 'El servicio de autenticación no está configurado. Contacta al administrador.',
  'auth/invalid-api-key': 'La aplicación no está configurada correctamente. Contacta al administrador.',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
    'La aplicación no está configurada correctamente. Contacta al administrador.',
  'auth/requires-recent-login': 'Por seguridad, vuelve a iniciar sesión para continuar.',
  'auth/popup-closed-by-user': 'Se cerró la ventana antes de terminar.',
  // Firestore
  'permission-denied': 'No tienes permiso para realizar esta acción.',
  unauthenticated: 'Tu sesión expiró. Inicia sesión de nuevo.',
  unavailable: 'El servicio no está disponible en este momento. Inténtalo de nuevo en unos segundos.',
  'deadline-exceeded': 'La operación tardó demasiado. Inténtalo de nuevo.',
  'not-found': 'No se encontró la información solicitada.',
  'already-exists': 'Ese registro ya existe.',
  'failed-precondition':
    'No se pudo completar la operación porque los datos cambiaron. Actualiza la página e inténtalo de nuevo.',
  'resource-exhausted': 'Se alcanzó el límite de uso del servicio. Inténtalo más tarde.',
  aborted: 'La operación se interrumpió por un conflicto. Inténtalo de nuevo.',
  cancelled: 'La operación fue cancelada.',
};

const GENERICO = 'Ocurrió un error inesperado. Inténtalo de nuevo; si continúa, contacta a la clínica.';

export function mensajeError(e: unknown): string {
  if (e && typeof e === 'object') {
    const code = (e as { code?: unknown }).code;
    if (typeof code === 'string') {
      const limpio = code.replace(/^firestore\//, '');
      if (MENSAJES[code]) return MENSAJES[code];
      if (MENSAJES[limpio]) return MENSAJES[limpio];
    }
    // Errores propios de la app (los lanzamos nosotros, ya están en español y son seguros de mostrar).
    if (e instanceof Error && !/firebase|firestore|auth\/|\bcode\b|\{|\}/i.test(e.message)) return e.message;
  }
  return GENERICO;
}
