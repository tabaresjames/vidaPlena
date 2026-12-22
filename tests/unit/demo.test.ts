import { afterEach, describe, expect, it, vi } from 'vitest';
import { configurarDemo } from '../../src/lib/demo';

describe('configurarDemo', () => {
  it('sin contraseña no hay botones (aunque haya correos)', () => {
    expect(configurarDemo({ VITE_DEMO_EMAIL_PACIENTE: 'a@b.co' })).toEqual({ clave: '', cuentas: [] });
    expect(configurarDemo({ VITE_DEMO_PASSWORD: '', VITE_DEMO_EMAIL_PACIENTE: 'a@b.co' }).cuentas).toEqual([]);
  });

  it('usa solo las variables definidas, recorta los correos e ignora las vacías', () => {
    const { clave, cuentas } = configurarDemo({
      VITE_DEMO_PASSWORD: 'secreta-123',
      VITE_DEMO_EMAIL_PACIENTE: ' p@x.co ',
      VITE_DEMO_EMAIL_ADMIN: 'a@x.co',
      VITE_DEMO_EMAIL_MEDICO: '  ',
    });
    expect(clave).toBe('secreta-123');
    expect(cuentas).toEqual([
      { rol: 'paciente', etiqueta: 'Paciente', email: 'p@x.co' },
      { rol: 'admin', etiqueta: 'Administrador', email: 'a@x.co' },
    ]);
  });

  it('el código no trae credenciales por defecto: sin variables no hay nada, ni en el emulador', () => {
    expect(configurarDemo({ VITE_USE_EMULATORS: 'true' })).toEqual({ clave: '', cuentas: [] });
  });
});

describe('esUsuarioDemo (la marca `demo` del perfil es la única fuente de verdad)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });
  const cargar = async (env: Record<string, string>) => {
    vi.resetModules();
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    return import('../../src/lib/demo');
  };

  it('manda la marca del perfil, no el correo, y no importa que no haya botones configurados', async () => {
    const m = await cargar({ VITE_DEMO_PASSWORD: '', VITE_DEMO_EMAIL_PACIENTE: '' });
    expect(m.esUsuarioDemo({ demo: true })).toBe(true);
    expect(m.esUsuarioDemo({ demo: false })).toBe(false);
    expect(m.esUsuarioDemo({})).toBe(false);
    expect(m.esUsuarioDemo(null)).toBe(false);
    expect(m.DEMO_PUBLICA).toBe(false);
  });

  it('un correo de la lista sin la marca NO se trata como demo (pantalla y reglas coinciden)', async () => {
    const m = await cargar({ VITE_DEMO_PASSWORD: 'x', VITE_DEMO_EMAIL_ADMIN: 'Demo+Admin@X.co' });
    expect(m.esUsuarioDemo({})).toBe(false);
    expect(m.esUsuarioDemo({ demo: true })).toBe(true);
    expect(m.DEMO_PUBLICA).toBe(true);
  });
});
