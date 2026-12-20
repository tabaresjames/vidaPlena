import { useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { Card, Status, useAsync } from '../components/ui';
import { getCitas, getEspecialidades, getPenalizaciones } from '../lib/db';
import { cop } from '../lib/format';
import { calcularResumen, filtrarPorFecha, pct } from '../lib/metricas';

const dias = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toLocaleDateString('en-CA');
};

function Bars({ title, rows }: { title: string; rows: { label: string; value: number; text: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <Card title={title}>
      {rows.length === 0 && <p className="muted">Sin datos en el periodo.</p>}
      <ul className="bars">
        {rows.map((r) => (
          <li key={r.label}>
            <span className="bar-label">{r.label}</span>
            <span className="bar-track" aria-hidden="true">
              <span className="bar-fill" style={{ width: `${(r.value / max) * 100}%` }} />
            </span>
            <span className="bar-value">{r.text}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const u = user!;
  const [rango, setRango] = useState<'30' | '90' | 'todo'>('30');
  const datos = useAsync(async () => {
    const [citas, pens, esp] = await Promise.all([getCitas(u), getPenalizaciones(u), getEspecialidades()]);
    return { citas, pens, esp };
  }, [u.id]);

  const resumen = useMemo(() => {
    if (!datos.data) return null;
    const { citas, pens, esp } = datos.data;
    const nombre = (id: string) => esp.find((e) => e.id === id)?.nombre ?? id;
    const filtradas = rango === 'todo' ? citas : filtrarPorFecha(citas, dias(Number(rango)));
    const ids = new Set(filtradas.map((c) => c.id));
    return calcularResumen(
      filtradas,
      pens.filter((p) => ids.has(p.citaId)),
      nombre,
    );
  }, [datos.data, rango]);

  return (
    <>
      <Card title="Panel de métricas">
        <label>
          Periodo
          <select value={rango} onChange={(e) => setRango(e.target.value as typeof rango)}>
            <option value="30">Últimos 30 días</option>
            <option value="90">Últimos 90 días</option>
            <option value="todo">Todo el historial</option>
          </select>
        </label>
        <Status loading={datos.loading} error={datos.error} />
        {resumen && (
          <div className="kpis">
            <div className="kpi">
              <span>Citas</span>
              <strong>{resumen.total}</strong>
            </div>
            <div className="kpi">
              <span>Ingresos (realizadas)</span>
              <strong>{cop(resumen.ingresos)}</strong>
            </div>
            <div className="kpi">
              <span>Ingreso no percibido</span>
              <strong>{cop(resumen.ingresoPerdido)}</strong>
            </div>
            <div className="kpi">
              <span>Tasa de cancelación</span>
              <strong>{pct(resumen.tasaCancelacion)}</strong>
            </div>
            <div className="kpi">
              <span>Tasa de inasistencia</span>
              <strong>{pct(resumen.tasaInasistencia)}</strong>
            </div>
            <div className="kpi">
              <span>Penalizaciones pendientes</span>
              <strong>{cop(resumen.penalizaciones.pendiente)}</strong>
            </div>
          </div>
        )}
      </Card>
      {resumen && (
        <>
          <Bars
            title="Citas por estado"
            rows={Object.entries(resumen.porEstado).map(([k, v]) => ({
              label: k.replace('_', ' '),
              value: v,
              text: String(v),
            }))}
          />
          <Bars
            title="Citas por especialidad"
            rows={resumen.porEspecialidad.map((e) => ({
              label: e.clave,
              value: e.citas,
              text: `${e.citas} · ${cop(e.ingresos)}`,
            }))}
          />
          <Bars
            title="Citas por médico"
            rows={resumen.porMedico.map((m) => ({
              label: m.clave,
              value: m.citas,
              text: `${m.citas} (${m.realizadas} realizadas)`,
            }))}
          />
        </>
      )}
    </>
  );
}
