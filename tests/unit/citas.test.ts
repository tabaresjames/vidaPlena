import { describe, expect, it } from 'vitest';
import { choqueDeHorario, esProxima, esVencida, grupoDeCita, quienCancelo } from '../../src/lib/citas';
import type { Cita } from '../../src/types';

const ahora = new Date(2026, 0, 5, 10, 0);
const c = (over: Partial<Cita>): Cita => ({
  id: 'x',
  pacienteId: 'p',
  medicoId: 'm',
  pacienteNombre: 'P',
  medicoNombre: 'M',
  especialidadId: 'e',
  fecha: '2026-01-06',
  hora: '09:00',
  estado: 'pendiente',
  monto: 1000,
  ...over,
});

describe('grupos de citas', () => {
  it('próximas: vigentes y futuras', () => {
    expect(grupoDeCita(c({}), ahora)).toBe('proximas');
    expect(grupoDeCita(c({ estado: 'confirmada' }), ahora)).toBe('proximas');
    expect(esProxima(c({}), ahora)).toBe(true);
  });
  it('pasadas: realizadas, no asistió y vigentes de días anteriores sin cerrar', () => {
    expect(grupoDeCita(c({ estado: 'realizada' }), ahora)).toBe('pasadas');
    expect(grupoDeCita(c({ estado: 'no_asistio' }), ahora)).toBe('pasadas');
    expect(grupoDeCita(c({ fecha: '2026-01-04', hora: '08:00', estado: 'confirmada' }), ahora)).toBe('pasadas');
  });
  it('una cita de hoy cuya hora ya pasó sigue en «próximas» (hay que atenderla) y se marca por cerrar', () => {
    const hoyTemprano = c({ fecha: '2026-01-05', hora: '08:00', estado: 'confirmada' });
    expect(grupoDeCita(hoyTemprano, ahora)).toBe('proximas');
    expect(esVencida(hoyTemprano, ahora)).toBe(true);
    expect(esProxima(hoyTemprano, ahora)).toBe(false); // ya no cuenta como cita futura del paciente
    expect(esVencida(c({ fecha: '2026-01-05', hora: '08:00', estado: 'realizada' }), ahora)).toBe(false);
  });
  it('canceladas aparte, aunque sean futuras', () => {
    expect(grupoDeCita(c({ estado: 'cancelada' }), ahora)).toBe('canceladas');
  });
});

describe('choque de horario del paciente', () => {
  const citas = [
    c({ id: '1', fecha: '2026-01-06', hora: '09:00', estado: 'confirmada' }),
    c({ id: '2', fecha: '2026-01-06', hora: '10:00', estado: 'cancelada' }),
  ];
  it('detecta una cita vigente a la misma hora', () => {
    expect(choqueDeHorario(citas, '2026-01-06', '09:00')?.id).toBe('1');
  });
  it('una cita cancelada no estorba; otra hora tampoco', () => {
    expect(choqueDeHorario(citas, '2026-01-06', '10:00')).toBeUndefined();
    expect(choqueDeHorario(citas, '2026-01-06', '09:30')).toBeUndefined();
  });
});

describe('quién canceló', () => {
  it('distingue paciente, médico y clínica', () => {
    expect(quienCancelo({ canceladaPor: 'paciente' })).toMatch(/paciente/);
    expect(quienCancelo({ canceladaPor: 'medico' })).toMatch(/médico/);
    expect(quienCancelo({ canceladaPor: 'personal' })).toMatch(/clínica/);
  });
});
