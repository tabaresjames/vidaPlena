import { describe, expect, it } from 'vitest';
import {
  diaSemana,
  errorTelefono,
  fechaCorta,
  fechaLarga,
  hora12,
  hoyISO,
  nombreDia,
  sumarDias,
  yaPaso,
} from '../../src/lib/fechas';

describe('formato de fechas y horas', () => {
  it('fecha larga y corta en español, sin corrimiento por zona horaria', () => {
    expect(fechaLarga('2026-01-05')).toMatch(/lun.*5.*ene.*2026/);
    expect(fechaCorta('2026-12-31')).toMatch(/jue.*31.*dic/);
    expect(nombreDia('2026-01-05')).toBe('lunes');
  });
  it('día de la semana (0 = domingo)', () => {
    expect(diaSemana('2026-01-04')).toBe(0);
    expect(diaSemana('2026-01-05')).toBe(1);
  });
  it('hora en 12 h con a. m. / p. m.', () => {
    expect(hora12('00:00')).toBe('12:00 a. m.');
    expect(hora12('09:05')).toBe('9:05 a. m.');
    expect(hora12('12:00')).toBe('12:00 p. m.');
    expect(hora12('14:30')).toBe('2:30 p. m.');
    expect(hora12('23:59')).toBe('11:59 p. m.');
  });
  it('hoy en hora local y sumar días cruzando fin de mes y de año', () => {
    expect(hoyISO(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('yaPaso compara fecha y hora locales', () => {
    const ahora = new Date(2026, 0, 5, 10, 0);
    expect(yaPaso('2026-01-05', '09:30', ahora)).toBe(true);
    expect(yaPaso('2026-01-05', '10:30', ahora)).toBe(false);
    expect(yaPaso('2026-01-04', '23:59', ahora)).toBe(true);
  });
});

describe('errorTelefono', () => {
  it('es opcional', () => expect(errorTelefono('  ')).toBeNull());
  it('acepta formatos habituales', () => {
    for (const t of ['3001234567', '300 123 4567', '+57 300 123 4567', '(601) 234-5678'])
      expect(errorTelefono(t)).toBeNull();
  });
  it('rechaza letras y longitudes imposibles', () => {
    expect(errorTelefono('abc123456')).toMatch(/solo puede/);
    expect(errorTelefono('12345')).toMatch(/entre 7 y 15/);
    expect(errorTelefono('1'.repeat(16))).toMatch(/entre 7 y 15/);
  });
});
