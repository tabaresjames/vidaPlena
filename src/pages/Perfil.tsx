import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import { Card } from '../components/ui';
import { mensajeError } from '../lib/errores';

export default function Perfil() {
  const { user, guardarPerfil } = useAuth();
  const u = user!;
  const [f, setF] = useState({ nombre: u.nombre, apellido: u.apellido, telefono: u.telefono ?? '' });
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await guardarPerfil(f);
      setMsg({ ok: true, texto: 'Datos actualizados.' });
    } catch (x) {
      setMsg({ ok: false, texto: mensajeError(x) });
    }
  }

  return (
    <Card title="Mi perfil">
      <form onSubmit={guardar}>
        <label>
          Nombre(s)
          <input required value={f.nombre} onChange={set('nombre')} maxLength={80} autoComplete="given-name" />
        </label>
        <label>
          Apellido(s)
          <input required value={f.apellido} onChange={set('apellido')} maxLength={80} autoComplete="family-name" />
        </label>
        <label>
          Teléfono
          <input value={f.telefono} onChange={set('telefono')} inputMode="tel" autoComplete="tel" />
        </label>
        <label>
          Correo
          <input value={u.email} disabled readOnly />
        </label>
        <p className="muted">
          Las citas que ya fueron creadas conservan el nombre con el que se agendaron. El rol solo lo cambia un
          administrador.
        </p>
        {msg && (
          <p role={msg.ok ? 'status' : 'alert'} className={msg.ok ? 'notice' : 'error'}>
            {msg.texto}
          </p>
        )}
        <button type="submit">Guardar cambios</button>
      </form>
    </Card>
  );
}
