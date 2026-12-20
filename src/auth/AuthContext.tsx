import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { crearPerfil } from '../lib/db';
import type { Usuario } from '../types';

interface Ctx {
  user: Usuario | null; loading: boolean; blocked: string;
  login: (email: string, pass: string) => Promise<void>;
  register: (d: { nombre: string; apellido: string; email: string; telefono: string; pass: string }) => Promise<void>;
  logout: () => Promise<void>;
}
const AuthCtx = createContext<Ctx>(null!);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Usuario | null>(null);
  const [loading, setLoading] = useState(true);
  const [blocked, setBlocked] = useState('');
  const registering = useRef(false); // durante el registro el perfil aún no existe: no expulsar

  useEffect(() =>
    onAuthStateChanged(auth, async (fu) => {
      if (!fu) { setUser(null); setLoading(false); return; }
      if (registering.current) return;
      setBlocked('');
      const snap = await getDoc(doc(db, 'users', fu.uid));
      // Usuario desactivado o sin perfil => se trata como no autenticado.
      const u = snap.exists() ? ({ id: fu.uid, ...snap.data() } as Usuario) : null;
      if (!u) setBlocked('Tu cuenta no tiene un perfil asociado. Contacta a la clínica.');
      else if (!u.activo) setBlocked('Tu cuenta está desactivada. Contacta a la clínica.');
      setUser(u?.activo ? u : null);
      if (!u?.activo) await signOut(auth);
      setLoading(false);
    }), []);

  const value: Ctx = {
    user, loading, blocked,
    login: async (e, p) => { await signInWithEmailAndPassword(auth, e, p); },
    register: async ({ pass, ...p }) => {
      registering.current = true;
      try {
        const cred = await createUserWithEmailAndPassword(auth, p.email, pass);
        await crearPerfil(cred.user.uid, p);
        setBlocked('');
        setUser({ id: cred.user.uid, ...p, rol: 'paciente', activo: true });
      } finally { registering.current = false; }
    },
    logout: () => signOut(auth),
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
