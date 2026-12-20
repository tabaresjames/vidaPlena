import { describe, expect, it } from 'vitest';
import { calcularResumen, filtrarPorFecha, pct } from '../../src/lib/metricas';
import type { Cita, Penalizacion } from '../../src/types';

const c = (o: Partial<Cita>): Cita => ({
  id: Math.random().toString(),
  pacienteId: 'p',
  medicoId: 'm',
  pacienteNombre: 'P',
  medicoNombre: 'Dr. A',
  especialidadId: 'e1',
  fecha: '2026-12-01',
  hora: '09:00',
  estado: 'pendiente',
  monto: 100000,
  ...o,
});

describe('calcularResumen', () => {
  const citas = [
    c({ estado: 'realizada' }),
    c({ estado: 'realizada', medicoNombre: 'Dr. B', especialidadId: 'e2', monto: 50000 }),
    c({ estado: 'cancelada' }),
    c({ estado: 'no_asistio' }),
    c({ estado: 'pendiente' }),
  ];
  const r = calcularResumen(citas, [], (id) => ({ e1: 'Cardio', e2: 'Pedia' })[id] ?? id);

  it('cuenta por estado', () =>
    expect(r.porEstado).toMatchObject({ realizada: 2, cancelada: 1, no_asistio: 1, pendiente: 1, confirmada: 0 }));
  it('ingresos solo de realizadas', () => expect(r.ingresos).toBe(150000));
  it('ingreso no percibido: canceladas + inasistencias', () => expect(r.ingresoPerdido).toBe(200000));
  it('tasa de cancelación sobre el total', () => expect(r.tasaCancelacion).toBeCloseTo(0.2));
  it('tasa de inasistencia sobre citas ya ocurridas', () => expect(r.tasaInasistencia).toBeCloseTo(1 / 3));
  it('agrupa por especialidad con nombre y ordena', () =>
    expect(r.porEspecialidad[0]).toEqual({ clave: 'Cardio', citas: 4, ingresos: 100000 }));
  it('agrupa por médico', () =>
    expect(r.porMedico.find((m) => m.clave === 'Dr. B')).toEqual({ clave: 'Dr. B', citas: 1, realizadas: 1 }));
  it('sin citas no divide por cero', () => {
    const v = calcularResumen([], []);
    expect(v.tasaCancelacion).toBe(0);
    expect(v.tasaInasistencia).toBe(0);
    expect(v.total).toBe(0);
  });
  it('suma penalizaciones por estado', () => {
    const p = (estado: Penalizacion['estado'], monto: number): Penalizacion => ({
      id: 'x',
      pacienteId: 'p',
      citaId: 'c',
      monto,
      motivo: 'm',
      estado,
    });
    expect(calcularResumen([], [p('pendiente', 10), p('pagada', 20), p('pendiente', 5)]).penalizaciones).toEqual({
      pendiente: 15,
      pagada: 20,
      anulada: 0,
    });
  });
});

describe('filtrarPorFecha / pct', () => {
  const citas = [c({ fecha: '2026-11-30' }), c({ fecha: '2026-12-01' }), c({ fecha: '2026-12-15' })];
  it('rango inclusivo', () => expect(filtrarPorFecha(citas, '2026-12-01', '2026-12-15')).toHaveLength(2));
  it('solo desde', () => expect(filtrarPorFecha(citas, '2026-12-02')).toHaveLength(1));
  it('formatea porcentaje', () => expect(pct(0.1234)).toBe('12,3 %'));
});
