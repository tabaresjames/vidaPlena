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

export const Card = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section className="card">
    {title && <h2>{title}</h2>}
    {children}
  </section>
);
export const Status = ({ loading, error, empty }: { loading: boolean; error: string | null; empty?: boolean }) =>
  loading ? (
    <p role="status">Cargando…</p>
  ) : error ? (
    <p role="alert" className="error">
      {error}
    </p>
  ) : empty ? (
    <p className="muted">Sin registros.</p>
  ) : null;
export const Badge = ({ value }: { value: string }) => (
  <span className={`badge badge-${value}`}>{value.replace('_', ' ')}</span>
);
