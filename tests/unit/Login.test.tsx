import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({
  login: vi.fn(),
  register: vi.fn(),
  restablecerClave: vi.fn(),
  blocked: '',
}));
vi.mock('../../src/auth/AuthContext', () => ({ useAuth: () => auth }));

async function cargarLogin(env: Record<string, string>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  return (await import('../../src/pages/Login')).default;
}
const CON_DEMO = {
  VITE_DEMO_PASSWORD: 'ClaveDemo2026',
  VITE_DEMO_EMAIL_PACIENTE: 'demo+paciente@x.co',
  VITE_DEMO_EMAIL_ADMIN: 'demo+admin@x.co',
};
const SIN_DEMO = { VITE_DEMO_PASSWORD: '', VITE_DEMO_EMAIL_PACIENTE: '', VITE_DEMO_EMAIL_ADMIN: '' };

beforeEach(() => {
  auth.login.mockReset();
  auth.blocked = '';
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe('Login: acceso rápido a la demo', () => {
  it('muestra un botón por cuenta configurada y entra con el correo y la clave de las variables', async () => {
    auth.login.mockResolvedValue(undefined);
    const Login = await cargarLogin(CON_DEMO);
    render(<Login />);
    expect(screen.getAllByRole('button', { name: /^Entrar como/ })).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Entrar como administrador' }));
    await waitFor(() => expect(auth.login).toHaveBeenCalledWith('demo+admin@x.co', 'ClaveDemo2026'));
  });

  it('REGRESIÓN: si la cuenta queda bloqueada (login correcto pero perfil desactivado) la pantalla no queda inutilizada', async () => {
    auth.login.mockResolvedValue(undefined); // el bloqueo ocurre después, en AuthContext, y esta pantalla sigue montada
    const Login = await cargarLogin(CON_DEMO);
    render(<Login />);
    const boton = screen.getByRole('button', { name: 'Entrar como paciente' });
    fireEvent.click(boton);
    await waitFor(() => expect(auth.login).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Entrar como paciente' })).toBeEnabled());
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();
  });

  it('si el inicio de sesión falla, muestra un mensaje comprensible y se puede reintentar', async () => {
    auth.login.mockRejectedValue({ code: 'auth/invalid-credential' });
    const Login = await cargarLogin(CON_DEMO);
    render(<Login />);
    fireEvent.click(screen.getByRole('button', { name: 'Entrar como paciente' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos.');
    expect(screen.getByRole('button', { name: 'Entrar como paciente' })).toBeEnabled();
  });

  it('sin variables de demo no aparece la sección ni el aviso de demo pública en el registro', async () => {
    const Login = await cargarLogin(SIN_DEMO);
    render(<Login />);
    expect(screen.queryByText('¿Solo quieres explorar?')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Crea tu cuenta/ }));
    expect(screen.queryByText(/demo pública/)).toBeNull();
    expect(screen.getByText(/Escribe tu nombre real/)).toBeInTheDocument();
  });

  it('en una demo pública, el registro advierte que no se usen datos reales', async () => {
    const Login = await cargarLogin(CON_DEMO);
    render(<Login />);
    fireEvent.click(screen.getByRole('button', { name: /Crea tu cuenta/ }));
    expect(screen.getByText(/Esta es una demo pública/)).toBeInTheDocument();
    expect(screen.getByText(/nombre ficticio/)).toBeInTheDocument();
    expect(screen.queryByText(/Escribe tu nombre real/)).toBeNull();
    expect(screen.queryByText('¿Solo quieres explorar?')).toBeNull(); // los botones solo se ofrecen al iniciar sesión
  });
});
