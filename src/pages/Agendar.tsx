import { mensajeError } from '../lib/errores';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { Card, Status, useAsync } from '../components/ui';
import {
  agendarCita,
  getDisponibilidad,
  getEspecialidades,
  getMedicos,
  getReservasMedicoDia,
  getUsuariosPorRol,
} from '../lib/db';
import { cop } from '../lib/format';
import { slotsLibres } from '../lib/slots';

export default function Agendar() {
  const { user } = useAuth();
  const u = user!;
  const esp = useAsync(getEspecialidades, []);
  const med = useAsync(getMedicos, []);
  const staff = u.rol === 'admin' || u.rol === 'recepcion';
  const pacs = useAsync(() => (staff ? getUsuariosPorRol('paciente') : Promise.resolve([])), [staff]);
  const [pacId, setPacId] = useState('');
  const [espId, setEspId] = useState('');
  const [medId, setMedId] = useState('');
  const [fecha, setFecha] = useState('');
  const [loaded, setLoaded] = useState<{ key: string; list: string[] }>({ key: '', list: [] });
  const key = `${medId}|${fecha}`;
  const slots = loaded.key === key ? loaded.list : [];
  const setSlots = (fn: (s: string[]) => string[]) => setLoaded((l) => ({ ...l, list: fn(l.list) }));
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const hoy = new Date().toLocaleDateString('en-CA');

  const medicos = useMemo(
    () => (med.data ?? []).filter((m) => !espId || m.especialidadId === espId),
    [med.data, espId],
  );
  const especialidad = esp.data?.find((e) => e.id === espId);
  const medico = med.data?.find((m) => m.id === medId);

  useEffect(() => {
    if (!medId || !fecha) return;
    let vivo = true;
    (async () => {
      const [disp, ocupados] = await Promise.all([getDisponibilidad(medId, fecha), getReservasMedicoDia(medId, fecha)]);
      const ventanas = disp?.ventanas ?? [];
      if (vivo) setLoaded({ key: `${medId}|${fecha}`, list: slotsLibres(ventanas, ocupados, { fecha }) });
    })().catch((e) => setMsg(mensajeError(e)));
    return () => {
      vivo = false;
    };
  }, [medId, fecha]);

  async function reservar(hora: string) {
    if (!medico || !especialidad) return;
    const paciente = staff ? pacs.data?.find((x) => x.id === pacId) : u;
    if (!paciente) {
      setMsg('Seleccione el paciente.');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      await agendarCita({
        pacienteId: paciente.id,
        pacienteNombre: `${paciente.nombre} ${paciente.apellido}`,
        medicoId: medico.id,
        medicoNombre: `${medico.nombre} ${medico.apellido}`,
        especialidadId: espId,
        fecha,
        hora,
        monto: especialidad.tarifaBase,
      });
      setMsg(`✅ Cita reservada el ${fecha} a las ${hora}.`);
      setSlots((s) => s.filter((x) => x !== hora));
    } catch {
      setMsg('Ese horario acaba de ser reservado por otra persona. Elige otro.');
      setSlots((s) => s.filter((x) => x !== hora));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Agendar cita">
      <Status loading={esp.loading || med.loading} error={esp.error || med.error} />
      {staff && (
        <label>
          Paciente
          <select value={pacId} onChange={(e) => setPacId(e.target.value)}>
            <option value="">Seleccione…</option>
            {pacs.data?.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nombre} {x.apellido}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Especialidad
        <select
          value={espId}
          onChange={(e) => {
            setEspId(e.target.value);
            setMedId('');
          }}
        >
          <option value="">Seleccione…</option>
          {esp.data?.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nombre} — {cop(e.tarifaBase)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Médico
        <select value={medId} onChange={(e) => setMedId(e.target.value)} disabled={!espId}>
          <option value="">Seleccione…</option>
          {medicos.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre} {m.apellido}
            </option>
          ))}
        </select>
      </label>
      <label>
        Fecha
        <input type="date" min={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} disabled={!medId} />
      </label>
      {msg && (
        <p role="status" className="notice">
          {msg}
        </p>
      )}
      {medId &&
        fecha &&
        (slots.length ? (
          <div className="slots" role="group" aria-label="Horarios disponibles">
            {slots.map((h) => (
              <button key={h} disabled={busy} onClick={() => reservar(h)}>
                {h}
              </button>
            ))}
          </div>
        ) : (
          <p className="muted">No hay horarios disponibles ese día.</p>
        ))}
    </Card>
  );
}
