import { useState, type FormEvent, type ReactNode } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { MoneyInput } from '../../components/MoneyInput';
import { Aviso, Badge, Card, Vacio, useAccion } from '../../components/ui';
import { actualizarEspecialidad, crearEspecialidad } from '../../lib/db';
import { avisoTarifa, errorTarifa, TARIFA_MAX, TARIFA_MIN } from '../../lib/dinero';
import { esUsuarioDemo } from '../../lib/demo';
import { cop } from '../../lib/format';
import { capitalizar, normalizar } from '../../lib/texto';
import { estaActiva, type Especialidad, type Usuario } from '../../types';

interface Pendiente {
  titulo: string;
  cuerpo: ReactNode;
  confirmar: string;
  peligro?: boolean;
  ok: string;
  fn: () => Promise<unknown>;
}

/**
 * Catálogo de especialidades y tarifas. Reglas de negocio:
 *  - No se borran (las citas antiguas las referencian): se desactivan y dejan de ofrecerse al agendar.
 *  - Cambiar una tarifa NO altera las citas ya agendadas (conservan el precio con el que se reservaron).
 *  - No puede haber dos especialidades con el mismo nombre (sin importar tildes ni mayúsculas).
 *  - Las tarifas fuera de lo habitual piden una confirmación extra (suele ser un cero de más o de menos).
 */
export default function Especialidades({
  especialidades,
  usuarios,
  onChange,
}: {
  especialidades: Especialidad[];
  usuarios: Usuario[];
  onChange: () => void;
}) {
  const { user } = useAuth();
  const soloLectura = esUsuarioDemo(user); // la demo no puede desactivar especialidades (rompería el agendamiento)
  const { busy, aviso, ejecutar, avisar } = useAccion();
  const [nombre, setNombre] = useState('');
  const [tarifa, setTarifa] = useState<number | null>(null);
  const [intento, setIntento] = useState(false);
  const [edit, setEdit] = useState<{ id: string; nombre: string; tarifa: number | null } | null>(null);
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);

  const medicosDe = (id: string) => usuarios.filter((u) => u.rol === 'medico' && u.especialidadId === id);
  const duplicada = (n: string, exceptoId?: string) =>
    especialidades.find((e) => e.id !== exceptoId && normalizar(e.nombre) === normalizar(n));

  /** Mensajes de validación de un par nombre/tarifa; vacío si todo está bien. */
  function problemas(n: string, t: number | null, exceptoId?: string): string[] {
    const out: string[] = [];
    if (n.trim().length < 3) out.push('El nombre debe tener al menos 3 letras.');
    const d = duplicada(n, exceptoId);
    if (d)
      out.push(
        estaActiva(d)
          ? `Ya existe la especialidad «${d.nombre}».`
          : `«${d.nombre}» ya existe pero está desactivada: actívala en lugar de crearla de nuevo.`,
      );
    const et = errorTarifa(t);
    if (et) out.push(et);
    return out;
  }

  function pedir(p: Pendiente) {
    setPendiente(p);
  }

  function crear(e: FormEvent) {
    e.preventDefault();
    setIntento(true);
    if (problemas(nombre, tarifa).length) return;
    const n = capitalizar(nombre);
    const t = tarifa!;
    const guardar = async () => {
      await crearEspecialidad({ nombre: n, tarifaBase: t });
      setNombre('');
      setTarifa(null);
      setIntento(false);
      onChange();
    };
    const aviso = avisoTarifa(t);
    if (aviso)
      pedir({
        titulo: 'Revisa la tarifa',
        cuerpo: (
          <p>
            {aviso} Se creará <strong>{n}</strong> con tarifa base de <strong>{cop(t)}</strong>.
          </p>
        ),
        confirmar: 'Sí, crearla así',
        ok: `Especialidad «${n}» creada con tarifa ${cop(t)}.`,
        fn: guardar,
      });
    else void ejecutar(guardar, `Especialidad «${n}» creada con tarifa ${cop(t)}.`);
  }

  function guardarEdicion(actual: Especialidad) {
    if (!edit) return;
    setIntento(true);
    if (problemas(edit.nombre, edit.tarifa, actual.id).length) return;
    const n = capitalizar(edit.nombre);
    const t = edit.tarifa!;
    if (n === actual.nombre && t === actual.tarifaBase) {
      setEdit(null);
      setIntento(false);
      avisar('ok', 'No hay cambios que guardar.');
      return;
    }
    const guardar = async () => {
      await actualizarEspecialidad(actual, { nombre: n, tarifaBase: t, activa: estaActiva(actual) });
      setEdit(null);
      setIntento(false);
      onChange();
    };
    const ok = `«${n}» actualizada.`;
    if (t !== actual.tarifaBase) {
      const aviso = avisoTarifa(t);
      pedir({
        titulo: `Cambiar la tarifa de ${actual.nombre}`,
        cuerpo: (
          <>
            <p>
              La tarifa pasará de <strong>{cop(actual.tarifaBase)}</strong> a <strong>{cop(t)}</strong>.
            </p>
            <ul>
              <li>Las citas ya agendadas conservan su precio ({cop(actual.tarifaBase)}).</li>
              <li>Las citas nuevas usarán {cop(t)}.</li>
            </ul>
            {aviso && <p className="warn">⚠ {aviso}</p>}
          </>
        ),
        confirmar: 'Sí, cambiar la tarifa',
        ok,
        fn: guardar,
      });
    } else void ejecutar(guardar, ok);
  }

  function alternarActiva(e: Especialidad) {
    const activar = !estaActiva(e);
    const medicos = medicosDe(e.id).filter((m) => m.activo);
    const cambiar = () =>
      actualizarEspecialidad(e, { nombre: e.nombre, tarifaBase: e.tarifaBase, activa: activar }).then(onChange);
    if (activar) {
      void ejecutar(cambiar, `«${e.nombre}» activada: ya se puede agendar.`);
      return;
    }
    pedir({
      titulo: `Desactivar ${e.nombre}`,
      cuerpo: (
        <>
          <p>Los pacientes dejarán de ver esta especialidad al agendar y no se podrán crear citas nuevas con ella.</p>
          <p>Las citas ya agendadas no se modifican. Puedes volver a activarla cuando quieras.</p>
          {medicos.length > 0 && (
            <p className="warn">
              ⚠ Hay {medicos.length} médico(s) asignado(s): {medicos.map((m) => `${m.nombre} ${m.apellido}`).join(', ')}
              . Quedarán sin poder recibir citas hasta que reactives la especialidad o los cambies de área.
            </p>
          )}
        </>
      ),
      confirmar: 'Sí, desactivar',
      peligro: true,
      ok: `«${e.nombre}» desactivada.`,
      fn: cambiar,
    });
  }

  const errNuevo = intento ? problemas(nombre, tarifa) : [];
  const errEdit = intento && edit ? problemas(edit.nombre, edit.tarifa, edit.id) : [];

  return (
    <Card title="Especialidades y tarifas">
      <p className="muted">
        La tarifa base es lo que paga el paciente por una cita. Si te equivocas, edítala: las citas ya agendadas no
        cambian. Las especialidades no se borran; se desactivan.
      </p>
      <form onSubmit={crear} className="row form-inline" noValidate aria-label="Nueva especialidad">
        <label>
          Nombre de la especialidad
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={80}
            placeholder="Ej. Cardiología"
            aria-invalid={errNuevo.length > 0}
          />
        </label>
        <label>
          Tarifa base (COP)
          <MoneyInput value={tarifa} onChange={setTarifa} placeholder="120.000" aria-invalid={errNuevo.length > 0} />
        </label>
        <button type="submit" disabled={busy}>
          Añadir especialidad
        </button>
      </form>
      <p className="hint">
        Tarifa permitida: desde $ {TARIFA_MIN.toLocaleString('es-CO')} hasta $ {TARIFA_MAX.toLocaleString('es-CO')}.
      </p>
      {errNuevo.length > 0 && (
        <div role="alert">
          <ul className="error problems">
            {errNuevo.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}
      <Aviso aviso={aviso} />

      {especialidades.length === 0 ? (
        <Vacio
          titulo="Aún no hay especialidades"
          texto="Crea la primera (por ejemplo Medicina general) para que los pacientes puedan agendar."
        />
      ) : (
        <div className="table-wrap">
          <table className="stack">
            <thead>
              <tr>
                <th>Especialidad</th>
                <th>Tarifa base</th>
                <th>Médicos</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {especialidades.map((e) => {
                const editando = edit?.id === e.id;
                const medicos = medicosDe(e.id);
                return (
                  <tr key={e.id} className={estaActiva(e) ? undefined : 'inactiva'}>
                    <td data-label="Especialidad">
                      {editando ? (
                        <input
                          aria-label={`Nombre de ${e.nombre}`}
                          value={edit.nombre}
                          maxLength={80}
                          onChange={(x) => setEdit({ ...edit, nombre: x.target.value })}
                        />
                      ) : (
                        e.nombre
                      )}
                    </td>
                    <td data-label="Tarifa base">
                      {editando ? (
                        <MoneyInput
                          aria-label={`Tarifa base de ${e.nombre}`}
                          value={edit.tarifa}
                          onChange={(t) => setEdit({ ...edit, tarifa: t })}
                        />
                      ) : (
                        <>
                          {cop(e.tarifaBase)}
                          {e.tarifaAnterior !== undefined && e.tarifaAnterior !== e.tarifaBase && (
                            <span className="muted small"> (antes {cop(e.tarifaAnterior)})</span>
                          )}
                        </>
                      )}
                    </td>
                    <td data-label="Médicos">{medicos.length}</td>
                    <td data-label="Estado">
                      <Badge value={estaActiva(e) ? 'activa' : 'inactiva'} />
                    </td>
                    <td data-label="Acciones">
                      <div className="actions">
                        {editando ? (
                          <>
                            <button type="button" disabled={busy} onClick={() => guardarEdicion(e)}>
                              Guardar
                            </button>
                            <button
                              type="button"
                              className="secondary"
                              onClick={() => {
                                setEdit(null);
                                setIntento(false);
                              }}
                            >
                              Cancelar
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="secondary"
                              aria-label={`Editar ${e.nombre}`}
                              onClick={() => {
                                setEdit({ id: e.id, nombre: e.nombre, tarifa: e.tarifaBase });
                                setIntento(false);
                              }}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className={estaActiva(e) ? 'danger-outline' : 'secondary'}
                              aria-label={`${estaActiva(e) ? 'Desactivar' : 'Activar'} ${e.nombre}`}
                              disabled={busy || soloLectura}
                              title={soloLectura ? 'No disponible en la cuenta de demostración' : undefined}
                              onClick={() => alternarActiva(e)}
                            >
                              {estaActiva(e) ? 'Desactivar' : 'Activar'}
                            </button>
                          </>
                        )}
                      </div>
                      {editando && errEdit.length > 0 && (
                        <div role="alert">
                          <ul className="error problems">
                            {errEdit.map((p) => (
                              <li key={p}>{p}</li>
                            ))}
                          </ul>
                        </div>
                      )}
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
          const ok = await ejecutar(p.fn, p.ok);
          if (ok) setPendiente(null);
        }}
      >
        {pendiente?.cuerpo}
        <Aviso aviso={aviso?.tipo === 'error' ? aviso : null} />
      </ConfirmDialog>
    </Card>
  );
}
