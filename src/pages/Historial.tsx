import { useAuth } from '../auth/AuthContext';
import { Card, Status, useAsync } from '../components/ui';
import { getCitas, getHistoriales } from '../lib/db';

export default function Historial() {
  const { user } = useAuth();
  const u = user!;
  const { data, error, loading } = useAsync(async () => {
    const [hs, citas] = await Promise.all([getHistoriales(u), getCitas(u)]);
    const porId = new Map(citas.map((c) => [c.id, c]));
    return hs
      .map((h) => ({ ...h, cita: porId.get(h.citaId) }))
      .sort((a, b) => `${b.cita?.fecha}${b.cita?.hora}`.localeCompare(`${a.cita?.fecha}${a.cita?.hora}`));
  }, [u.id]);

  return (
    <Card title="Historia clínica">
      <p className="muted no-print">Use «Descargar PDF» y elija «Guardar como PDF» en el cuadro de impresión.</p>
      <Status loading={loading} error={error} empty={!loading && !data?.length} />
      {/* React escapa el texto por defecto: no hay riesgo de XSS como con innerHTML */}
      {data?.map((h) => (
        <article key={h.id} className="card inner registro">
          <header>
            <strong>Vida Plena · Registro de atención</strong>
            <span>{h.cita ? `${h.cita.fecha} ${h.cita.hora}` : ''}</span>
          </header>
          {h.cita && (
            <p>
              <strong>Paciente:</strong> {h.cita.pacienteNombre} · <strong>Médico:</strong> {h.cita.medicoNombre}
            </p>
          )}
          <p>
            <strong>Diagnóstico:</strong> {h.diagnostico}
          </p>
          <p>
            <strong>Receta:</strong> {h.receta || '—'}
          </p>
          <p className="no-print">
            <button onClick={() => window.print()}>Descargar PDF</button>
          </p>
        </article>
      ))}
    </Card>
  );
}
