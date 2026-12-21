import { describe, expect, it } from 'vitest';
import { capitalizar, coincide, normalizar } from '../../src/lib/texto';

describe('texto', () => {
  it('normaliza tildes, mayúsculas y espacios (para detectar duplicados)', () => {
    expect(normalizar('  Cardiología   INFANTIL ')).toBe('cardiologia infantil');
    expect(normalizar('Cardiologia')).toBe(normalizar('CARDIOLOGÍA'));
  });
  it('coincide ignora tildes y mayúsculas; vacío coincide con todo', () => {
    expect(coincide('María Pérez', 'maria')).toBe(true);
    expect(coincide('María Pérez', 'PEREZ')).toBe(true);
    expect(coincide('María Pérez', 'lopez')).toBe(false);
    expect(coincide('María Pérez', '')).toBe(true);
  });
  it('capitaliza respetando conectores', () => {
    expect(capitalizar('medicina  interna')).toBe('Medicina Interna');
    expect(capitalizar('cirugía de la mano')).toBe('Cirugía de la Mano');
    expect(capitalizar('ORL')).toBe('ORL');
  });
});
