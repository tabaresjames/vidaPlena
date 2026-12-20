import { describe, expect, it } from 'vitest';
import {
  cargoCancelacionTardia,
  cargoInasistencia,
  horasHastaCita,
  montoPenalizacion,
} from '../../src/lib/penalizaciones';

const ahora = new Date('2026-12-21T09:00:00');
describe('montoPenalizacion', () => {
  it('sin penalización con 24 h o más', () => expect(montoPenalizacion(100000, '2026-12-22', '09:00', ahora)).toBe(0));
  it('20 % si faltan menos de 24 h', () => expect(montoPenalizacion(100000, '2026-12-22', '08:59', ahora)).toBe(20000));
  it('20 % si es el mismo día', () => expect(montoPenalizacion(50000, '2026-12-21', '15:00', ahora)).toBe(10000));
  it('calcula horas correctamente', () => expect(horasHastaCita('2026-12-21', '12:00', ahora)).toBe(3));
});

describe('cargos por política', () => {
  it('cancelación tardía = 20 % e inasistencia = 50 % (la inasistencia se redondea hacia abajo)', () => {
    expect(cargoCancelacionTardia(80000)).toBe(16000);
    expect(cargoInasistencia(80000)).toBe(40000);
    expect(cargoCancelacionTardia(33333)).toBe(6667);
    expect(cargoInasistencia(33333)).toBe(16666); // se redondea hacia abajo: nunca pasa del 50 %
  });
  it('la inasistencia nunca supera el tope de las reglas de seguridad (50 %)', () => {
    for (const m of [1000, 33333, 120000, 10_000_000]) expect(cargoInasistencia(m)).toBeLessThanOrEqual(m * 0.5);
  });
});
