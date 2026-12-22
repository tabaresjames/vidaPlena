import { deleteField } from 'firebase/firestore';
import { useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { esUsuarioDemo } from '../../lib/demo';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Aviso, Badge, Card, Filtros, Vacio, useAccion } from '../../components/ui';
import { actualizarUsuario, getCitasDe } from '../../lib/db';
import { yaPaso } from '../../lib/fechas';
import { coincide } from '../../lib/texto';
import { estaActiva, type Especialidad, type Rol, type Usuario } from '../../types';

const ROLES: Rol[] = ['paciente', 'medico', 'recepcion', 'admin'];
const NOMBRE_ROL: Record<Rol, string> = {
  paciente: 'paciente',
  medico: 'médico',
  recepcion: 'recepción',
  admin: 'administrador',
};
/** Qué significa un rol en la práctica (se muestra antes de confirmar el cambio). */
const ALCANCE: Record<Rol, string> = {
  paciente: 'Solo verá y gestionará sus propias citas, historias y penalizaciones.',
  medico:
    'Verá sus citas, publicará su agenda y registrará historias clínicas. Debe tener una especialidad para aparecer al agendar.',
  recepcion: 'Verá las citas, los datos de contacto y las penalizaciones de todos los pacientes, y agendará por ellos.',
  admin: 'Tendrá control total: usuarios, roles, tarifas y especialidades. Otórgalo solo a personas de confianza.',
};

interface Pendiente {
  titulo: string;
  cuerpo: ReactNode;
  confirmar: string;
  peligro?: boolean;
  ok: string;
  fn: () => Promise<unknown>;
}

export default function Usuarios({
  usuarios,
  especialidades,
  onChange,
}: {
  usuarios: Usuario[];
  especialidades: Especialidad[];
  onChange: () => void;
}) {
  const { user: yo } = useAuth();
  const soloLectura = esUsuarioDemo(yo); // las reglas también lo impiden: una cuenta demo no administra a otras
  const tituloDemo = 'No disponible en la cuenta de demostración';
  const { busy, aviso, ejecutar } = useAccion();
  const [q, setQ] = useState('');
  const [fRol, setFRol] = useState<Rol | 'todos'>('todos');
  const [fEstado, setFEstado] = useState<'todos' | 'activos' | 'inactivos'>('todos');
  const [editando, setEditando] = useState<{ id: string; nombre: string; apellido: string } | null>(null);
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);

  const visibles = useMemo(
    () =>
      usuarios.filter(
        (u) =>
          (fRol === 'todos' || u.rol === fRol) &&
          (fEstado === 'todos' || (fEstado === 'activos') === u.activo) &&
          (!q.trim() || coincide(`${u.nombre} ${u.apellido} ${u.email}`, q)),
      ),
    [usuarios, q, fRol, fEstado],
  );
  const cuenta = (r: Rol) => usuarios.filter((u) => u.rol === r).length;

  /** Citas vigentes (pendientes o confirmadas, futuras) de una persona: se avisan antes de cambiarle el rol o desactivarla. */
  async function citasProximas(u: Usuario) {
    const campo = u.rol === 'medico' ? 'medicoId' : 'pacienteId';
    const citas = await getCitasDe(campo, u.id);
    return citas.filter((c) => (c.estado === 'pendiente' || c.estado === 'confirmada') && !yaPaso(c.fecha, c.hora));
  }

  async function pedirCambioRol(u: Usuario, nuevo: Rol) {
    if (nuevo === u.rol) return;
    await ejecutar(async () => {
      const proximas = u.rol === 'medico' || u.rol === 'paciente' ? await citasProximas(u) : [];
      setPendiente({
        titulo: `Cambiar el rol de ${u.nombre} ${u.apellido}`,
        peligro: nuevo === 'admin',
        confirmar: `Sí, cambiar a ${NOMBRE_ROL[nuevo]}`,
        ok: `${u.nombre} ${u.apellido} ahora es ${NOMBRE_ROL[nuevo]}.`,
        cuerpo: (
          <>
            <p>
              Pasará de <strong>{NOMBRE_ROL[u.rol]}</strong> a <strong>{NOMBRE_ROL[nuevo]}</strong>.
            </p>
            <p>{ALCANCE[nuevo]}</p>
            {u.rol === 'medico' && nuevo !== 'medico' && (
              <p className="warn">
                ⚠ Se le quitará la especialidad.
                {proximas.length > 0 &&
                  ` Tiene ${proximas.length} cita(s) próxima(s) como médico: seguirán agendadas a su nombre; cancélalas o reasígnalas desde Citas.`}
              </p>
            )}
            {u.rol === 'paciente' && proximas.length > 0 && (
              <p className="warn">⚠ Tiene {proximas.length} cita(s) próxima(s) como paciente; seguirán agendadas.</p>
            )}
          </>
        ),
        fn: async () => {
          await actualizarUsuario(
            u.id,
            nuevo === 'medico' ? { rol: nuevo } : { rol: nuevo, especialidadId: deleteField() },
          );
          onChange();
        },
      });
    });
  }

  function pedirDemo(u: Usuario, marcar: boolean) {
    setPendiente({
      titulo: marcar
        ? `Marcar a ${u.nombre} ${u.apellido} como cuenta de demostración`
        : `Quitar la marca de demostración a ${u.nombre} ${u.apellido}`,
      peligro: !marcar,
      confirmar: marcar ? 'Sí, marcar como demo' : 'Sí, quitar la marca',
      ok: marcar ? `${u.nombre} ${u.apellido} ahora es una cuenta de demostración.` : `Marca de demostración retirada.`,
      cuerpo: marcar ? (
        <>
          <p>
            Úsalo solo en las cuentas de los botones «Entrar como…»: su clave la conoce cualquiera que visite la web.
          </p>
          <p>
            Aunque sea administradora, esta cuenta <strong>no podrá</strong> cambiar roles, activar o desactivar a otras
            cuentas, publicar agendas de médicos ni activar o desactivar especialidades. Sí podrá editar tarifas.
          </p>
        </>
      ) : (
        <p className="warn">
          ⚠ Si esta cuenta sigue siendo pública y es administradora, cualquiera podrá usarla para gestionar usuarios y
          roles. Hazlo solo si ya no se usa en la demo.
        </p>
      ),
      fn: () => actualizarUsuario(u.id, { demo: marcar }).then(onChange),
    });
  }

  async function pedirEstado(u: Usuario) {
    if (!u.activo) {
      await ejecutar(
        () => actualizarUsuario(u.id, { activo: true }).then(onChange),
        `${u.nombre} ${u.apellido} fue activado: ya puede ingresar.`,
      );
      return;
    }
    await ejecutar(async () => {
      const proximas = await citasProximas(u);
      setPendiente({
        titulo: `Desactivar a ${u.nombre} ${u.apellido}`,
        peligro: true,
        confirmar: 'Sí, desactivar',
        ok: `${u.nombre} ${u.apellido} fue desactivado.`,
        cuerpo: (
          <>
            <p>No podrá ingresar al sistema. Sus datos e historial se conservan y puedes reactivarlo cuando quieras.</p>
            {u.rol === 'medico' && <p>Dejará de aparecer al agendar nuevas citas.</p>}
            {proximas.length > 0 && (
              <p className="warn">
                ⚠ Tiene {proximas.length} cita(s) próxima(s). Seguirán agendadas: cancélalas desde Citas si corresponde.
              </p>
            )}
          </>
        ),
        fn: () => actualizarUsuario(u.id, { activo: false }).then(onChange),
      });
    });
  }

  return (
    <Card title="Usuarios y roles">
      <p className="muted">
        Las personas se registran solas como <strong>pacientes</strong>. Para dar de alta a un médico o a recepción,
        pídele que cree su cuenta y cámbiale aquí el rol.
      </p>
      <div className="toolbar">
        <label className="grow">
          Buscar
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Nombre, apellido o correo"
            autoComplete="off"
          />
        </label>
      </div>
      <Filtros
        etiquetaGrupo="Filtrar por rol"
        valor={fRol}
        onChange={setFRol}
        opciones={[
          { id: 'todos', texto: 'Todos', n: usuarios.length },
          ...ROLES.map((r) => ({
            id: r,
            texto: NOMBRE_ROL[r][0].toUpperCase() + NOMBRE_ROL[r].slice(1),
            n: cuenta(r),
          })),
        ]}
      />
      <Filtros
        etiquetaGrupo="Filtrar por estado"
        valor={fEstado}
        onChange={setFEstado}
        opciones={[
          { id: 'todos', texto: 'Todos' },
          { id: 'activos', texto: 'Activos' },
          { id: 'inactivos', texto: 'Inactivos' },
        ]}
      />
      <Aviso aviso={aviso} />
      <p className="muted small" role="status">
        Mostrando {visibles.length} de {usuarios.length} usuarios.
      </p>
      {visibles.length === 0 ? (
        <Vacio titulo="Ningún usuario coincide" texto="Prueba con otro nombre o quita los filtros.">
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setQ('');
              setFRol('todos');
              setFEstado('todos');
            }}
          >
            Quitar filtros
          </button>
        </Vacio>
      ) : (
        <div className="table-wrap">
          <table className="stack">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Rol</th>
                <th>Especialidad</th>
                <th>Estado</th>
                <th>Demo</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((u) => {
                const yoMismo = u.id === yo?.id;
                return (
                  <tr key={u.id} className={u.activo ? undefined : 'inactiva'}>
                    <td data-label="Nombre">
                      {editando?.id === u.id ? (
                        <form
                          className="row"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void ejecutar(
                              () =>
                                actualizarUsuario(u.id, {
                                  nombre: editando.nombre.trim(),
                                  apellido: editando.apellido.trim(),
                                }).then(() => {
                                  setEditando(null);
                                  onChange();
                                }),
                              'Nombre actualizado.',
                            );
                          }}
                        >
                          <input
                            required
                            aria-label={`Nombre de ${u.nombre}`}
                            value={editando.nombre}
                            maxLength={80}
                            onChange={(e) => setEditando({ ...editando, nombre: e.target.value })}
                          />
                          <input
                            required
                            aria-label={`Apellido de ${u.nombre}`}
                            value={editando.apellido}
                            maxLength={80}
                            onChange={(e) => setEditando({ ...editando, apellido: e.target.value })}
                          />
                          <button type="submit" disabled={busy}>
                            Guardar
                          </button>
                          <button type="button" className="secondary" onClick={() => setEditando(null)}>
                            Cancelar
                          </button>
                        </form>
                      ) : (
                        <>
                          {u.nombre} {u.apellido}
                          {yoMismo && <span className="muted small"> (tú)</span>}{' '}
                          {!soloLectura && (
                            <button
                              className="link"
                              aria-label={`Editar nombre de ${u.nombre} ${u.apellido}`}
                              onClick={() => setEditando({ id: u.id, nombre: u.nombre, apellido: u.apellido })}
                            >
                              Editar
                            </button>
                          )}
                        </>
                      )}
                    </td>
                    <td data-label="Correo">{u.email}</td>
                    <td data-label="Rol">
                      <select
                        aria-label={`Rol de ${u.nombre}`}
                        value={u.rol}
                        disabled={yoMismo || busy || soloLectura}
                        title={soloLectura ? tituloDemo : yoMismo ? 'No puedes cambiar tu propio rol' : undefined}
                        onChange={(e) => void pedirCambioRol(u, e.target.value as Rol)}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td data-label="Especialidad">
                      {u.rol === 'medico' && (
                        <>
                          <select
                            aria-label={`Especialidad de ${u.nombre}`}
                            value={u.especialidadId ?? ''}
                            disabled={busy || soloLectura}
                            title={soloLectura ? tituloDemo : undefined}
                            onChange={(e) =>
                              void ejecutar(
                                () =>
                                  actualizarUsuario(u.id, {
                                    especialidadId: e.target.value || deleteField(),
                                  }).then(onChange),
                                'Especialidad actualizada.',
                              )
                            }
                          >
                            <option value="">— Sin asignar</option>
                            {especialidades
                              .filter((s) => estaActiva(s) || s.id === u.especialidadId)
                              .map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.nombre}
                                  {estaActiva(s) ? '' : ' (desactivada)'}
                                </option>
                              ))}
                          </select>
                          {!u.especialidadId && (
                            <span className="warn small">Sin especialidad: no aparece al agendar.</span>
                          )}
                        </>
                      )}
                    </td>
                    <td data-label="Estado">
                      <Badge value={u.activo ? 'activo' : 'inactivo'} />
                    </td>
                    <td data-label="Demo">
                      <input
                        type="checkbox"
                        aria-label={`Cuenta de demostración de ${u.nombre} ${u.apellido}`}
                        checked={u.demo === true}
                        disabled={yoMismo || busy || soloLectura}
                        title={
                          soloLectura
                            ? tituloDemo
                            : yoMismo
                              ? 'No puedes marcar tu propia cuenta'
                              : 'Cuenta pública de los botones «Entrar como…»'
                        }
                        onChange={(e) => pedirDemo(u, e.target.checked)}
                      />
                    </td>
                    <td data-label="Acciones">
                      <button
                        disabled={yoMismo || busy || soloLectura}
                        title={soloLectura ? tituloDemo : yoMismo ? 'No puedes desactivar tu propia cuenta' : undefined}
                        className={u.activo ? 'danger-outline' : 'secondary'}
                        onClick={() => void pedirEstado(u)}
                      >
                        {u.activo ? 'Desactivar' : 'Activar'}
                      </button>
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
