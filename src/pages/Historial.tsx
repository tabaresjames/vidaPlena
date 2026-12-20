import { useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { Aviso, Card, Status, Vacio, useAccion, useAsync } from '../components/ui';
import { agregarAdenda, getAdendas, getCitas, getHistoriales } from '../lib/db';
import { fechaLarga, hora12 } from '../lib/fechas';
import { coincide } from '../lib/texto';
import type { Cita, Historial as Registro } from '../types';

const MAX = 2000;

export default function Historial() {
  const { user } = useAuth();
  const u = user!;
  const [q, setQ] = useState('');
  const [imprimir, setImprimir] = useState<string | null>(null);
  const { data, error, loading } = useAsync(async () => {
    const [hs, citas] = await Promise.all([getHistoriales(u), getCitas(u)]);
    const porId = new Map(citas.map((c) => [c.id, c]));
    return hs
      .map((h) => ({ ...h, cita: porId.get(h.citaId) }))
      .sort((a, b) => `${b.cita?.fecha}${b.cita?.hora}`.localeCompare(`${a.cita?.fecha}${a.cita?.hora}`));
  }, [u.id]);
  const visibles = useMemo(
    () => (data ?? []).filter((h) => !q.trim() || coincide(`${h.cita?.pacienteNombre ?? ''} ${h.diagnostico}`, q)),
    [data, q],
  );

  function descargar(id: string) {
    setImprimir(id);
    // Espera a que se pinte la clase que oculta los demás registros y luego abre el cuadro de impresión/PDF.
    requestAnimationFrame(() =>
      setTimeout(() => {
        window.print();
        setImprimir(null);
      }, 0),
    );
  }

  return (
    <Card title="Historia clínica">
      <p className="muted no-print">
        Cada registro es inmutable. Para «Descargar PDF» elige «Guardar como PDF» en el cuadro de impresión; se imprime
        solo el registro seleccionado.
      </p>
      {u.rol === 'medico' && (data?.length ?? 0) > 3 && (
        <label className="no-print">
          Buscar por paciente o diagnóstico
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
        </label>
      )}
      <Status loading={loading} error={error} />
      {!loading && !error && visibles.length === 0 && (
        <Vacio
          titulo={q ? 'Ningún registro coincide' : 'Aún no hay atenciones registradas'}
          texto={
            q
              ? undefined
              : u.rol === 'medico'
                ? 'Aquí aparecerán las historias que registres al atender a tus pacientes.'
                : 'Cuando te atiendan, el médico registrará aquí el diagnóstico y la receta.'
          }
        />
      )}
      <div className={imprimir ? 'solo-uno' : undefined}>
        {/* React escapa el texto por defecto: no hay riesgo de XSS como con innerHTML */}
        {visibles.map((h) => (
          <RegistroClinico
            key={h.id}
            h={h}
            esMedico={u.rol === 'medico'}
            medicoId={u.id}
            seleccionado={imprimir === h.id}
            onDescargar={() => descargar(h.id)}
          />
        ))}
      </div>
    </Card>
  );
}

function RegistroClinico({
  h,
  esMedico,
  medicoId,
  seleccionado,
  onDescargar,
}: {
  h: Registro & { cita?: Cita };
  esMedico: boolean;
  medicoId: string;
  seleccionado: boolean;
  onDescargar: () => void;
}) {
  const adendas = useAsync(() => getAdendas(h.id), [h.id]);
  const [texto, setTexto] = useState('');
  const [abierta, setAbierta] = useState(false);
  const { busy, aviso, ejecutar } = useAccion();
  return (
    <article className={`card inner registro${seleccionado ? ' sel' : ''}`}>
      <header>
        <strong>Vida Plena · Registro de atención</strong>
        <span>{h.cita ? `${fechaLarga(h.cita.fecha)} · ${hora12(h.cita.hora)}` : ''}</span>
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
      {adendas.data && adendas.data.length > 0 && (
        <div className="adendas">
          {adendas.data.map((a) => (
            <p key={a.id}>
              <strong>Adenda{a.creadoEn ? ` (${a.creadoEn.toDate().toLocaleDateString('es-CO')})` : ''}:</strong>{' '}
              {a.texto}
            </p>
          ))}
        </div>
      )}
      <div className="actions no-print">
        <button className="secondary" onClick={onDescargar}>
          Descargar PDF
        </button>
        {esMedico && !abierta && (
          <button className="secondary" onClick={() => setAbierta(true)}>
            Añadir adenda
          </button>
        )}
      </div>
      {esMedico && abierta && (
        <form
          className="no-print"
          onSubmit={(e) => {
            e.preventDefault();
            void ejecutar(async () => {
              await agregarAdenda(h.id, medicoId, texto.trim());
              setTexto('');
              setAbierta(false);
              adendas.reload();
            }, 'Adenda registrada.');
          }}
        >
          <label>
            Adenda (corrección o aclaración)
            <textarea required minLength={5} maxLength={MAX} value={texto} onChange={(e) => setTexto(e.target.value)} />
            <div className="counter">
              {texto.length}/{MAX}
            </div>
          </label>
          <p className="hint">La adenda queda registrada con su fecha y no se puede editar ni borrar.</p>
          <div className="actions">
            <button type="submit" disabled={busy || texto.trim().length < 5}>
              Guardar adenda
            </button>
            <button type="button" className="secondary" onClick={() => setAbierta(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}
      <Aviso aviso={aviso} />
    </article>
  );
}
