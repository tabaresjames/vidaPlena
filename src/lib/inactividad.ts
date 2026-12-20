/**
 * Cierra la sesión tras un rato sin actividad (equipos compartidos en recepción, consultorios).
 * Compara marcas de tiempo (no un temporizador largo), así también funciona si el equipo estuvo suspendido.
 */
export const MINUTOS_INACTIVIDAD = 30;

export function vigilarInactividad(ms: number, alExpirar: () => void, revisarCadaMs = 30_000) {
  let ultima = Date.now();
  const id = setInterval(() => {
    if (Date.now() - ultima >= ms) {
      clearInterval(id);
      alExpirar();
    }
  }, revisarCadaMs);
  return {
    /** Llamar ante cualquier interacción de la persona. */
    actividad: () => {
      ultima = Date.now();
    },
    detener: () => clearInterval(id),
  };
}
