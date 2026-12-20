import { describe, expect, it } from 'vitest';
import { mensajeError } from '../../src/lib/errores';

const fb = (code: string) => Object.assign(new Error(`Firebase: Error (${code}).`), { code });

describe('mensajeError', () => {
  it('credenciales incorrectas', () =>
    expect(mensajeError(fb('auth/invalid-credential'))).toBe('Correo o contraseña incorrectos.'));
  it('no distingue correo inexistente de clave incorrecta (anti-enumeración)', () => {
    expect(mensajeError(fb('auth/user-not-found'))).toBe(mensajeError(fb('auth/wrong-password')));
    expect(mensajeError(fb('auth/user-not-found'))).toBe(mensajeError(fb('auth/invalid-credential')));
  });
  it('correo ya registrado', () =>
    expect(mensajeError(fb('auth/email-already-in-use'))).toMatch(/Ya existe una cuenta/));
  it('Firestore: permiso denegado (con y sin prefijo)', () => {
    expect(mensajeError(fb('permission-denied'))).toMatch(/No tienes permiso/);
    expect(mensajeError(fb('firestore/permission-denied'))).toMatch(/No tienes permiso/);
  });
  it('red caída', () => expect(mensajeError(fb('auth/network-request-failed'))).toMatch(/conexión/));
  it('errores propios de la app se muestran tal cual', () =>
    expect(mensajeError(new Error('La hora fin debe ser posterior.'))).toBe('La hora fin debe ser posterior.'));
  it('un código desconocido nunca expone texto técnico', () => {
    const m = mensajeError(fb('auth/algo-nuevo'));
    expect(m).toMatch(/error inesperado/);
    expect(m).not.toMatch(/Firebase|auth\//);
  });
  it('valores raros no rompen', () => {
    expect(mensajeError(undefined)).toMatch(/error inesperado/);
    expect(mensajeError('texto')).toMatch(/error inesperado/);
  });
});
