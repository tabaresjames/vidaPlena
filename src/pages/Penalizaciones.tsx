import { useAuth } from '../auth/AuthContext';
import { Badge, Card, Status, useAsync } from '../components/ui';
import { cambiarEstadoPenalizacion, getPenalizaciones } from '../lib/db';
import { cop } from '../lib/format';

export default function Penalizaciones() {
  const { user } = useAuth();
  const u = user!;
  const { data, error, loading, reload } = useAsync(() => getPenalizaciones(u), [u.id]);
  const staff = u.rol === 'admin' || u.rol === 'recepcion';
  return (
    <Card title="Penalizaciones">
      <p className="muted">
        Regla: cancelar con menos de 24 h de antelación genera una penalización del 20 % de la tarifa. Las
        penalizaciones no se borran: se anulan.
      </p>
      <Status loading={loading} error={error} empty={!loading && !data?.length} />
      <div className="table-wrap">
        <table className="stack">
          <thead>
            <tr>
              <th>Cita (fecha)</th>
              <th>Monto</th>
              <th>Motivo</th>
              <th>Estado</th>
              {staff && <th />}
            </tr>
          </thead>
          <tbody>
            {data?.map((p) => (
              <tr key={p.id}>
                <td data-label="Cita">{p.citaFecha ? `${p.citaFecha} ${p.citaHora ?? ''}` : p.citaId.slice(0, 6)}</td>
                <td data-label="Monto">{cop(p.monto)}</td>
                <td data-label="Motivo">{p.motivo}</td>
                <td data-label="Estado">
                  <Badge value={p.estado} />
                </td>
                {staff && (
                  <td data-label="Acciones">
                    <div className="actions">
                      {p.estado === 'pendiente' && (
                        <>
                          <button
                            onClick={async () => {
                              await cambiarEstadoPenalizacion(p.id, 'pagada');
                              reload();
                            }}
                          >
                            Marcar pagada
                          </button>
                          <button
                            className="danger"
                            onClick={async () => {
                              await cambiarEstadoPenalizacion(p.id, 'anulada');
                              reload();
                            }}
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
        </table>
      </div>
    </Card>
  );
}
