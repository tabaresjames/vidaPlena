import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import { Aviso, Card, useAccion, useAsync } from '../components/ui';
import { getEspecialidad } from '../lib/db';
import { errorTelefono } from '../lib/fechas';
import { esUsuarioDemo } from '../lib/demo';

const NOMBRE_ROL = { paciente: 'Paciente', medico: 'Médico', recepcion: 'Recepción', admin: 'Administrador' } as const;

export default function Perfil() {
  const { user, guardarPerfil } = useAuth();
  const u = user!;
  const demo = esUsuarioDemo(u); // cuenta pública compartida: no cambia su identidad (las reglas también lo impiden)
  const [f, setF] = useState({ nombre: u.nombre, apellido: u.apellido, telefono: u.telefono ?? '' });
  const datos = useAccion();
  const esp = useAsync(
    () => (u.especialidadId ? getEspecialidad(u.especialidadId) : Promise.resolve(null)),
    [u.especialidadId],
  );
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const cambio =
    f.nombre.trim() !== u.nombre || f.apellido.trim() !== u.apellido || f.telefono.trim() !== (u.telefono ?? '');

  function guardar(e: FormEvent) {
    e.preventDefault();
    const tel = errorTelefono(f.telefono);
    if (tel) return datos.avisar('error', tel);
    void datos.ejecutar(() => guardarPerfil(f), 'Datos actualizados.');
  }

  return (
    <>
      <Card title="Mi perfil">
        <form onSubmit={guardar}>
          <label>
            Nombre(s)
            <input
              required
              value={f.nombre}
              onChange={set('nombre')}
              maxLength={80}
              autoComplete="given-name"
              disabled={demo}
            />
          </label>
          <label>
            Apellido(s)
            <input
              required
              value={f.apellido}
              onChange={set('apellido')}
              maxLength={80}
              autoComplete="family-name"
              disabled={demo}
            />
          </label>
          <label>
            Teléfono
            <input
              value={f.telefono}
              onChange={set('telefono')}
              inputMode="tel"
              autoComplete="tel"
              maxLength={20}
              disabled={demo}
            />
          </label>
          <label>
            Correo
            <input value={u.email} disabled readOnly />
          </label>
          <p className="muted">
            Rol: <strong>{NOMBRE_ROL[u.rol]}</strong>
            {u.rol === 'medico' && (
              <>
                {' '}
                · Especialidad: <strong>{esp.data?.nombre ?? (u.especialidadId ? '…' : 'sin asignar')}</strong>
              </>
            )}
          </p>
          {demo ? (
            <p className="hint">
              En las cuentas de demostración el nombre y el teléfono no se pueden cambiar: las usan todos los
              visitantes.
            </p>
          ) : (
            <>
              <p className="hint">
                Las citas que ya fueron creadas conservan el nombre con el que se agendaron. El correo y el rol solo los
                cambia un administrador.
              </p>
              <Aviso aviso={datos.aviso} />
              <button type="submit" disabled={datos.busy || !cambio}>
                Guardar cambios
              </button>
            </>
          )}
        </form>
      </Card>
      {esUsuarioDemo(u) ? (
        <Card title="Cambiar contraseña">
          <p className="muted">No disponible en las cuentas de demostración, porque las comparte todo el mundo.</p>
        </Card>
      ) : (
        <CambiarClave />
      )}
    </>
  );
}

function CambiarClave() {
  const { cambiarClave } = useAuth();
  const { busy, aviso, ejecutar, avisar } = useAccion();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repite, setRepite] = useState('');

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (nueva.length < 8) return avisar('error', 'La contraseña nueva debe tener al menos 8 caracteres.');
    if (nueva !== repite) return avisar('error', 'Las contraseñas nuevas no coinciden.');
    if (nueva === actual) return avisar('error', 'La contraseña nueva debe ser distinta de la actual.');
    void ejecutar(async () => {
      await cambiarClave(actual, nueva);
      setActual('');
      setNueva('');
      setRepite('');
    }, 'Contraseña actualizada.');
  }

  return (
    <Card title="Cambiar contraseña">
      <form onSubmit={enviar}>
        <label>
          Contraseña actual
          <input
            type="password"
            required
            value={actual}
            onChange={(e) => setActual(e.target.value)}
            autoComplete="current-password"
          />
        </label>
        <label>
          Contraseña nueva
          <input
            type="password"
            required
            minLength={8}
            value={nueva}
            onChange={(e) => setNueva(e.target.value)}
            autoComplete="new-password"
          />
        </label>
        <label>
          Repite la contraseña nueva
          <input
            type="password"
            required
            value={repite}
            onChange={(e) => setRepite(e.target.value)}
            autoComplete="new-password"
          />
        </label>
        <Aviso aviso={aviso} />
        <button type="submit" disabled={busy}>
          Cambiar contraseña
        </button>
      </form>
    </Card>
  );
}
