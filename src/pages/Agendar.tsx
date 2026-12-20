import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Aviso, Card, Status, Vacio, useAccion, useAsync } from '../components/ui';
import { choqueDeHorario, esProxima, MAX_CITAS_VIGENTES } from '../lib/citas';
import {
  agendarCita,
  getCitas,
  getCitasDe,
  getEspecialidad,
  getEspecialidades,
  getMedicos,
  getMisDisponibilidades,
  getPenalizacionesDe,
  getReservasMedicoDesde,
  getReservasMedicoDia,
  getUsuariosPorRol,
} from '../lib/db';
import { fechaCorta, fechaLarga, hora12, hoyISO, nombreDia } from '../lib/fechas';
import { cop } from '../lib/format';
import { cargoCancelacionTardia, HORAS_MINIMAS_CANCELACION, PORCENTAJE_PENALIZACION } from '../lib/penalizaciones';
import { slotsLibres } from '../lib/slots';
import { coincide } from '../lib/texto';
import { estaActiva } from '../types';

const MAX_CHIPS = 12;

export default function Agendar() {
  const { user } = useAuth();
  const u = user!;
  const navigate = useNavigate();
  const staff = u.rol === 'admin' || u.rol === 'recepcion';
  const esp = useAsync(getEspecialidades, []);
  const med = useAsync(getMedicos, []);
  const pacs = useAsync(() => (staff ? getUsuariosPorRol('paciente') : Promise.resolve([])), [staff]);
  const [busqueda, setBusqueda] = useState('');
  const [pacId, setPacId] = useState('');
  const [espId, setEspId] = useState('');
  const [medId, setMedId] = useState('');
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState<string | null>(null); // horario elegido, pendiente de confirmar
  const [exito, setExito] = useState<{ fecha: string; hora: string; medico: string } | null>(null);
  const { busy, aviso, ejecutar, limpiar } = useAccion();
  const hoy = hoyISO();
  const pacienteId = staff ? pacId : u.id;

  const activas = useMemo(() => (esp.data ?? []).filter(estaActiva), [esp.data]);
  // Solo se ofrecen especialidades activas que tengan al menos un médico activo asignado.
  const conMedicos = useMemo(
    () => activas.filter((e) => (med.data ?? []).some((m) => m.especialidadId === e.id)),
    [activas, med.data],
  );
  const medicos = useMemo(() => (med.data ?? []).filter((m) => m.especialidadId === espId), [med.data, espId]);
  const especialidad = activas.find((e) => e.id === espId);
  const medico = medicos.find((m) => m.id === medId);
  const paciente = staff ? pacs.data?.find((p) => p.id === pacId) : u;
  const pacientesVisibles = useMemo(
    () => (pacs.data ?? []).filter((p) => coincide(`${p.nombre} ${p.apellido} ${p.email}`, busqueda)),
    [pacs.data, busqueda],
  );

  // Agenda del médico elegido: días con horario publicado + reservas futuras (una sola lectura por médico).
  const agenda = useAsync(async () => {
    if (!medId) return null;
    const [dias, reservas] = await Promise.all([getMisDisponibilidades(medId), getReservasMedicoDesde(medId, hoy)]);
    const ocupados = new Map<string, Set<string>>();
    for (const r of reservas) ocupados.set(r.fecha, (ocupados.get(r.fecha) ?? new Set()).add(r.hora));
    return { dias: dias.filter((d) => d.fecha >= hoy), ocupados };
  }, [medId]);
  const libres = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const d of agenda.data?.dias ?? [])
      m.set(d.fecha, slotsLibres(d.ventanas, agenda.data?.ocupados.get(d.fecha) ?? new Set(), { fecha: d.fecha }));
    return m;
  }, [agenda.data]);
  const diasConHorario = useMemo(
    () =>
      [...libres]
        .filter(([, h]) => h.length > 0)
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(0, MAX_CHIPS)
        .map(([f, h]) => ({ fecha: f, n: h.length })),
    [libres],
  );
  const slots = fecha ? (libres.get(fecha) ?? []) : [];

  // Lo que ya tiene el paciente: choques de horario, límite de citas vigentes y penalizaciones pendientes.
  const suyo = useAsync(async () => {
    if (!pacienteId) return null;
    const [citas, pens] = await Promise.all([
      staff ? getCitasDe('pacienteId', pacienteId) : getCitas(u),
      getPenalizacionesDe(pacienteId),
    ]);
    return {
      pid: pacienteId,
      citas,
      deuda: pens.filter((p) => p.estado === 'pendiente').reduce((s, p) => s + p.monto, 0),
    };
  }, [pacienteId]);
  const propio = suyo.data?.pid === pacienteId ? suyo.data : null; // evita mostrar datos del paciente anterior
  const vigentes = (propio?.citas ?? []).filter((c) => esProxima(c)).length;
  const alLimite = !staff && vigentes >= MAX_CITAS_VIGENTES;
  const choque = hora && fecha ? choqueDeHorario(propio?.citas ?? [], fecha, hora) : undefined;

  async function reservar() {
    if (!medico || !especialidad || !paciente || !hora) return;
    const h = hora;
    await ejecutar(async () => {
      if (choqueDeHorario(propio?.citas ?? [], fecha, h))
        throw new Error('Ya existe una cita a esa hora. Elige otro horario.');
      // El precio puede haber cambiado desde que se abrió la pantalla: se relee antes de reservar.
      const fresca = await getEspecialidad(especialidad.id);
      if (!fresca || !estaActiva(fresca)) {
        esp.reload();
        setEspId('');
        setMedId('');
        throw new Error('Esa especialidad ya no está disponible para agendar. Elige otra.');
      }
      if (fresca.tarifaBase !== especialidad.tarifaBase) {
        esp.reload();
        throw new Error(
          `La tarifa de ${fresca.nombre} cambió de ${cop(especialidad.tarifaBase)} a ${cop(fresca.tarifaBase)}. ` +
            'Revisa el valor y vuelve a elegir el horario.',
        );
      }
      try {
        await agendarCita({
          pacienteId: paciente.id,
          pacienteNombre: `${paciente.nombre} ${paciente.apellido}`,
          medicoId: medico.id,
          medicoNombre: `${medico.nombre} ${medico.apellido}`,
          especialidadId: especialidad.id,
          fecha,
          hora: h,
          monto: fresca.tarifaBase,
        });
      } catch (e) {
        // Si fue por una carrera (otra persona tomó el horario) se explica; si no, se muestra el motivo real.
        agenda.reload();
        if ((await getReservasMedicoDia(medico.id, fecha)).has(h))
          throw new Error('Ese horario acaba de ser reservado por otra persona. Elige otro.', { cause: e });
        throw e;
      }
      setExito({ fecha, hora: h, medico: `${medico.nombre} ${medico.apellido}` });
      agenda.reload();
      suyo.reload();
    });
    setHora(null); // si algo falló, el motivo queda en el aviso de la página
  }

  function reiniciar() {
    setExito(null);
    setHora(null);
    setFecha('');
  }

  if (exito)
    return (
      <Card title="Agendar cita">
        <p role="status" className="notice">
          ✅ Cita reservada el {fechaLarga(exito.fecha)} a las {hora12(exito.hora)} con {exito.medico}.
        </p>
        <p>
          La cita queda <strong>pendiente</strong> hasta que la clínica la confirme. Puedes cancelarla desde «Citas»;
          hacerlo con menos de {HORAS_MINIMAS_CANCELACION} h de antelación puede tener un cargo.
        </p>
        <div className="actions">
          <button onClick={() => navigate('/citas')}>{staff ? 'Ver las citas' : 'Ver mis citas'}</button>
          <button className="secondary" onClick={reiniciar}>
            Agendar otra cita
          </button>
        </div>
      </Card>
    );

  const cargando = esp.loading || med.loading;
  return (
    <Card title="Agendar cita">
      <Status loading={cargando} error={esp.error || med.error} />
      {!cargando && conMedicos.length === 0 && !esp.error && !med.error && (
        <Vacio
          titulo="Aún no hay médicos disponibles"
          texto="Cuando la clínica active una especialidad y asigne un médico, podrás agendar aquí."
        />
      )}
      {!cargando && conMedicos.length > 0 && (
        <>
          {alLimite && (
            <p className="notice aviso" role="status">
              Ya tienes {vigentes} citas vigentes (el máximo es {MAX_CITAS_VIGENTES}). Cancela o espera a que se atienda
              alguna para agendar otra.
            </p>
          )}
          {!!propio?.deuda && (
            <p className="notice aviso" role="status">
              {staff ? 'Este paciente tiene' : 'Tienes'} {cop(propio.deuda)} en penalizaciones pendientes. Se cobran en
              recepción; no impiden agendar.
            </p>
          )}
          <div className="pasos">
            {staff && (
              <div>
                <label>
                  Buscar paciente
                  <input
                    type="search"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Nombre, apellido o correo"
                    autoComplete="off"
                  />
                </label>
                <label>
                  Paciente
                  <select value={pacId} onChange={(e) => setPacId(e.target.value)}>
                    <option value="">Seleccione…</option>
                    {pacientesVisibles.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.nombre} {x.apellido}
                      </option>
                    ))}
                  </select>
                </label>
                {pacs.data && pacientesVisibles.length === 0 && <p className="hint">Ningún paciente coincide.</p>}
              </div>
            )}
            <div>
              <label>
                Especialidad
                <select
                  value={espId}
                  onChange={(e) => {
                    setEspId(e.target.value);
                    setMedId('');
                    setFecha('');
                  }}
                >
                  <option value="">Seleccione…</option>
                  {conMedicos.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nombre} — {cop(e.tarifaBase)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div>
              <label>
                Médico
                <select
                  value={medId}
                  onChange={(e) => {
                    setMedId(e.target.value);
                    setFecha('');
                  }}
                  disabled={!espId}
                >
                  <option value="">Seleccione…</option>
                  {medicos.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre} {m.apellido}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {medId && (
            <>
              <Status loading={agenda.loading} error={agenda.error} />
              {!agenda.loading && !agenda.error && diasConHorario.length === 0 && (
                <Vacio
                  titulo="Este médico no tiene horarios libres próximamente"
                  texto="Prueba con otro médico o vuelve más tarde: la agenda se actualiza a medida que el médico publica horarios."
                />
              )}
              {diasConHorario.length > 0 && (
                <>
                  <p className="muted">Próximos días con horarios libres:</p>
                  <div className="fechas" role="group" aria-label="Días con horarios">
                    {diasConHorario.map((d) => (
                      <button
                        key={d.fecha}
                        type="button"
                        className={`fecha-chip${fecha === d.fecha ? ' on' : ''}`}
                        aria-pressed={fecha === d.fecha}
                        aria-label={`${nombreDia(d.fecha)} ${fechaCorta(d.fecha)}, ${d.n} horarios libres`}
                        onClick={() => setFecha(d.fecha)}
                      >
                        <span>{fechaCorta(d.fecha)}</span>
                        <small>{d.n} libres</small>
                      </button>
                    ))}
                  </div>
                </>
              )}
              <label>
                Fecha
                <input type="date" min={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </label>
            </>
          )}

          <Aviso aviso={aviso} />
          {medId && fecha && !agenda.loading && (
            <>
              <h3>Horarios del {fechaLarga(fecha)}</h3>
              {slots.length ? (
                <div className="slots" role="group" aria-label="Horarios disponibles">
                  {slots.map((h) => (
                    <button
                      key={h}
                      className="secondary"
                      disabled={busy || alLimite || (staff && !pacId)}
                      title={staff && !pacId ? 'Primero selecciona el paciente' : undefined}
                      onClick={() => {
                        limpiar();
                        setHora(h);
                      }}
                    >
                      {hora12(h)}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="muted">
                  No hay horarios disponibles ese día.
                  {diasConHorario.length > 0 && ' Elige uno de los días sugeridos.'}
                </p>
              )}
              {staff && !pacId && slots.length > 0 && (
                <p className="hint">Selecciona el paciente para poder reservar.</p>
              )}
            </>
          )}
        </>
      )}

      <ConfirmDialog
        open={!!hora}
        title="Confirma tu cita"
        confirmLabel="Confirmar cita"
        busy={busy}
        confirmDisabled={!!choque}
        onCancel={() => setHora(null)}
        onConfirm={reservar}
      >
        {hora && especialidad && medico && (
          <>
            <dl className="resumen">
              {staff && paciente && (
                <>
                  <dt>Paciente</dt>
                  <dd>
                    {paciente.nombre} {paciente.apellido}
                  </dd>
                </>
              )}
              <dt>Especialidad</dt>
              <dd>{especialidad.nombre}</dd>
              <dt>Médico</dt>
              <dd>
                {medico.nombre} {medico.apellido}
              </dd>
              <dt>Fecha y hora</dt>
              <dd>
                {fechaLarga(fecha)} · {hora12(hora)}
              </dd>
              <dt>Valor de la consulta</dt>
              <dd>{cop(especialidad.tarifaBase)}</dd>
            </dl>
            {choque && (
              <p className="notice error" role="alert">
                Ya existe una cita {staff ? 'del paciente' : 'tuya'} a esa hora con {choque.medicoNombre}. Elige otro
                horario.
              </p>
            )}
            <p className="muted small">
              Puedes cancelar sin costo hasta {HORAS_MINIMAS_CANCELACION} h antes. Después, la cancelación puede tener
              un cargo del {Math.round(PORCENTAJE_PENALIZACION * 100)} % (
              {cop(cargoCancelacionTardia(especialidad.tarifaBase))}).
            </p>
          </>
        )}
      </ConfirmDialog>
    </Card>
  );
}
