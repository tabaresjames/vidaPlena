import { describe, expect, it } from 'vitest';
import { fechasRepetidas, generarSlots, seSolapan, slotId, slotsLibres } from '../../src/lib/slots';

describe('generarSlots', () => {
  it('genera cada 30 min', () => expect(generarSlots('08:00', '10:00')).toEqual(['08:00', '08:30', '09:00', '09:30']));
  it('no genera un slot que no cabe', () => expect(generarSlots('08:00', '08:45')).toEqual(['08:00']));
  it('ventana inválida => vacío', () => expect(generarSlots('10:00', '09:00')).toEqual([]));
});

describe('slotsLibres', () => {
  const v = [{ horaInicio: '08:00', horaFin: '10:00' }];
  const ahora = new Date('2026-12-21T08:40:00');
  it('quita ocupados', () =>
    expect(slotsLibres(v, new Set(['08:30']), { fecha: '2027-01-05', ahora })).toEqual(['08:00', '09:00', '09:30']));
  it('hoy oculta los horarios pasados', () =>
    expect(slotsLibres(v, new Set(), { fecha: '2026-12-21', ahora })).toEqual(['09:00', '09:30']));
  it('fecha pasada => nada', () => expect(slotsLibres(v, new Set(), { fecha: '2026-12-01', ahora })).toEqual([]));
  it('une ventanas sin duplicar', () =>
    expect(
      slotsLibres([...v, { horaInicio: '09:00', horaFin: '10:30' }], new Set(), { fecha: '2027-01-05', ahora }),
    ).toEqual(['08:00', '08:30', '09:00', '09:30', '10:00']));
});

describe('utilidades', () => {
  it('slotId es determinista', () => expect(slotId('m1', '2026-12-21', '09:00')).toBe('m1_2026-12-21_09:00'));
  it('detecta solapes', () => {
    expect(seSolapan({ horaInicio: '08:00', horaFin: '10:00' }, { horaInicio: '09:00', horaFin: '11:00' })).toBe(true);
    expect(seSolapan({ horaInicio: '08:00', horaFin: '10:00' }, { horaInicio: '10:00', horaFin: '11:00' })).toBe(false);
  });
});

import { slotsDeVentanas } from '../../src/lib/slots';
describe('slotsDeVentanas', () => {
  it('une mañana y tarde sin duplicados y ordenado', () =>
    expect(
      slotsDeVentanas([
        { horaInicio: '14:00', horaFin: '15:00' },
        { horaInicio: '08:00', horaFin: '09:00' },
        { horaInicio: '08:30', horaFin: '09:30' },
      ]),
    ).toEqual(['08:00', '08:30', '09:00', '14:00', '14:30']));
});

import { fechasSemanales } from '../../src/lib/slots';
describe('fechasSemanales', () => {
  it('una semana = solo la fecha inicial', () => expect(fechasSemanales('2026-12-21', 1)).toEqual(['2026-12-21']));
  it('cada 7 días y cruza el cambio de año', () =>
    expect(fechasSemanales('2026-12-21', 3)).toEqual(['2026-12-21', '2026-12-28', '2027-01-04']));
  it('mínimo una fecha', () => expect(fechasSemanales('2026-12-21', 0)).toHaveLength(1));
});

describe('fechasRepetidas', () => {
  it('un solo día de la semana equivale a repetir cada 7 días', () => {
    expect(fechasRepetidas('2026-01-05', 3, [1])).toEqual(['2026-01-05', '2026-01-12', '2026-01-19']);
  });
  it('varios días: lunes, miércoles y viernes durante 2 semanas', () => {
    expect(fechasRepetidas('2026-01-05', 2, [1, 3, 5])).toEqual([
      '2026-01-05',
      '2026-01-07',
      '2026-01-09',
      '2026-01-12',
      '2026-01-14',
      '2026-01-16',
    ]);
  });
  it('si la fecha inicial no es de los días elegidos, empieza en el siguiente', () => {
    expect(fechasRepetidas('2026-01-06', 1, [1, 3])).toEqual(['2026-01-07', '2026-01-12']);
  });
  it('cruza fin de año y no repite si no hay días', () => {
    expect(fechasRepetidas('2026-12-28', 1, [1])).toEqual(['2026-12-28']);
    expect(fechasRepetidas('2026-12-28', 2, [1])).toEqual(['2026-12-28', '2027-01-04']);
    expect(fechasRepetidas('2026-01-05', 2, [])).toEqual([]);
  });
});
