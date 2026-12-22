import { describe, expect, it } from 'vitest';
import { configurarDemo } from '../../src/lib/demo';

describe('configurarDemo', () => {
  it('en el emulador usa los usuarios de la semilla', () => {
    const { clave, cuentas } = configurarDemo({ VITE_USE_EMULATORS: 'true' });
    expect(clave).toBe('demo1234');
    expect(cuentas.map((c) => c.rol)).toEqual(['paciente', 'medico', 'recepcion', 'admin']);
  });

  it('en producción no muestra nada sin contraseña (no hay valores por defecto en el código)', () => {
    expect(configurarDemo({ VITE_USE_EMULATORS: 'false', VITE_DEMO_EMAIL_PACIENTE: 'a@b.co' }).cuentas).toEqual([]);
  });

  it('en producción usa solo las variables definidas e ignora las vacías', () => {
    const { clave, cuentas } = configurarDemo({
      VITE_USE_EMULATORS: 'false',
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
});
