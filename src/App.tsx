import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactElement } from 'react';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { esCuentaDemo, MENSAJE_DEMO } from './lib/demo';
import { usingEmulators } from './lib/firebase';
import { usePageTitle } from './lib/usePageTitle';
import Admin from './pages/Admin';
import Agendar from './pages/Agendar';
import Citas from './pages/Citas';
import Dashboard from './pages/Dashboard';
import Disponibilidad from './pages/Disponibilidad';
import Historial from './pages/Historial';
import Login from './pages/Login';
import Penalizaciones from './pages/Penalizaciones';
import Perfil from './pages/Perfil';
import Privacidad from './pages/Privacidad';
import VerifyEmail from './pages/VerifyEmail';
import type { Rol } from './types';

const MENU: { to: string; label: string; roles: Rol[]; el: ReactElement }[] = [
  { to: '/citas', label: 'Citas', roles: ['admin', 'recepcion', 'medico', 'paciente'], el: <Citas /> },
  { to: '/agendar', label: 'Agendar', roles: ['paciente', 'admin', 'recepcion'], el: <Agendar /> },
  { to: '/disponibilidad', label: 'Disponibilidad', roles: ['medico'], el: <Disponibilidad /> },
  { to: '/historial', label: 'Historia clínica', roles: ['medico', 'paciente'], el: <Historial /> },
  { to: '/penalizaciones', label: 'Penalizaciones', roles: ['admin', 'recepcion', 'paciente'], el: <Penalizaciones /> },
  { to: '/dashboard', label: 'Métricas', roles: ['admin', 'recepcion'], el: <Dashboard /> },
  { to: '/perfil', label: 'Mi perfil', roles: ['admin', 'recepcion', 'medico', 'paciente'], el: <Perfil /> },
  { to: '/admin', label: 'Administración', roles: ['admin'], el: <Admin /> },
];

/** Título de la pestaña + encabezado principal (solo para lectores de pantalla) según la sección actual. */
function Seccion({ items }: { items: { to: string; label: string }[] }) {
  const { pathname } = useLocation();
  const actual = items.find((m) => pathname.startsWith(m.to))?.label ?? 'Inicio';
  usePageTitle(actual);
  return <h1 className="sr-only">{actual}</h1>;
}

const Pie = () => (
  <footer className="foot">
    <span>Vida Plena · proyecto de portafolio con datos de demostración</span>
    <a href="/privacidad">Política de privacidad</a>
  </footer>
);

function Shell() {
  const { user, loading, logout, emailVerified } = useAuth();
  if (loading)
    return (
      <p role="status" className="center">
        Cargando…
      </p>
    );
  if (!user)
    return (
      <Routes>
        <Route path="/privacidad" element={<Privacidad />} />
        <Route path="*" element={<Login />} />
      </Routes>
    );
  if (user.rol === 'paciente' && !emailVerified)
    return (
      <>
        <header className="top">
          <strong className="brand">✚ Vida Plena</strong>
          <span className="who" style={{ marginLeft: 'auto' }}>
            <button className="link" onClick={logout}>
              Salir
            </button>
          </span>
        </header>
        <VerifyEmail />
      </>
    );
  const items = MENU.filter((m) => m.roles.includes(user.rol));
  return (
    <>
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <header className="top">
        <strong className="brand">✚ Vida Plena</strong>
        <nav aria-label="Principal">
          {items.map((m) => (
            <NavLink key={m.to} to={m.to}>
              {m.label}
            </NavLink>
          ))}
        </nav>
        <span className="who">
          {user.nombre} · {user.rol}{' '}
          <button className="link" onClick={logout}>
            Salir
          </button>
        </span>
      </header>
      {usingEmulators && (
        <p className="demo">Modo demostración: datos locales de prueba (emulador). No ingrese datos reales.</p>
      )}
      {esCuentaDemo(user.email) && (
        <p className="demo" role="note">
          {MENSAJE_DEMO}
        </p>
      )}
      <main id="contenido">
        <Seccion items={items} />
        <Routes>
          {items.map((m) => (
            <Route key={m.to} path={m.to} element={m.el} />
          ))}
          <Route path="/privacidad" element={<Privacidad />} />
          <Route path="*" element={<Navigate to="/citas" replace />} />
        </Routes>
      </main>
      <Pie />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Shell />
      </AuthProvider>
    </BrowserRouter>
  );
}
