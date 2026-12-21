import { useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Aviso, Badge, Card, Filtros, Status, Vacio, useAccion, useAsync } from '../components/ui';
import { getPenalizaciones, resolverPenalizacion } from '../lib/db';
import { fechaLarga, hora12 } from '../lib/fechas';
import { cop } from '../lib/format';
import { HORAS_MINIMAS_CANCELACION, PORCENTAJE_INASISTENCIA, PORCENTAJE_PENALIZACION } from '../lib/penalizaciones';
import { coincide } from '../lib/texto';
import type { EstadoPenalizacion, Penalizacion } from '../types';

type Filtro = EstadoPenalizacion | 'todas';
interface Pendiente {
  p: Penalizacion;
  estado: 'pagada' | 'anulada';
}

export default function Penalizaciones() {
  const { user } = useAuth();
  const u = user!;
  const staff = u.rol === 'admin' || u.rol === 'recepcion';
  const { data, error, loading, reload } = useAsync(() => getPenalizaciones(u), [u.id]);
  const { busy, aviso, ejecutar } = useAccion();
  const [filtro, setFiltro] = useState<Filtro>('pendiente');
  const [q, setQ] = useState('');
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);

  const todas = useMemo(() => data ?? [], [data]);
  const cuenta = (e: EstadoPenalizacion) => todas.filter((p) => p.estado === e).length;
  const visibles = useMemo(
    () =>
      todas
        .filter((p) => filtro === 'todas' || p.estado === filtro)
        .filter((p) => !q.trim() || coincide(`${p.pacienteNombre ?? ''} ${p.motivo}`, q))
        .sort((a, b) => `${b.citaFecha}${b.citaHora}`.localeCompare(`${a.citaFecha}${a.citaHora}`)),
    [todas, filtro, q],
  );
  const totalPendiente = todas.filter((p) => p.estado === 'pendiente').reduce((s, p) => s + p.monto, 0);
  const totalVisible = visibles.reduce((s, p) => s + p.monto, 0);

  const cuerpo = (x: Pendiente): ReactNode => (
    <>
      <p>
        {x.estado === 'pagada' ? 'Registrar como pagada' : 'Anular'} la penalización de{' '}
        <strong>{cop(x.p.monto)}</strong>
        {x.p.pacienteNombre && (
          <>
            {' '}
            de <strong>{x.p.pacienteNombre}</strong>
          </>
        )}
        .
      </p>
      <p className="muted small">
        {x.estado === 'pagada'
          ? 'Confirma que ya recibiste el dinero. No se podrá revertir.'
          : 'Úsalo si fue un error o se concede una excepción. La penalización queda en el historial como anulada y no se podrá reactivar.'}
      </p>
    </>
  );

  return (
    <Card title="Penalizaciones">
      <p className="muted">
        Reglas: cancelar con menos de {HORAS_MINIMAS_CANCELACION} h de antelación cuesta el{' '}
        {Math.round(PORCENTAJE_PENALIZACION * 100)} % de la tarifa; no presentarse sin cancelar, el{' '}
        {Math.round(PORCENTAJE_INASISTENCIA * 100)} %. Las penalizaciones no se borran: se marcan pagadas o anuladas.
      </p>
      {u.rol === 'paciente' && totalPendiente > 0 && (
        <p className="notice aviso" role="status">
          Tienes <strong>{cop(totalPendiente)}</strong> pendientes. Puedes pagarlos en recepción en tu próxima visita.
          Si crees que es un error, comunícate con la clínica.
        </p>
      )}
      {staff && (
        <p className="notice" role="status">
          Pendiente de cobro: <strong>{cop(totalPendiente)}</strong> en {cuenta('pendiente')} penalización(es).
        </p>
      )}
      <Filtros<Filtro>
        etiquetaGrupo="Filtrar penalizaciones"
        valor={filtro}
        onChange={setFiltro}
        opciones={[
          { id: 'pendiente', texto: 'Pendientes', n: cuenta('pendiente') },
          { id: 'pagada', texto: 'Pagadas', n: cuenta('pagada') },
          { id: 'anulada', texto: 'Anuladas', n: cuenta('anulada') },
          { id: 'todas', texto: 'Todas', n: todas.length },
        ]}
      />
      {staff && todas.length > 5 && (
        <label>
          Buscar
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Paciente o motivo" />
        </label>
      )}
      <Aviso aviso={aviso} />
      <Status loading={loading} error={error} />
      {!loading && !error && visibles.length === 0 && (
        <Vacio
          titulo={todas.length === 0 ? 'No hay penalizaciones' : 'No hay penalizaciones en esta vista'}
          texto={todas.length === 0 ? '¡Todo en orden!' : undefined}
        />
      )}
      {visibles.length > 0 && (
        <div className="table-wrap">
          <table className="stack">
            <thead>
              <tr>
                {staff && <th>Paciente</th>}
                <th>Cita</th>
                <th>Monto</th>
                <th>Motivo</th>
                <th>Estado</th>
                {staff && <th>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {visibles.map((p) => (
                <tr key={p.id}>
                  {staff && <td data-label="Paciente">{p.pacienteNombre ?? '—'}</td>}
                  <td data-label="Cita">
                    {p.citaFecha
                      ? `${fechaLarga(p.citaFecha)} · ${p.citaHora ? hora12(p.citaHora) : ''}`
                      : p.citaId.slice(0, 6)}
                  </td>
                  <td data-label="Monto" className="num">
                    {cop(p.monto)}
                  </td>
                  <td data-label="Motivo">{p.motivo}</td>
                  <td data-label="Estado">
                    <Badge value={p.estado} />
                    {p.resueltaEn && (
                      <div className="muted small">{fechaLarga(p.resueltaEn.toDate().toLocaleDateString('en-CA'))}</div>
                    )}
                  </td>
                  {staff && (
                    <td data-label="Acciones">
                      <div className="actions">
                        {p.estado === 'pendiente' && (
                          <>
                            <button disabled={busy} onClick={() => setPendiente({ p, estado: 'pagada' })}>
                              Marcar pagada
                            </button>
                            <button
                              className="danger-outline"
                              disabled={busy}
                              onClick={() => setPendiente({ p, estado: 'anulada' })}
                            >
                              Anular
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                {staff && <td />}
                <td>Total de la vista</td>
                <td className="num">{cop(totalVisible)}</td>
                <td colSpan={staff ? 3 : 2} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <ConfirmDialog
        open={!!pendiente}
        title={pendiente?.estado === 'pagada' ? 'Registrar pago' : 'Anular penalización'}
        danger={pendiente?.estado === 'anulada'}
        confirmLabel={pendiente?.estado === 'pagada' ? 'Sí, registrar pago' : 'Sí, anular'}
        busy={busy}
        onCancel={() => setPendiente(null)}
        onConfirm={async () => {
          const x = pendiente!;
          await ejecutar(
            () => resolverPenalizacion(x.p.id, x.estado, u.id).then(reload),
            x.estado === 'pagada' ? 'Pago registrado.' : 'Penalización anulada.',
          );
          setPendiente(null);
        }}
      >
        {pendiente && cuerpo(pendiente)}
      </ConfirmDialog>
    </Card>
  );
}
