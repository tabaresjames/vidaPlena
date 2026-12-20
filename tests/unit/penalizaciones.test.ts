import { describe, expect, it } from 'vitest';
import { horasHastaCita, montoPenalizacion } from '../../src/lib/penalizaciones';

const ahora = new Date('2026-12-21T09:00:00');
describe('montoPenalizacion', () => {
  it('sin penalización con 24 h o más', () => expect(montoPenalizacion(100000, '2026-12-22', '09:00', ahora)).toBe(0));
  it('20 % si faltan menos de 24 h', () => expect(montoPenalizacion(100000, '2026-12-22', '08:59', ahora)).toBe(20000));
  it('20 % si es el mismo día', () => expect(montoPenalizacion(50000, '2026-12-21', '15:00', ahora)).toBe(10000));
  it('calcula horas correctamente', () => expect(horasHastaCita('2026-12-21', '12:00', ahora)).toBe(3));
});
