import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Aviso, Card, Status, Vacio, useAccion, useAsync } from '../components/ui';
import { agregarVentanas, getMisDisponibilidades, getReservasMedicoDesde, quitarDia, quitarVentana } from '../lib/db';
import { diaSemana, fechaCorta, fechaLarga, hora12, hoyISO } from '../lib/fechas';
import { fechasRepetidas, seSolapan, slotsDeVentanas, toMinutes } from '../lib/slots';

const DIAS = [
  { n: 1, corto: 'Lun', largo: 'lunes' },
  { n: 2, corto: 'Mar', largo: 'martes' },
  { n: 3, corto: 'Mié', largo: 'miércoles' },
  { n: 4, corto: 'Jue', largo: 'jueves' },
  { n: 5, corto: 'Vie', largo: 'viernes' },
  { n: 6, corto: 'Sáb', largo: 'sábado' },
  { n: 0, corto: 'Dom', largo: 'domingo' },
];

interface Pendiente {
  titulo: string;
  cuerpo: ReactNode;
  ok: string;
  fn: () => Promise<unknown>;
}

export default function Disponibilidad() {
  const { user } = useAuth();
  const id = user!.id;
  const hoy = hoyISO();
  const { data, error, loading, reload } = useAsync(async () => {
    const [dias, reservas] = await Promise.all([getMisDisponibilidades(id), getReservasMedicoDesde(id, hoy)]);
    const ocupadas = new Map<string, number>();
    for (const r of reservas) ocupadas.set(r.fecha, (ocupadas.get(r.fecha) ?? 0) + 1);
    return { dias, ocupadas };
  }, [id]);
  const { busy, aviso, ejecutar, avisar } = useAccion();
  const [fecha, setFecha] = useState('');
  const [ini, setIni] = useState('08:00');
  const [fin, setFin] = useState('12:00');
  const [semanas, setSemanas] = useState(1);
  const [dias, setDias] = useState<number[] | null>(null); // null = solo el día de la semana de la fecha elegida
  const [verPasados, setVerPasados] = useState(false);
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);

  const diasElegidos = dias ?? (fecha ? [diaSemana(fecha)] : []);
  const ventana = { horaInicio: ini, horaFin: fin };
  const nSlots = slotsDeVentanas([ventana]).length;
  const fechas = fecha ? fechasRepetidas(fecha, semanas, diasElegidos) : []; // cálculo barato: no necesita memo

  function add(e: FormEvent) {
    e.preventDefault();
    if (toMinutes(fin) <= toMinutes(ini)) return avisar('error', 'La hora fin debe ser posterior a la hora inicio.');
    if (nSlots === 0) return avisar('error', 'La franja debe durar al menos 30 minutos.');
    if (fecha === hoy && toMinutes(fin) <= new Date().getHours() * 60 + new Date().getMinutes())
      return avisar('error', 'Esa franja ya terminó hoy. Elige una hora futura.');
    if (!fechas.length) return avisar('error', 'Elige al menos un día de la semana.');
    const existentes = data?.dias ?? [];
    const libres = fechas.filter(
      (f) => !existentes.some((d) => d.fecha === f && d.ventanas.some((w) => seSolapan(w, ventana))),
    );
    const omitidas = fechas.filter((f) => !libres.includes(f));
    if (!libres.length) return avisar('error', 'Esa franja ya existe (o se solapa) en todos los días elegidos.');
    void ejecutar(async () => {
      await agregarVentanas(id, libres, ventana);
      avisar(
        'ok',
        `Se añadió disponibilidad en ${libres.length} día(s)` +
          (omitidas.length ? `; se omitieron ${omitidas.length} por solaparse (${omitidas.join(', ')}).` : '.'),
      );
      reload();
    });
  }

  const visibles = useMemo(
    () =>
      [...(data?.dias ?? [])]
        .filter((d) => verPasados || d.fecha >= hoy)
        .sort((a, b) => a.fecha.localeCompare(b.fecha)),
    [data, verPasados, hoy],
  );
  const pasados = (data?.dias ?? []).filter((d) => d.fecha < hoy).length;

  /** Antes de quitar horarios se verifica que no haya citas reservadas en ellos. */
  async function pedirQuitarDia(f: string) {
    await ejecutar(async () => {
      const n = data?.ocupadas.get(f) ?? 0;
      if (n > 0)
        throw new Error(`El ${fechaLarga(f)} tiene ${n} cita(s) reservada(s). Cancélalas antes de quitar el día.`);
      setPendiente({
        titulo: 'Quitar el día',
        ok: 'Día quitado de tu agenda.',
        cuerpo: (
          <p>Los pacientes ya no podrán reservar el {fechaLarga(f)}. Puedes volver a publicarlo cuando quieras.</p>
        ),
        fn: () => quitarDia(id, f).then(reload),
      });
    });
  }
  async function pedirQuitarFranja(f: string, i: number, texto: string) {
    setPendiente({
      titulo: 'Quitar la franja',
      ok: 'Franja quitada.',
      cuerpo: (
        <p>
          Se quitará la franja {texto} del {fechaLarga(f)}. Si hay citas reservadas dentro de ella, no se podrá quitar.
        </p>
      ),
      fn: () => quitarVentana(id, f, i).then(reload),
    });
  }

  return (
    <Card title="Mi disponibilidad">
      <p className="muted">
        Publica las franjas en las que atiendes. Los pacientes verán horarios cada 30 minutos dentro de cada franja.
      </p>
      <form onSubmit={add} noValidate aria-label="Nueva disponibilidad">
        <div className="row">
          <label>
            Fecha
            <input
              required
              type="date"
              min={hoy}
              value={fecha}
              onChange={(e) => {
                setFecha(e.target.value);
                setDias(null);
              }}
            />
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
        </div>
        {(semanas > 1 || dias !== null) && fecha && (
          <fieldset className="dias-campo">
            <legend>Días de la semana</legend>
            <div className="dias">
              {DIAS.map((d) => (
                <label key={d.n}>
                  <input
                    type="checkbox"
                    checked={diasElegidos.includes(d.n)}
                    onChange={(e) =>
                      setDias(e.target.checked ? [...diasElegidos, d.n] : diasElegidos.filter((x) => x !== d.n))
                    }
                  />
                  {d.corto}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {fecha && semanas === 1 && dias === null && (
          <p className="hint">
            ¿Trabajas varios días a la semana?{' '}
            <button type="button" className="link" onClick={() => setDias(diasElegidos)}>
              Elegir días de la semana
            </button>
          </p>
        )}
        <p className="hint" role="status">
          {nSlots > 0
            ? `${hora12(ini)} – ${hora12(fin)}: ${nSlots} horarios de 30 min.`
            : 'La franja debe durar al menos 30 minutos.'}
          {fechas.length > 0 && ` Se publicará en ${fechas.length} día(s).`}
        </p>
        <button type="submit" disabled={busy}>
          Añadir
        </button>
      </form>
      <Aviso aviso={aviso} />

      <h3 style={{ marginTop: '1.4rem' }}>Mi agenda</h3>
      {pasados > 0 && (
        <label className="check">
          <input type="checkbox" checked={verPasados} onChange={(e) => setVerPasados(e.target.checked)} />
          Mostrar días pasados ({pasados})
        </label>
      )}
      <Status loading={loading} error={error} />
      {!loading && !error && visibles.length === 0 && (
        <Vacio
          titulo="No tienes días publicados"
          texto="Añade una fecha y una franja para que los pacientes puedan reservar."
        />
      )}
      <ul className="plain">
        {visibles.map((d) => {
          const total = slotsDeVentanas(d.ventanas).length;
          const ocupados = data?.ocupadas.get(d.fecha) ?? 0;
          const pasado = d.fecha < hoy;
          return (
            <li key={d.id}>
              <span className="grow">
                <strong>{fechaLarga(d.fecha)}</strong>
                {pasado && <span className="muted"> (pasado)</span>}
                <br />
                {d.ventanas.map((v, i) => {
                  const texto = `${hora12(v.horaInicio)} – ${hora12(v.horaFin)}`;
                  return (
                    <span key={i} className="franja">
                      {texto}{' '}
                      {!pasado && d.ventanas.length > 1 && (
                        <button
                          className="link"
                          disabled={busy}
                          aria-label={`Quitar la franja ${texto} del ${fechaCorta(d.fecha)}`}
                          onClick={() => void pedirQuitarFranja(d.fecha, i, texto)}
                        >
                          quitar
                        </button>
                      )}
                    </span>
                  );
                })}
                <br />
                <span className="muted small">
                  {pasado ? `${total} horarios` : `${ocupados} de ${total} horarios reservados`}
                </span>
              </span>
              {!pasado && (
                <button
                  className="danger-outline"
                  disabled={busy}
                  onClick={() => void pedirQuitarDia(d.fecha)}
                  aria-label={`Quitar el día ${d.fecha}`}
                >
                  Quitar día
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={!!pendiente}
        title={pendiente?.titulo ?? ''}
        danger
        confirmLabel="Sí, quitar"
        busy={busy}
        onCancel={() => setPendiente(null)}
        onConfirm={async () => {
          const p = pendiente!;
          await ejecutar(p.fn, p.ok);
          setPendiente(null);
        }}
      >
        {pendiente?.cuerpo}
      </ConfirmDialog>
    </Card>
  );
}
