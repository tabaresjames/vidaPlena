import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { vigilarInactividad } from '../../src/lib/inactividad';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('vigilarInactividad', () => {
  it('expira tras el tiempo sin actividad', () => {
    const f = vi.fn();
    vigilarInactividad(60_000, f, 10_000);
    vi.advanceTimersByTime(50_000);
    expect(f).not.toHaveBeenCalled();
    vi.advanceTimersByTime(20_000);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('la actividad reinicia la cuenta', () => {
    const f = vi.fn();
    const v = vigilarInactividad(60_000, f, 10_000);
    vi.advanceTimersByTime(50_000);
    v.actividad();
    vi.advanceTimersByTime(50_000);
    expect(f).not.toHaveBeenCalled();
    vi.advanceTimersByTime(20_000);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('expira una sola vez y se puede detener', () => {
    const f = vi.fn();
    vigilarInactividad(10_000, f, 1_000);
    vi.advanceTimersByTime(60_000);
    expect(f).toHaveBeenCalledTimes(1);
    const g = vi.fn();
    vigilarInactividad(10_000, g, 1_000).detener();
    vi.advanceTimersByTime(60_000);
    expect(g).not.toHaveBeenCalled();
  });
  it('detecta la inactividad aunque el equipo haya estado suspendido (salto de reloj)', () => {
    const f = vi.fn();
    vigilarInactividad(60_000, f, 10_000);
    vi.setSystemTime(Date.now() + 3_600_000); // el equipo "durmió" una hora
    vi.advanceTimersByTime(10_000);
    expect(f).toHaveBeenCalledTimes(1);
  });
});
