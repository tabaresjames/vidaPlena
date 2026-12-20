import { mensajeError } from '../lib/errores';
import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';

export default function Login() {
  const { login, register, blocked } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [f, setF] = useState({ nombre: '', apellido: '', email: '', telefono: '', pass: '' });
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      if (mode === 'login') await login(f.email, f.pass);
      else await register(f);
    } catch (x) {
      setErr(mensajeError(x));
    }
  }
  return (
    <main className="auth">
      <h1>Vida Plena</h1>
      <form onSubmit={submit} className="card">
        <h2>{mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta de paciente'}</h2>
        {mode === 'register' && (
          <>
            <label>
              Nombre(s)
              <input
                required
                value={f.nombre}
                onChange={set('nombre')}
                maxLength={80}
                autoComplete="given-name"
                aria-describedby="ayuda-nombre"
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
                aria-describedby="ayuda-nombre"
              />
            </label>
            <p id="ayuda-nombre" className="muted">
              Escribe tu nombre real: aparecerá en tus citas e historia clínica.
            </p>
            <label>
              Teléfono
              <input value={f.telefono} onChange={set('telefono')} inputMode="tel" autoComplete="tel" />
            </label>
          </>
        )}
        <label>
          Correo
          <input required type="email" value={f.email} onChange={set('email')} autoComplete="email" />
        </label>
        <label>
          Contraseña
          <input
            required
            type="password"
            minLength={8}
            value={f.pass}
            onChange={set('pass')}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          />
        </label>
        {(err || blocked) && (
          <p role="alert" className="error">
            {err || blocked}
          </p>
        )}
        <button type="submit">{mode === 'login' ? 'Entrar' : 'Registrarme'}</button>
        <button type="button" className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? '¿Eres paciente nuevo? Crea tu cuenta' : 'Ya tengo cuenta'}
        </button>
      </form>
    </main>
  );
}
