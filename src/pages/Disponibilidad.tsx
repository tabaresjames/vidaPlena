import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import { Card, Status, useAsync } from '../components/ui';
import { agregarVentana, getMisDisponibilidades, getReservasMedicoDia, quitarDia } from '../lib/db';
import { fechasSemanales, seSolapan, toMinutes } from '../lib/slots';

export default function Disponibilidad() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useAsync(() => getMisDisponibilidades(user!.id), [user!.id]);
  const [fecha, setFecha] = useState('');
  const [ini, setIni] = useState('08:00');
  const [fin, setFin] = useState('12:00');
  const [semanas, setSemanas] = useState(1);
  const [msg, setMsg] = useState('');
  const hoy = new Date().toLocaleDateString('en-CA');

  async function add(e: FormEvent) {
    e.preventDefault();
    setMsg('');
    if (toMinutes(fin) <= toMinutes(ini)) return setMsg('La hora fin debe ser posterior a la hora inicio.');
    const v = { horaInicio: ini, horaFin: fin };
    const agregadas: string[] = [];
    const omitidas: string[] = [];
    try {
      for (const f of fechasSemanales(fecha, semanas)) {
        if (data?.some((d) => d.fecha === f && d.ventanas.some((w) => seSolapan(w, v)))) {
          omitidas.push(f);
          continue;
        }
        await agregarVentana(user!.id, f, v);
        agregadas.push(f);
      }
      setMsg(
        `Se añadió disponibilidad en ${agregadas.length} día(s)` +
          (omitidas.length ? `; se omitieron ${omitidas.length} por solaparse (${omitidas.join(', ')}).` : '.'),
      );
      reload();
    } catch (x) {
      setMsg(x instanceof Error ? x.message : 'Error');
    }
  }

  async function quitar(f: string) {
    setMsg('');
    try {
      const ocupados = await getReservasMedicoDia(user!.id, f);
      if (ocupados.size)
        return setMsg(`El ${f} tiene ${ocupados.size} cita(s) reservada(s). Cancélalas antes de quitar el día.`);
      await quitarDia(user!.id, f);
      reload();
    } catch (x) {
      setMsg(x instanceof Error ? x.message : 'Error');
    }
  }

  return (
    <Card title="Mi disponibilidad">
      <form onSubmit={add} className="row">
        <label>
          Fecha
          <input required type="date" min={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </label>
        <label>
          Inicio
          <input required type="time" value={ini} onChange={(e) => setIni(e.target.value)} />
        </label>
        <label>
          Fin
          <input required type="time" value={fin} onChange={(e) => setFin(e.target.value)} />
        </label>
        <label>
          Repetir cada semana durante
          <input
            type="number"
            min={1}
            max={12}
            value={semanas}
            onChange={(e) => setSemanas(Math.min(12, Math.max(1, Number(e.target.value) || 1)))}
          />
          <span className="muted"> semana(s)</span>
        </label>
        <button type="submit">Añadir</button>
      </form>
      {msg && (
        <p role="status" className="notice">
          {msg}
        </p>
      )}
      <Status loading={loading} error={error} empty={!loading && !data?.length} />
      <ul className="plain">
        {[...(data ?? [])]
          .sort((a, b) => a.fecha.localeCompare(b.fecha))
          .map((d) => (
            <li key={d.id}>
              {d.fecha}: {d.ventanas.map((v) => `${v.horaInicio}–${v.horaFin}`).join(' · ')}{' '}
              <button className="link" onClick={() => quitar(d.fecha)} aria-label={`Quitar el día ${d.fecha}`}>
                Quitar día
              </button>
            </li>
          ))}
      </ul>
    </Card>
  );
}
