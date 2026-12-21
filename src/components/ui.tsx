import { mensajeError } from '../lib/errores';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

/** Carga asíncrona con estados de carga/error (sustituye a los alert/console.log del código original). */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean }>({
    data: null,
    error: null,
    loading: true,
  });
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  const depsKey = JSON.stringify(deps);
  useEffect(() => {
    let vivo = true;
    fnRef
      .current()
      .then((data) => vivo && setState({ data, error: null, loading: false }))
      .catch((e) => vivo && setState({ data: null, error: mensajeError(e), loading: false }));
    return () => {
      vivo = false;
    };
  }, [depsKey, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

export interface AvisoEstado {
  tipo: 'ok' | 'error';
  texto: string;
}

/**
 * Ejecuta una acción del usuario con protección contra doble clic (`busy`) y un aviso de resultado.
 * Si ya hay una acción en curso, ignora la nueva: evita duplicar reservas, pagos o penalizaciones.
 */
export function useAccion() {
  const [busy, setBusy] = useState(false);
  const [aviso, setAviso] = useState<AvisoEstado | null>(null);
  const enCurso = useRef(false);
  const ejecutar = useCallback(async (fn: () => Promise<unknown>, ok?: string): Promise<boolean> => {
    if (enCurso.current) return false;
    enCurso.current = true;
    setBusy(true);
    setAviso(null);
    try {
      await fn();
      if (ok) setAviso({ tipo: 'ok', texto: ok });
      return true;
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeError(e) });
      return false;
    } finally {
      enCurso.current = false;
      setBusy(false);
    }
  }, []);
  const avisar = useCallback((tipo: AvisoEstado['tipo'], texto: string) => setAviso({ tipo, texto }), []);
  const limpiar = useCallback(() => setAviso(null), []);
  return { busy, aviso, ejecutar, avisar, limpiar };
}

/** Mensaje de resultado: "ok" se anuncia como estado y "error" como alerta (lectores de pantalla). */
export const Aviso = ({ aviso }: { aviso: AvisoEstado | null }) =>
  aviso ? (
    <p
      role={aviso.tipo === 'error' ? 'alert' : 'status'}
      className={aviso.tipo === 'error' ? 'notice error' : 'notice'}
    >
      {aviso.texto}
    </p>
  ) : null;

export const Card = ({ title, children, actions }: { title?: string; children: ReactNode; actions?: ReactNode }) => (
  <section className="card">
    {(title || actions) && (
      <div className="card-head">
        {title && <h2>{title}</h2>}
        {actions && <div className="actions">{actions}</div>}
      </div>
    )}
    {children}
  </section>
);

export const Status = ({
  loading,
  error,
  empty,
  emptyText = 'Sin registros.',
}: {
  loading: boolean;
  error: string | null;
  empty?: boolean;
  emptyText?: string;
}) =>
  loading ? (
    <p role="status">Cargando…</p>
  ) : error ? (
    <p role="alert" className="error">
      {error}
    </p>
  ) : empty ? (
    <p className="muted">{emptyText}</p>
  ) : null;

/** Estado vacío con explicación y, si aplica, el siguiente paso. */
export const Vacio = ({ titulo, texto, children }: { titulo: string; texto?: string; children?: ReactNode }) => (
  <div className="empty">
    <strong>{titulo}</strong>
    {texto && <p className="muted">{texto}</p>}
    {children}
  </div>
);

const ETIQUETAS: Record<string, string> = {
  pendiente: 'Pendiente',
  confirmada: 'Confirmada',
  cancelada: 'Cancelada',
  realizada: 'Realizada',
  no_asistio: 'No asistió',
  pagada: 'Pagada',
  anulada: 'Anulada',
  activo: 'Activo',
  inactivo: 'Inactivo',
  activa: 'Activa',
  inactiva: 'Inactiva',
  vencida: 'Por cerrar',
};
export const etiqueta = (v: string) => ETIQUETAS[v] ?? v;
export const Badge = ({ value }: { value: string }) => (
  <span className={`badge badge-${value}`}>{etiqueta(value)}</span>
);

/** Filtros rápidos (botones con aria-pressed: son filtros, no navegación). */
export function Filtros<T extends string>({
  opciones,
  valor,
  onChange,
  etiquetaGrupo,
}: {
  opciones: { id: T; texto: string; n?: number }[];
  valor: T;
  onChange: (v: T) => void;
  etiquetaGrupo: string;
}) {
  return (
    <div className="chips" role="group" aria-label={etiquetaGrupo}>
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          className={`chip${valor === o.id ? ' on' : ''}`}
          aria-pressed={valor === o.id}
          onClick={() => onChange(o.id)}
        >
          {o.texto}
          {o.n !== undefined && <span className="chip-n">{o.n}</span>}
        </button>
      ))}
    </div>
  );
}
