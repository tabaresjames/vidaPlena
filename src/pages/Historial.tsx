import { useAuth } from '../auth/AuthContext';
import { Card, Status, useAsync } from '../components/ui';
import { getHistoriales } from '../lib/db';

export default function Historial() {
  const { user } = useAuth();
  const { data, error, loading } = useAsync(() => getHistoriales(user!), [user!.id]);
  return (
    <Card title="Historia clínica">
      <Status loading={loading} error={error} empty={!loading && !data?.length} />
      {/* React escapa el texto por defecto: no hay riesgo de XSS como con innerHTML */}
      {data?.map((h) => (
        <article key={h.id} className="card inner">
          <p><strong>Diagnóstico:</strong> {h.diagnostico}</p>
          <p><strong>Receta:</strong> {h.receta || '—'}</p>
        </article>))}
    </Card>
  );
}
