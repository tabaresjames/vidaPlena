import { mensajeError } from '../lib/errores';
import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import { Badge, Card, Status, useAsync } from '../components/ui';
import { actualizarUsuario, getEspecialidades, getUsuarios, guardarEspecialidad } from '../lib/db';
import { cop } from '../lib/format';
import type { Rol } from '../types';

const ROLES: Rol[] = ['paciente', 'medico', 'recepcion', 'admin'];

export default function Admin() {
  const { user: yo } = useAuth();
  const users = useAsync(getUsuarios, []);
  const esp = useAsync(getEspecialidades, []);
  const [nombre, setNombre] = useState('');
  const [tarifa, setTarifa] = useState('');
  const [msg, setMsg] = useState('');
  const [editando, setEditando] = useState<{ id: string; nombre: string; apellido: string } | null>(null);

  const guard = async (fn: () => Promise<unknown>, after: () => void) => {
    try {
      await fn();
      after();
      setMsg('');
    } catch (e) {
      setMsg(mensajeError(e));
    }
  };
  async function addEsp(e: FormEvent) {
    e.preventDefault();
    await guard(
      () => guardarEspecialidad({ nombre: nombre.trim(), tarifaBase: Number(tarifa) }),
      () => {
        setNombre('');
        setTarifa('');
        esp.reload();
      },
    );
  }
  return (
    <>
      <Card title="Usuarios y roles">
        {msg && (
          <p role="alert" className="error">
            {msg}
          </p>
        )}
        <Status loading={users.loading} error={users.error} />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Rol</th>
                <th>Especialidad</th>
                <th>Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.data?.map((u) => (
                <tr key={u.id}>
                  <td>
                    {editando?.id === u.id ? (
                      <form
                        className="row"
                        onSubmit={(e) => {
                          e.preventDefault();
                          guard(
                            () =>
                              actualizarUsuario(u.id, {
                                nombre: editando.nombre.trim(),
                                apellido: editando.apellido.trim(),
                              }),
                            () => {
                              setEditando(null);
                              users.reload();
                            },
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
                        <button type="submit">Guardar</button>
                        <button type="button" className="link" onClick={() => setEditando(null)}>
                          Cancelar
                        </button>
                      </form>
                    ) : (
                      <>
                        {u.nombre} {u.apellido}{' '}
                        <button
                          className="link"
                          aria-label={`Editar nombre de ${u.nombre} ${u.apellido}`}
                          onClick={() => setEditando({ id: u.id, nombre: u.nombre, apellido: u.apellido })}
                        >
                          Editar
                        </button>
                      </>
                    )}
                  </td>
                  <td>{u.email}</td>
                  <td>
                    <select
                      aria-label={`Rol de ${u.nombre}`}
                      value={u.rol}
                      disabled={u.id === yo?.id}
                      onChange={(e) =>
                        guard(() => actualizarUsuario(u.id, { rol: e.target.value as Rol }), users.reload)
                      }
                    >
                      {ROLES.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    {u.rol === 'medico' && (
                      <select
                        aria-label={`Especialidad de ${u.nombre}`}
                        value={u.especialidadId ?? ''}
                        onChange={(e) =>
                          guard(() => actualizarUsuario(u.id, { especialidadId: e.target.value }), users.reload)
                        }
                      >
                        <option value="">—</option>
                        {esp.data?.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.nombre}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td>
                    <Badge value={u.activo ? 'activo' : 'inactivo'} />
                  </td>
                  <td>
                    <button
                      disabled={u.id === yo?.id}
                      title={u.id === yo?.id ? 'No puedes desactivar tu propia cuenta' : undefined}
                      className={u.activo ? 'danger' : ''}
                      onClick={() => guard(() => actualizarUsuario(u.id, { activo: !u.activo }), users.reload)}
                    >
                      {u.activo ? 'Desactivar' : 'Activar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Especialidades">
        <form onSubmit={addEsp} className="row">
          <input
            required
            placeholder="Nombre (ej. Cardiología)"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={80}
            aria-label="Nombre de la especialidad"
          />
          <input
            required
            type="number"
            min={0}
            placeholder="Tarifa base (COP)"
            value={tarifa}
            onChange={(e) => setTarifa(e.target.value)}
            aria-label="Tarifa base"
          />
          <button type="submit">Añadir</button>
        </form>
        <ul>
          {esp.data?.map((e) => (
            <li key={e.id}>
              {e.nombre} — {cop(e.tarifaBase)}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
