import type { Rol } from '../types';

/**
 * Cuentas de demostración (botones «Entrar como…» en el login).
 *
 * - En el emulador usan los usuarios de `npm run seed` (clave `demo1234`).
 * - En producción NO hay nada en el código: correos y clave vienen de variables de entorno en tiempo de
 *   compilación (`VITE_DEMO_PASSWORD`, `VITE_DEMO_EMAIL_PACIENTE|MEDICO|RECEPCION|ADMIN`). Sin ellas no se
 *   muestra ningún botón. Ojo: lo que va en una variable `VITE_*` termina en el JavaScript público.
 */
export interface CuentaDemo {
  rol: Rol;
  etiqueta: string;
  email: string;
}

type Env = Record<string, string | undefined>;

const DEFINICION: { rol: Rol; etiqueta: string; variable: string; emulador: string }[] = [
  { rol: 'paciente', etiqueta: 'Paciente', variable: 'VITE_DEMO_EMAIL_PACIENTE', emulador: 'paciente@demo.co' },
  { rol: 'medico', etiqueta: 'Médico', variable: 'VITE_DEMO_EMAIL_MEDICO', emulador: 'medico@demo.co' },
  { rol: 'recepcion', etiqueta: 'Recepción', variable: 'VITE_DEMO_EMAIL_RECEPCION', emulador: 'recepcion@demo.co' },
  { rol: 'admin', etiqueta: 'Administrador', variable: 'VITE_DEMO_EMAIL_ADMIN', emulador: 'demo.admin@demo.co' },
];

export function configurarDemo(env: Env): { clave: string; cuentas: CuentaDemo[] } {
  const emulador = env.VITE_USE_EMULATORS === 'true';
  const clave = emulador ? 'demo1234' : (env.VITE_DEMO_PASSWORD ?? '');
  if (!clave) return { clave: '', cuentas: [] };
  const cuentas = DEFINICION.map((d) => ({
    rol: d.rol,
    etiqueta: d.etiqueta,
    email: ((emulador ? d.emulador : env[d.variable]) ?? '').trim(),
  })).filter((c) => c.email);
  return { clave, cuentas };
}

const { clave, cuentas } = configurarDemo(import.meta.env as Env);
export const CLAVE_DEMO = clave;
export const CUENTAS_DEMO: CuentaDemo[] = cuentas;

export const esCuentaDemo = (email?: string | null): boolean =>
  !!email && CUENTAS_DEMO.some((c) => c.email.toLowerCase() === email.toLowerCase());

export const MENSAJE_DEMO =
  'Cuenta de demostración compartida: los datos son ficticios y algunas acciones están limitadas (contraseña, roles y desactivación de usuarios).';
