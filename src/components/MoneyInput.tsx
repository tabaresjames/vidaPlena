import { useLayoutEffect, useRef, type InputHTMLAttributes } from 'react';
import { formatMiles, parseMonto } from '../lib/dinero';

const MAX_DIGITOS = 10;
const soloDigitos = (s: string) => s.replace(/\D/g, '');

/**
 * Campo de dinero (COP): muestra los puntos de miles mientras se escribe ("1200000" -> "1.200.000"),
 * acepta valores pegados ("$ 120,000"), solo admite números y conserva la posición del cursor.
 * El valor que entrega al formulario es un número entero (o `null` si está vacío).
 */
export function MoneyInput({
  value,
  onChange,
  ...rest
}: { value: number | null; onChange: (n: number | null) => void } & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'type' | 'inputMode'
>) {
  const ref = useRef<HTMLInputElement>(null);
  const digitosAntesDelCursor = useRef<number | null>(null);

  // Tras reformatear, el cursor vuelve a quedar después del mismo dígito (si no, saltaría al final).
  useLayoutEffect(() => {
    const el = ref.current;
    const objetivo = digitosAntesDelCursor.current;
    if (!el || objetivo === null) return;
    let pos = 0;
    let vistos = 0;
    while (pos < el.value.length && vistos < objetivo) {
      if (/\d/.test(el.value[pos])) vistos++;
      pos++;
    }
    el.setSelectionRange(pos, pos);
    digitosAntesDelCursor.current = null;
  });

  return (
    <span className="money">
      <span aria-hidden="true">$</span>
      <input
        {...rest}
        ref={ref}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value === null ? '' : formatMiles(value)}
        onChange={(e) => {
          const crudo = e.target.value;
          if (soloDigitos(crudo).length > MAX_DIGITOS) return; // evita números absurdos
          digitosAntesDelCursor.current = soloDigitos(crudo.slice(0, e.target.selectionStart ?? crudo.length)).length;
          onChange(parseMonto(crudo));
        }}
      />
    </span>
  );
}
