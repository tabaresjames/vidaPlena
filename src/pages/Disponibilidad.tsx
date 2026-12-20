import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import { Card, Status, useAsync } from '../components/ui';
import { agregarVentana, getMisDisponibilidades } from '../lib/db';
import { seSolapan, toMinutes } from '../lib/slots';

export default function Disponibilidad() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useAsync(() => getMisDisponibilidades(user!.id), [user!.id]);
  const [fecha, setFecha] = useState(''); const [ini, setIni] = useState('08:00'); const [fin, setFin] = useState('12:00');
  const [msg, setMsg] = useState('');
  const hoy = new Date().toLocaleDateString('en-CA');

  async function add(e: FormEvent) {
    e.preventDefault(); setMsg('');
    if (toMinutes(fin) <= toMinutes(ini)) return setMsg('La hora fin debe ser posterior a la hora inicio.');
    if (data?.some((d) => d.fecha === fecha && d.ventanas.some((v) => seSolapan(v, { horaInicio: ini, horaFin: fin })))) return setMsg('Ese horario se solapa con otro ya registrado.');
    try { await agregarVentana(user!.id, fecha, { horaInicio: ini, horaFin: fin }); reload(); }
    catch (x) { setMsg(x instanceof Error ? x.message : 'Error'); }
  }
  return (
    <Card title="Mi disponibilidad">
      <form onSubmit={add} className="row">
        <input required type="date" min={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} aria-label="Fecha" />
        <input required type="time" value={ini} onChange={(e) => setIni(e.target.value)} aria-label="Hora inicio" />
        <input required type="time" value={fin} onChange={(e) => setFin(e.target.value)} aria-label="Hora fin" />
        <button type="submit">Añadir</button>
      </form>
      {msg && <p role="alert" className="error">{msg}</p>}
      <Status loading={loading} error={error} empty={!loading && !data?.length} />
      <ul>{[...(data ?? [])].sort((a, b) => a.fecha.localeCompare(b.fecha)).map((d) => <li key={d.id}>{d.fecha}: {d.ventanas.map((v) => `${v.horaInicio}–${v.horaFin}`).join(' · ')}</li>)}</ul>
    </Card>
  );
}
