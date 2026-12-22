import type { Rol, Usuario } from '../types';

/**
 * Cuentas de demostración (botones «Entrar como…» en el login).
 *
 * El código NO trae correos ni claves: todo viene de variables `VITE_DEMO_*` al compilar.
 * - En el emulador salen de `.env.emulator` (usuarios falsos de `npm run seed`).
 * - En producción, de tu `.env.local` (ver `.env.example` y `docs/DEMO.md`). Sin `VITE_DEMO_PASSWORD` no se muestra ningún botón.
 * Ojo: lo que va en una variable `VITE_*` termina en el JavaScript público.
 */
export interface CuentaDemo {
  rol: Rol;
  etiqueta: string;
  email: string;
}

type Env = Record<string, string | undefined>;

const DEFINICION: { rol: Rol; etiqueta: string; variable: string }[] = [
  { rol: 'paciente', etiqueta: 'Paciente', variable: 'VITE_DEMO_EMAIL_PACIENTE' },
  { rol: 'medico', etiqueta: 'Médico', variable: 'VITE_DEMO_EMAIL_MEDICO' },
  { rol: 'recepcion', etiqueta: 'Recepción', variable: 'VITE_DEMO_EMAIL_RECEPCION' },
  { rol: 'admin', etiqueta: 'Administrador', variable: 'VITE_DEMO_EMAIL_ADMIN' },
];

export function configurarDemo(env: Env): { clave: string; cuentas: CuentaDemo[] } {
  const clave = env.VITE_DEMO_PASSWORD ?? '';
  if (!clave) return { clave: '', cuentas: [] };
  const cuentas = DEFINICION.map((d) => ({
    rol: d.rol,
    etiqueta: d.etiqueta,
    email: (env[d.variable] ?? '').trim(),
  })).filter((c) => c.email);
  return { clave, cuentas };
}

const { clave, cuentas } = configurarDemo(import.meta.env as Env);
export const CLAVE_DEMO = clave;
export const CUENTAS_DEMO: CuentaDemo[] = cuentas;
/** Hay cuentas de demostración configuradas: es una demo pública (cualquiera puede entrar como personal de la clínica). */
export const DEMO_PUBLICA = CUENTAS_DEMO.length > 0;

/**
 * ¿Esta sesión es de demostración? La única fuente de verdad es la marca `demo` del perfil: es la misma que hacen cumplir
 * las reglas, así que la pantalla y el servidor nunca discrepan. (Una cuenta cuyo correo coincide con un botón pero no
 * tiene la marca no se trata como demo: `npm run verificar:demo` lo señala.)
 */
export const esUsuarioDemo = (u?: Pick<Usuario, 'demo'> | null): boolean => u?.demo === true;

export const MENSAJE_DEMO =
  'Cuenta de demostración compartida: los datos son ficticios y algunas acciones están limitadas (contraseña, nombre, roles y desactivación de usuarios o especialidades).';
export const AVISO_REGISTRO_DEMO =
  'Esta es una demo pública: las cuentas de demostración de recepción y administración pueden ver los datos de quienes se registran. Usa un nombre ficticio y, si puedes, un correo que no sea el tuyo principal.';
