import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { actualizarMiPerfil, crearPerfil } from '../lib/db';
import { MINUTOS_INACTIVIDAD, vigilarInactividad } from '../lib/inactividad';
import type { Usuario } from '../types';

interface Ctx {
  user: Usuario | null;
  loading: boolean;
  blocked: string;
  /** Los pacientes deben verificar su correo para poder reservar. */
  emailVerified: boolean;
  resendVerification: () => Promise<void>;
  /** Guarda nombre, apellido y teléfono del usuario actual y refresca la sesión. */
  guardarPerfil: (d: { nombre: string; apellido: string; telefono: string }) => Promise<void>;
  refreshVerification: () => Promise<boolean>;
  login: (email: string, pass: string) => Promise<void>;
  /** Envía el enlace para restablecer la contraseña. No revela si el correo existe. */
  restablecerClave: (email: string) => Promise<void>;
  /** Cambia la contraseña tras comprobar la actual (reautenticación). */
  cambiarClave: (actual: string, nueva: string) => Promise<void>;
  register: (d: { nombre: string; apellido: string; email: string; telefono: string; pass: string }) => Promise<void>;
  logout: () => Promise<void>;
}
const AuthCtx = createContext<Ctx>(null!);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Usuario | null>(null);
  const [loading, setLoading] = useState(true);
  const [blocked, setBlocked] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const registering = useRef(false); // durante el registro el perfil aún no existe: no expulsar
  const uid = user?.id;

  // Cierre de sesión automático por inactividad.
  useEffect(() => {
    if (!uid) return;
    const v = vigilarInactividad(MINUTOS_INACTIVIDAD * 60_000, () => {
      setBlocked(`Cerramos tu sesión tras ${MINUTOS_INACTIVIDAD} minutos sin actividad. Vuelve a ingresar.`);
      void signOut(auth);
    });
    const eventos = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;
    eventos.forEach((e) => window.addEventListener(e, v.actividad, { passive: true }));
    return () => {
      v.detener();
      eventos.forEach((e) => window.removeEventListener(e, v.actividad));
    };
  }, [uid]);

  useEffect(
    () =>
      onAuthStateChanged(auth, async (fu) => {
        if (!fu) {
          setUser(null);
          setLoading(false);
          return;
        }
        if (registering.current) return;
        setBlocked('');
        setEmailVerified(fu.emailVerified);
        const snap = await getDoc(doc(db, 'users', fu.uid));
        // Usuario desactivado o sin perfil => se trata como no autenticado.
        const u = snap.exists() ? ({ id: fu.uid, ...snap.data() } as Usuario) : null;
        if (!u) setBlocked('Tu cuenta no tiene un perfil asociado. Contacta a la clínica.');
        else if (!u.activo) setBlocked('Tu cuenta está desactivada. Contacta a la clínica.');
        setUser(u?.activo ? u : null);
        if (!u?.activo) await signOut(auth);
        setLoading(false);
      }),
    [],
  );

  const value: Ctx = {
    user,
    loading,
    blocked,
    emailVerified,
    guardarPerfil: async (d) => {
      if (!user) return;
      const limpio = { nombre: d.nombre.trim(), apellido: d.apellido.trim(), telefono: d.telefono.trim() };
      await actualizarMiPerfil(user.id, limpio);
      setUser({ ...user, ...limpio });
    },
    resendVerification: async () => {
      if (auth.currentUser) await sendEmailVerification(auth.currentUser);
    },
    refreshVerification: async () => {
      const fu = auth.currentUser;
      if (!fu) return false;
      await fu.reload();
      await fu.getIdToken(true); // renueva el token: las reglas leen email_verified de ahí
      setEmailVerified(fu.emailVerified);
      return fu.emailVerified;
    },
    login: async (e, p) => {
      await signInWithEmailAndPassword(auth, e, p);
    },
    restablecerClave: async (email) => {
      try {
        await sendPasswordResetEmail(auth, email.trim());
      } catch (e) {
        // Anti-enumeración: "no existe esa cuenta" se trata igual que un envío correcto.
        if ((e as { code?: string }).code !== 'auth/user-not-found') throw e;
      }
    },
    cambiarClave: async (actual, nueva) => {
      const fu = auth.currentUser;
      if (!fu?.email) throw new Error('No hay una sesión activa.');
      try {
        await reauthenticateWithCredential(fu, EmailAuthProvider.credential(fu.email, actual));
      } catch (e) {
        const code = (e as { code?: string }).code;
        if (code === 'auth/invalid-credential' || code === 'auth/wrong-password')
          throw new Error('La contraseña actual no es correcta.', { cause: e });
        throw e;
      }
      await updatePassword(fu, nueva);
    },
    register: async ({ pass, ...p }) => {
      registering.current = true;
      try {
        const cred = await createUserWithEmailAndPassword(auth, p.email, pass);
        await crearPerfil(cred.user.uid, p);
        await sendEmailVerification(cred.user).catch(() => undefined); // si falla, el paciente puede reenviarlo
        setEmailVerified(cred.user.emailVerified);
        setBlocked('');
        setUser({ id: cred.user.uid, ...p, rol: 'paciente', activo: true });
      } finally {
        registering.current = false;
      }
    },
    logout: () => signOut(auth),
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
