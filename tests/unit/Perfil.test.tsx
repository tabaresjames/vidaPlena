import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Usuario } from '../../src/types';

const auth = vi.hoisted(() => ({ user: null as Usuario | null, guardarPerfil: vi.fn(), cambiarClave: vi.fn() }));
vi.mock('../../src/auth/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../../src/lib/db', () => ({ getEspecialidad: vi.fn().mockResolvedValue(null) }));

import Perfil from '../../src/pages/Perfil';

const usuario = (x: Partial<Usuario> = {}): Usuario => ({
  id: 'u1',
  nombre: 'Laura',
  apellido: 'Gómez',
  email: 'laura@clinica.co',
  rol: 'paciente',
  activo: true,
  ...x,
});
afterEach(cleanup);

describe('Mi perfil', () => {
  it('un usuario normal edita sus datos y cambia su contraseña', () => {
    auth.user = usuario();
    render(<Perfil />);
    expect(screen.getByLabelText('Nombre(s)')).toBeEnabled();
    expect(screen.getByLabelText('Apellido(s)')).toBeEnabled();
    expect(screen.getByLabelText('Teléfono')).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled(); // sin cambios todavía
    expect(screen.getByLabelText('Contraseña actual')).toBeInTheDocument();
  });

  it('una cuenta de demostración (marcada `demo`) no cambia su nombre, teléfono ni contraseña', () => {
    auth.user = usuario({ demo: true });
    render(<Perfil />);
    expect(screen.getByLabelText('Nombre(s)')).toBeDisabled();
    expect(screen.getByLabelText('Apellido(s)')).toBeDisabled();
    expect(screen.getByLabelText('Teléfono')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Guardar cambios' })).toBeNull();
    expect(screen.getByText(/el nombre y el teléfono no se pueden cambiar/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Contraseña actual')).toBeNull();
    expect(screen.getByText(/No disponible en las cuentas de demostración/)).toBeInTheDocument();
  });
});
