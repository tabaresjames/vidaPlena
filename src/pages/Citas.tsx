import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Aviso, Badge, Card, Filtros, Status, Vacio, useAccion, useAsync } from '../components/ui';
import { esVencida, grupoDeCita, quienCancelo, type GrupoCita } from '../lib/citas';
import {
  atenderCita,
  cambiarEstadoCita,
  cancelarCita,
  crearPenalizacion,
  getCitas,
  getEspecialidades,
  getPenalizaciones,
} from '../lib/db';
import { fechaLarga, hora12, hoyISO, yaPaso } from '../lib/fechas';
import { cop } from '../lib/format';
import { cargoInasistencia, horasHastaCita, montoPenalizacion } from '../lib/penalizaciones';
import { coincide } from '../lib/texto';
import type { Cita } from '../types';

type Filtro = GrupoCita | 'todas';
interface Pendiente {
  titulo: string;
  cuerpo: ReactNode;
  confirmar: string;
  peligro?: boolean;
  ok: string;
  fn: () => Promise<unknown>;
}

export default function Citas() {
  const { user } = useAuth();
  const u = user!;
  const staff = u.rol === 'admin' || u.rol === 'recepcion';
  const { data, error, loading, reload } = useAsync(() => getCitas(u), [u.id]);
  const esp = useAsync(getEspecialidades, []);
  const pens = useAsync(() => (staff ? getPenalizaciones(u) : Promise.resolve([])), [u.id]);
  const penalizadas = new Set(pens.data?.map((p) => p.citaId));
  const { busy, aviso, ejecutar } = useAccion();
  const [filtro, setFiltro] = useState<Filtro>('proximas');
  const [q, setQ] = useState('');
  const [atendiendo, setAtendiendo] = useState<Cita | null>(null);
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);
  const nombres = useMemo(() => new Map((esp.data ?? []).map((e) => [e.id, e.nombre])), [esp.data]);
  const nombreEsp = (id: string) => nombres.get(id) ?? '—';

  const todas = useMemo(() => data ?? [], [data]);
  const grupos = useMemo(() => {
    const g: Record<GrupoCita, Cita[]> = { proximas: [], pasadas: [], canceladas: [] };
    for (const c of todas) g[grupoDeCita(c)].push(c);
    return g;
  }, [todas]);
  const visibles = useMemo(() => {
    const base = filtro === 'todas' ? todas : grupos[filtro];
    const cmp = (a: Cita, b: Cita) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora);
    return base
      .filter(
        (c) => !q.trim() || coincide(`${c.pacienteNombre} ${c.medicoNombre} ${nombres.get(c.especialidadId) ?? ''}`, q),
      )
      .sort(filtro === 'proximas' ? cmp : (a, b) => cmp(b, a));
  }, [todas, grupos, filtro, q, nombres]);
  const porCerrar = todas.filter((c) => esVencida(c)).length;

  const refrescar = () => {
    reload();
    pens.reload();
  };
  const pedir = (p: Pendiente) => setPendiente(p);

  function pedirCancelacion(c: Cita) {
    const por = u.rol === 'paciente' ? 'paciente' : u.rol === 'medico' ? 'medico' : 'personal';
    const cargo = por === 'paciente' ? montoPenalizacion(c.monto, c.fecha, c.hora) : 0;
    pedir({
      titulo: cargo > 0 ? 'Cancelar con menos de 24 h' : 'Cancelar la cita',
      peligro: true,
      confirmar: 'Sí, cancelar la cita',
      ok: 'Cita cancelada',
      cuerpo:
        cargo > 0 ? (
          <p>
            Faltan {Math.max(0, Math.round(horasHastaCita(c.fecha, c.hora)))} h para la cita. Cancelar con menos de 24 h
            de antelación puede generar una penalización de <strong>{cop(cargo)}</strong>. ¿Desea continuar?
          </p>
        ) : por === 'paciente' ? (
          <p>
            ¿Cancelar tu cita del {fechaLarga(c.fecha)} a las {hora12(c.hora)} con {c.medicoNombre}? Es sin costo:
            faltan más de 24 h. El horario quedará libre para otra persona.
          </p>
        ) : (
          <>
            <p>
              ¿Cancelar la cita de <strong>{c.pacienteNombre}</strong> del {fechaLarga(c.fecha)} a las {hora12(c.hora)}{' '}
              con {c.medicoNombre}?
            </p>
            <p className="muted small">
              {por === 'medico'
                ? 'Es una cancelación por parte del médico: no genera penalización al paciente. Avísale por otro medio.'
                : 'Es una cancelación de la clínica: no genera penalización al paciente.'}
            </p>
          </>
        ),
      fn: () => cancelarCita(c, por).then(refrescar),
    });
  }

  function pedirInasistencia(c: Cita) {
    pedir({
      titulo: 'Marcar inasistencia',
      peligro: true,
      confirmar: 'Sí, no asistió',
      ok: 'Marcada como no asistió',
      cuerpo: (
        <>
          <p>
            Confirmas que <strong>{c.pacienteNombre}</strong> no se presentó a su cita del {fechaLarga(c.fecha)} a las{' '}
            {hora12(c.hora)}.
          </p>
          <p className="muted small">Es definitivo. Después podrás evaluar una penalización.</p>
        </>
      ),
      fn: () => cambiarEstadoCita(c.id, 'no_asistio').then(refrescar),
    });
  }

  function pedirPenalizacion(c: Cita) {
    const inasistencia = c.estado === 'no_asistio';
    const monto = inasistencia
      ? cargoInasistencia(c.monto)
      : montoPenalizacion(c.monto, c.fecha, c.hora, c.canceladaEn?.toDate() ?? new Date());
    if (!monto) {
      void ejecutar(async () => {
        throw new Error('Cancelación con 24 h o más de antelación: no hay penalización.');
      });
      return;
    }
    const motivo = inasistencia ? 'Inasistencia sin cancelar' : 'Cancelación con menos de 24 h';
    pedir({
      titulo: 'Aplicar penalización',
      confirmar: 'Sí, aplicar penalización',
      ok: 'Penalización aplicada',
      cuerpo: (
        <>
          <p>
            Penalizar a <strong>{c.pacienteNombre}</strong> con <strong>{cop(monto)}</strong>.
          </p>
          <p className="muted small">
            Motivo: {motivo} (cita del {fechaLarga(c.fecha)}, {hora12(c.hora)}). Si fue un error, la penalización se
            puede anular después; no se borra.
          </p>
        </>
      ),
      fn: () =>
        crearPenalizacion(
          {
            pacienteId: c.pacienteId,
            pacienteNombre: c.pacienteNombre,
            citaId: c.id,
            citaFecha: c.fecha,
            citaHora: c.hora,
            monto,
            motivo,
            estado: 'pendiente',
          },
          u.id,
        ).then(refrescar),
    });
  }

  const ocultarPaciente = u.rol === 'paciente';
  const ocultarMedico = u.rol === 'medico';
  const hoy = hoyISO();

  return (
    <Card title="Citas">
      <Filtros<Filtro>
        etiquetaGrupo="Filtrar citas"
        valor={filtro}
        onChange={setFiltro}
        opciones={[
          { id: 'proximas', texto: 'Próximas', n: grupos.proximas.length },
          { id: 'pasadas', texto: 'Pasadas', n: grupos.pasadas.length },
          { id: 'canceladas', texto: 'Canceladas', n: grupos.canceladas.length },
          { id: 'todas', texto: 'Todas', n: todas.length },
        ]}
      />
      {porCerrar > 0 && (u.rol === 'medico' || staff) && (
        <p className="notice aviso" role="status">
          Hay {porCerrar} cita(s) cuya hora ya pasó y siguen abiertas (etiqueta «Por cerrar»). Atiéndelas, márcalas como
          «No asistió» o cancélalas.
        </p>
      )}
      {todas.length > 5 && (
        <label>
          Buscar
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Paciente, médico o especialidad"
            autoComplete="off"
          />
        </label>
      )}
      <Aviso aviso={aviso} />
      {atendiendo && (
        <Atencion
          cita={atendiendo}
          busy={busy}
          onClose={() => setAtendiendo(null)}
          onSave={(d, r) =>
            ejecutar(async () => {
              await atenderCita({
                citaId: atendiendo.id,
                pacienteId: atendiendo.pacienteId,
                medicoId: u.id,
                diagnostico: d,
                receta: r,
              });
              setAtendiendo(null);
              refrescar();
            }, 'Historia clínica registrada')
          }
        />
      )}
      <Status loading={loading} error={error} />
      {!loading && !error && visibles.length === 0 && (
        <Vacio
          titulo={
            todas.length === 0
              ? 'Aún no hay citas'
              : q
                ? 'Ninguna cita coincide con la búsqueda'
                : filtro === 'proximas'
                  ? 'No hay citas próximas'
                  : 'No hay citas en esta vista'
          }
          texto={
            todas.length === 0 && (u.rol === 'paciente' || staff)
              ? 'Cuando agendes una cita aparecerá aquí.'
              : u.rol === 'medico' && todas.length === 0
                ? 'Publica tu disponibilidad para que los pacientes puedan reservar contigo.'
                : undefined
          }
        >
          {(u.rol === 'paciente' || staff) && (
            <Link to="/agendar" className="boton">
              Agendar una cita
            </Link>
          )}
          {u.rol === 'medico' && (
            <Link to="/disponibilidad" className="boton">
              Publicar disponibilidad
            </Link>
          )}
        </Vacio>
      )}
      {visibles.length > 0 && (
        <div className="table-wrap">
          <table className="stack">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Hora</th>
                {!ocultarPaciente && <th>Paciente</th>}
                {!ocultarMedico && <th>Médico</th>}
                <th>Especialidad</th>
                <th>Valor</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((c) => {
                const vencida = esVencida(c);
                const empezo = yaPaso(c.fecha, c.hora);
                const puedeAtender = c.fecha <= hoy;
                return (
                  <tr key={c.id} className={vencida ? 'vencida' : undefined}>
                    <td data-label="Fecha">{fechaLarga(c.fecha)}</td>
                    <td data-label="Hora">{hora12(c.hora)}</td>
                    {!ocultarPaciente && <td data-label="Paciente">{c.pacienteNombre}</td>}
                    {!ocultarMedico && <td data-label="Médico">{c.medicoNombre}</td>}
                    <td data-label="Especialidad">{nombreEsp(c.especialidadId)}</td>
                    <td data-label="Valor">{cop(c.monto)}</td>
                    <td data-label="Estado">
                      <Badge value={c.estado} />
                      {vencida && (
                        <>
                          {' '}
                          <Badge value="vencida" />
                        </>
                      )}
                      {c.estado === 'cancelada' && <div className="muted small">{quienCancelo(c)}</div>}
                      {penalizadas.has(c.id) && <div className="muted small">Con penalización</div>}
                    </td>
                    <td data-label="Acciones">
                      <div className="actions">
                        {c.estado === 'pendiente' && (staff || u.rol === 'medico') && (
                          <button
                            disabled={busy}
                            onClick={() =>
                              ejecutar(() => cambiarEstadoCita(c.id, 'confirmada').then(refrescar), 'Cita confirmada')
                            }
                          >
                            Confirmar
                          </button>
                        )}
                        {c.estado === 'confirmada' && u.rol === 'medico' && (
                          <button
                            disabled={busy || !puedeAtender}
                            title={puedeAtender ? undefined : 'Solo se puede atender desde el día de la cita'}
                            onClick={() => setAtendiendo(c)}
                          >
                            Atender
                          </button>
                        )}
                        {c.estado === 'confirmada' && (staff || u.rol === 'medico') && empezo && (
                          <button className="secondary" disabled={busy} onClick={() => pedirInasistencia(c)}>
                            No asistió
                          </button>
                        )}
                        {(c.estado === 'pendiente' || c.estado === 'confirmada') &&
                          (!empezo || u.rol !== 'paciente') && (
                            <button className="danger-outline" disabled={busy} onClick={() => pedirCancelacion(c)}>
                              Cancelar
                            </button>
                          )}
                        {staff &&
                          !penalizadas.has(c.id) &&
                          ((c.estado === 'cancelada' && c.canceladaPor === 'paciente') ||
                            c.estado === 'no_asistio') && (
                            <button
                              className="secondary"
                              disabled={busy || pens.loading}
                              onClick={() => pedirPenalizacion(c)}
                            >
                              Evaluar penalización
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={!!pendiente}
        title={pendiente?.titulo ?? ''}
        danger={pendiente?.peligro}
        confirmLabel={pendiente?.confirmar ?? 'Confirmar'}
        busy={busy}
        onCancel={() => setPendiente(null)}
        onConfirm={async () => {
          const p = pendiente!;
          await ejecutar(p.fn, p.ok);
          setPendiente(null); // si falló, el motivo queda en el aviso de la página
        }}
      >
        {pendiente?.cuerpo}
      </ConfirmDialog>
    </Card>
  );
}

const MAX = 2000;

function Atencion({
  cita,
  busy,
  onClose,
  onSave,
}: {
  cita: Cita;
  busy: boolean;
  onClose: () => void;
  onSave: (diagnostico: string, receta: string) => Promise<unknown>;
}) {
  const [d, setD] = useState('');
  const [r, setR] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, []);
  const diag = d.trim();
  return (
    <>
      <form
        ref={ref}
        className="card inner"
        onSubmit={(e) => {
          e.preventDefault();
          if (diag.length >= 5) setConfirmar(true);
        }}
      >
        <h3>
          Atención: {cita.pacienteNombre} · {fechaLarga(cita.fecha)}, {hora12(cita.hora)}
        </h3>
        <label>
          Diagnóstico
          <textarea
            required
            autoFocus
            maxLength={MAX}
            value={d}
            minLength={5}
            onChange={(e) => setD(e.target.value)}
            aria-describedby="cnt-diag"
          />
          <div id="cnt-diag" className="counter">
            {d.length}/{MAX}
          </div>
        </label>
        <label>
          Receta (opcional)
          <textarea maxLength={MAX} value={r} onChange={(e) => setR(e.target.value)} aria-describedby="cnt-rec" />
          <div id="cnt-rec" className="counter">
            {r.length}/{MAX}
          </div>
        </label>
        <p className="hint">
          La historia clínica no se puede modificar una vez guardada; si hay un error, se añade una adenda.
        </p>
        <div className="actions">
          <button type="submit" disabled={busy}>
            Guardar y cerrar cita
          </button>
          <button type="button" className="secondary" onClick={onClose}>
            Cancelar
          </button>
        </div>
      </form>
      <ConfirmDialog
        open={confirmar}
        title="Guardar la historia clínica"
        confirmLabel="Sí, guardar y cerrar la cita"
        busy={busy}
        onCancel={() => setConfirmar(false)}
        onConfirm={async () => {
          await onSave(diag, r.trim());
          setConfirmar(false);
        }}
      >
        <p>
          Se registrará la atención de <strong>{cita.pacienteNombre}</strong> y la cita pasará a «Realizada». El
          registro no podrá editarse después (solo añadir adendas).
        </p>
      </ConfirmDialog>
    </>
  );
}
