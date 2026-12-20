import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MoneyInput } from '../../src/components/MoneyInput';

function Prueba({ inicial = null }: { inicial?: number | null }) {
  const [v, setV] = useState<number | null>(inicial);
  return (
    <>
      <MoneyInput aria-label="Tarifa" value={v} onChange={setV} />
      <output data-testid="valor">{v === null ? 'null' : v}</output>
    </>
  );
}
const campo = () => screen.getByLabelText('Tarifa') as HTMLInputElement;
const escribir = (t: string) => fireEvent.change(campo(), { target: { value: t } });
const valor = () => screen.getByTestId('valor').textContent;

describe('MoneyInput', () => {
  it('pone los puntos de miles mientras se escribe', () => {
    render(<Prueba />);
    for (const t of ['1', '12', '120', '1200', '12000', '120000', '1200000']) escribir(t);
    expect(campo().value).toBe('1.200.000');
    expect(valor()).toBe('1200000');
  });
  it('acepta valores pegados con símbolo y separadores de cualquier tipo', () => {
    render(<Prueba />);
    escribir('$ 120,000');
    expect(campo().value).toBe('120.000');
    expect(valor()).toBe('120000');
  });
  it('ignora letras y símbolos', () => {
    render(<Prueba inicial={120000} />);
    escribir('120.000abc');
    expect(campo().value).toBe('120.000');
    expect(valor()).toBe('120000');
  });
  it('permite borrar todo y entrega null', () => {
    render(<Prueba inicial={120000} />);
    expect(campo().value).toBe('120.000');
    escribir('');
    expect(campo().value).toBe('');
    expect(valor()).toBe('null');
  });
  it('corrige una tarifa mal escrita sobre el valor existente', () => {
    render(<Prueba inicial={1200000} />);
    escribir('120.000'); // quitó un cero
    expect(valor()).toBe('120000');
  });
  it('no deja escribir números absurdos (más de 10 dígitos)', () => {
    render(<Prueba inicial={1234567890} />);
    escribir('12345678901');
    expect(valor()).toBe('1234567890');
  });
  it('muestra el símbolo $ sin incluirlo en el valor', () => {
    render(<Prueba inicial={5000} />);
    expect(campo().value).toBe('5.000');
    expect(document.body.textContent).toContain('$');
  });
});
