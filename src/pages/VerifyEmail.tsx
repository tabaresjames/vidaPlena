import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { Card } from '../components/ui';

export default function VerifyEmail() {
  const { user, resendVerification, refreshVerification } = useAuth();
  const [msg, setMsg] = useState('');
  return (
    <main className="auth">
      <Card title="Verifica tu correo">
        <p>
          Enviamos un enlace de verificación a <strong>{user?.email}</strong>. Ábrelo y luego pulsa el botón de abajo.
          Es necesario para reservar citas: protege la clínica del uso indebido.
        </p>
        {msg && (
          <p role="status" className="notice">
            {msg}
          </p>
        )}
        <div className="actions">
          <button
            onClick={async () =>
              setMsg(
                (await refreshVerification())
                  ? ''
                  : 'Aún no aparece verificado. Revisa tu correo (y la carpeta de spam).',
              )
            }
          >
            Ya verifiqué mi correo
          </button>
          <button
            className="link"
            onClick={async () => {
              await resendVerification();
              setMsg('Correo reenviado.');
            }}
          >
            Reenviar correo
          </button>
        </div>
      </Card>
    </main>
  );
}
