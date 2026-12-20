import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { Badge, Card, Status, useAsync } from '../components/ui';
import { atenderCita, cambiarEstadoCita, cancelarCita, crearPenalizacion, getCitas, getPenalizaciones } from '../lib/db';
import { cop } from '../lib/format';
import { horasHastaCita, montoPenalizacion } from '../lib/penalizaciones';
import type { Cita } from '../types';

export default function Citas() {
  const { user } = useAuth();
  const u = user!;
  const { data, error, loading, reload } = useAsync(() => getCitas(u), [u.id]);
  const pens = useAsync(() => (u.rol === 'admin' || u.rol === 'recepcion' ? getPenalizaciones(u) : Promise.resolve([])), [u.id]);
  const penalizadas = new Set(pens.data?.map((p) => p.citaId));
  const [msg, setMsg] = useState('');
  const [atendiendo, setAtendiendo] = useState<Cita | null>(null);
  const staff = u.rol === 'admin' || u.rol === 'recepcion';

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); setMsg(ok); reload(); } catch (e) { setMsg(e instanceof Error ? e.message : 'Error'); }
  };
  const citas = [...(data ?? [])].sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));

  return (
    <Card title="Citas">
      {msg && <p role="status" className="notice">{msg}</p>}
      <Status loading={loading} error={error} empty={!loading && !citas.length} />
      <div className="table-wrap"><table>
        <thead><tr><th>Fecha</th><th>Hora</th><th>Paciente</th><th>Médico</th><th>Monto</th><th>Estado</th><th>Acciones</th></tr></thead>
        <tbody>{citas.map((c) => (
          <tr key={c.id}>
            <td>{c.fecha}</td><td>{c.hora}</td><td>{c.pacienteNombre}</td><td>{c.medicoNombre}</td>
            <td>{cop(c.monto)}</td><td><Badge value={c.estado} /></td>
            <td><div className="actions">
              {c.estado === 'pendiente' && (staff || u.rol === 'medico') && <button onClick={() => run(() => cambiarEstadoCita(c.id, 'confirmada'), 'Cita confirmada')}>Confirmar</button>}
              {(c.estado === 'pendiente' || c.estado === 'confirmada') && (u.rol === 'paciente' || staff) && (
                <button className="danger" onClick={() => {
                  const h = horasHastaCita(c.fecha, c.hora);
                  const pen = montoPenalizacion(c.monto, c.fecha, c.hora);
                  if (u.rol === 'paciente' && pen > 0 && !confirm(`Faltan ${Math.max(0, Math.round(h))} h para la cita. Cancelar con menos de 24 h puede generar una penalización de ${cop(pen)}. ¿Continuar?`)) return;
                  run(() => cancelarCita(c, u.rol === 'paciente' ? 'paciente' : 'personal'), 'Cita cancelada');
                }}>Cancelar</button>
              )}
              {c.estado === 'confirmada' && u.rol === 'medico' && <button onClick={() => setAtendiendo(c)}>Atender</button>}
              {c.estado === 'confirmada' && staff && <button onClick={() => run(() => cambiarEstadoCita(c.id, 'no_asistio'), 'Marcada como no asistió')}>No asistió</button>}
              {c.estado === 'cancelada' && c.canceladaPor === 'paciente' && staff && !penalizadas.has(c.id) && (
                <button onClick={() => run(async () => {
                  const when = c.canceladaEn?.toDate() ?? new Date();
                  const monto = montoPenalizacion(c.monto, c.fecha, c.hora, when);
                  if (!monto) throw new Error('Cancelación con 24 h o más de antelación: no hay penalización.');
                  await crearPenalizacion({ pacienteId: c.pacienteId, citaId: c.id, citaFecha: c.fecha, citaHora: c.hora, monto, motivo: 'Cancelación con menos de 24 h', estado: 'pendiente' });
                pens.reload();
                }, 'Penalización aplicada')}>Evaluar penalización</button>
              )}
            </div></td>
          </tr>))}
        </tbody>
      </table></div>
      {atendiendo && <Atencion cita={atendiendo} onClose={() => setAtendiendo(null)}
        onSave={(d, r) => run(async () => {
          await atenderCita({ citaId: atendiendo.id, pacienteId: atendiendo.pacienteId, medicoId: u.id, diagnostico: d, receta: r });
          setAtendiendo(null);
        }, 'Historia clínica registrada')} />}
    </Card>
  );
}

function Atencion({ cita, onClose, onSave }: { cita: Cita; onClose: () => void; onSave: (d: string, r: string) => void }) {
  const [d, setD] = useState(''); const [r, setR] = useState('');
  return (
    <form className="card inner" onSubmit={(e) => { e.preventDefault(); onSave(d, r); }}>
      <h3>Atención: {cita.pacienteNombre}</h3>
      <label>Diagnóstico<textarea required maxLength={2000} value={d} onChange={(e) => setD(e.target.value)} /></label>
      <label>Receta<textarea maxLength={2000} value={r} onChange={(e) => setR(e.target.value)} /></label>
      <div className="actions"><button type="submit">Guardar y cerrar cita</button><button type="button" className="link" onClick={onClose}>Cancelar</button></div>
    </form>
  );
}
