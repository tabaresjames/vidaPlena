import { describe, expect, it } from 'vitest';
import { avisoTarifa, errorTarifa, formatMiles, parseMonto, TARIFA_MAX, TARIFA_MIN } from '../../src/lib/dinero';

describe('parseMonto', () => {
  it('lee solo los dígitos, venga como venga', () => {
    expect(parseMonto('120000')).toBe(120000);
    expect(parseMonto('120.000')).toBe(120000);
    expect(parseMonto('120,000')).toBe(120000);
    expect(parseMonto('$ 1.200.000')).toBe(1200000);
    expect(parseMonto(' 80 000 ')).toBe(80000);
  });
  it('vacío o sin dígitos => null', () => {
    expect(parseMonto('')).toBeNull();
    expect(parseMonto('abc')).toBeNull();
    expect(parseMonto('$ .')).toBeNull();
  });
  it('quita ceros a la izquierda pero conserva el cero solo', () => {
    expect(parseMonto('00120')).toBe(120);
    expect(parseMonto('0')).toBe(0);
    expect(parseMonto('000')).toBe(0);
  });
  it('rechaza números que no caben de forma segura', () => {
    expect(parseMonto('9'.repeat(20))).toBeNull();
  });
});

describe('formatMiles', () => {
  it('pone puntos de miles (es-CO), también en 4 cifras', () => {
    expect(formatMiles(1000)).toBe('1.000');
    expect(formatMiles(120000)).toBe('120.000');
    expect(formatMiles(1234567)).toBe('1.234.567');
    expect(formatMiles(0)).toBe('0');
  });
  it('ida y vuelta: parse(format(n)) === n', () => {
    for (const n of [1000, 99999, 120000, 5_000_000, TARIFA_MAX]) expect(parseMonto(formatMiles(n))).toBe(n);
  });
});

describe('errorTarifa / avisoTarifa', () => {
  it('valida el rango permitido (el mismo que las reglas de Firestore)', () => {
    expect(errorTarifa(null)).toMatch(/Escribe/);
    expect(errorTarifa(TARIFA_MIN - 1)).toMatch(/mínima/);
    expect(errorTarifa(TARIFA_MAX + 1)).toMatch(/máxima/);
    expect(errorTarifa(TARIFA_MIN)).toBeNull();
    expect(errorTarifa(TARIFA_MAX)).toBeNull();
    expect(errorTarifa(120000)).toBeNull();
  });
  it('avisa (sin bloquear) cuando la tarifa es poco habitual: un cero de más o de menos', () => {
    expect(avisoTarifa(120000)).toBeNull();
    expect(avisoTarifa(12000)).toMatch(/muy baja/);
    expect(avisoTarifa(12_000_000)).toMatch(/muy alta/);
  });
});
