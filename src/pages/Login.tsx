import { mensajeError } from '../lib/errores';
import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import { errorTelefono } from '../lib/fechas';
import { AVISO_REGISTRO_DEMO, CLAVE_DEMO, CUENTAS_DEMO, DEMO_PUBLICA, type CuentaDemo } from '../lib/demo';

type Modo = 'login' | 'register' | 'reset';

export default function Login() {
  const { login, register, restablecerClave, blocked } = useAuth();
  const [mode, setMode] = useState<Modo>('login');
  const [f, setF] = useState({ nombre: '', apellido: '', email: '', telefono: '', pass: '' });
  const [acepta, setAcepta] = useState(false);
  const [ver, setVer] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const cambiar = (m: Modo) => {
    setMode(m);
    setErr('');
    setOk('');
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setErr('');
    setOk('');
    if (mode === 'register') {
      const tel = errorTelefono(f.telefono);
      if (tel) return setErr(tel);
      if (!acepta) return setErr('Debes aceptar el tratamiento de datos personales para crear la cuenta.');
    }
    setBusy(true);
    try {
      if (mode === 'login') await login(f.email, f.pass);
      else if (mode === 'register') await register(f);
      else {
        await restablecerClave(f.email);
        setOk(
          'Si el correo está registrado, te enviamos un enlace para crear una contraseña nueva. Revisa también el spam.',
        );
      }
    } catch (x) {
      setErr(mensajeError(x));
    } finally {
      setBusy(false);
    }
  }
  async function entrarDemo(c: CuentaDemo) {
    if (busy) return;
    setErr('');
    setBusy(true);
    try {
      await login(c.email, CLAVE_DEMO);
    } catch (x) {
      setErr(mensajeError(x));
    } finally {
      // Si la cuenta quedó bloqueada (desactivada o sin perfil) esta pantalla sigue montada: no dejar los botones inutilizados.
      setBusy(false);
    }
  }
  const titulo =
    mode === 'login' ? 'Iniciar sesión' : mode === 'register' ? 'Crear cuenta de paciente' : 'Recuperar contraseña';
  return (
    <main className="auth" id="contenido">
      <h1>Vida Plena</h1>
      <form onSubmit={submit} className="card" aria-label={titulo}>
        <h2>{titulo}</h2>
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
            {DEMO_PUBLICA && (
              <p role="note" className="notice aviso">
                {AVISO_REGISTRO_DEMO}
              </p>
            )}
            <p id="ayuda-nombre" className="hint">
              {DEMO_PUBLICA
                ? 'Aparecerá en tus citas e historia clínica.'
                : 'Escribe tu nombre real: aparecerá en tus citas e historia clínica.'}
            </p>
            <label>
              Teléfono (opcional)
              <input value={f.telefono} onChange={set('telefono')} inputMode="tel" autoComplete="tel" maxLength={20} />
            </label>
          </>
        )}
        <label>
          Correo
          <input required type="email" value={f.email} onChange={set('email')} autoComplete="email" />
        </label>
        {mode !== 'reset' && (
          <>
            <label>
              Contraseña
              <input
                required
                type={ver ? 'text' : 'password'}
                minLength={8}
                value={f.pass}
                onChange={set('pass')}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                aria-describedby={mode === 'register' ? 'ayuda-clave' : undefined}
              />
            </label>
            {mode === 'register' && (
              <p id="ayuda-clave" className="hint">
                Mínimo 8 caracteres. Mejor si mezclas letras y números.
              </p>
            )}
            <button type="button" className="link" aria-pressed={ver} onClick={() => setVer(!ver)}>
              {ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            </button>
          </>
        )}
        {mode === 'reset' && (
          <p className="hint">
            Escribe el correo de tu cuenta y te enviaremos un enlace para elegir una contraseña nueva.
          </p>
        )}
        {mode === 'register' && (
          <label className="check">
            <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
            <span>
              Autorizo el tratamiento de mis datos personales según la{' '}
              <a href="/privacidad" target="_blank" rel="noopener noreferrer">
                política de privacidad
              </a>
              .
            </span>
          </label>
        )}
        {(err || blocked) && !ok && (
          <p role="alert" className="notice error">
            {err || blocked}
          </p>
        )}
        {ok && (
          <p role="status" className="notice">
            {ok}
          </p>
        )}
        <button type="submit" disabled={busy}>
          {busy ? 'Un momento…' : mode === 'login' ? 'Entrar' : mode === 'register' ? 'Registrarme' : 'Enviar enlace'}
        </button>
        {mode === 'login' && (
          <button type="button" className="link" onClick={() => cambiar('reset')}>
            ¿Olvidaste tu contraseña?
          </button>
        )}
        <button type="button" className="link" onClick={() => cambiar(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login'
            ? '¿Eres paciente nuevo? Crea tu cuenta'
            : mode === 'register'
              ? 'Ya tengo cuenta'
              : 'Volver a iniciar sesión'}
        </button>
      </form>
      {mode === 'login' && CUENTAS_DEMO.length > 0 && (
        <section className="card demo-acceso" aria-labelledby="demo-titulo">
          <h2 id="demo-titulo">¿Solo quieres explorar?</h2>
          <p className="hint">Entra con una cuenta de demostración, sin registrarte. Los datos son ficticios.</p>
          <div className="demo-botones">
            {CUENTAS_DEMO.map((c) => (
              <button
                key={c.rol}
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => void entrarDemo(c)}
              >
                Entrar como {c.etiqueta.toLowerCase()}
              </button>
            ))}
          </div>
        </section>
      )}
      <p className="center small muted">
        <a href="/privacidad">Política de privacidad</a>
      </p>
    </main>
  );
}
