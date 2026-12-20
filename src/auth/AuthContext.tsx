import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { crearPerfil } from '../lib/db';
import type { Usuario } from '../types';

interface Ctx {
  user: Usuario | null; loading: boolean;
  login: (email: string, pass: string) => Promise<void>;
  register: (d: { nombre: string; apellido: string; email: string; telefono: string; pass: string }) => Promise<void>;
  logout: () => Promise<void>;
}
const AuthCtx = createContext<Ctx>(null!);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Usuario | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() =>
    onAuthStateChanged(auth, async (fu) => {
      if (!fu) { setUser(null); setLoading(false); return; }
      const snap = await getDoc(doc(db, 'users', fu.uid));
      // Usuario desactivado o sin perfil => se trata como no autenticado.
      const u = snap.exists() ? ({ id: fu.uid, ...snap.data() } as Usuario) : null;
      setUser(u?.activo ? u : null);
      setLoading(false);
    }), []);

  const value: Ctx = {
    user, loading,
    login: async (e, p) => { await signInWithEmailAndPassword(auth, e, p); },
    register: async ({ pass, ...p }) => {
      const cred = await createUserWithEmailAndPassword(auth, p.email, pass);
      await crearPerfil(cred.user.uid, p);
      setUser({ id: cred.user.uid, ...p, rol: 'paciente', activo: true });
    },
    logout: () => signOut(auth),
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
