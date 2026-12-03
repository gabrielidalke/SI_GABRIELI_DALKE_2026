import type { InputHTMLAttributes } from 'react';

type Base = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'min' | 'max' | 'step'>;

interface Props extends Base {
  value: string | number | null | undefined;
  onChange?: (e: { target: { value: string } }) => void;
  min?: number | string;
  max?: number | string;
  step?: number | string;
}

const casasDe = (step?: number | string) => {
  const s = step == null ? '0.01' : String(step);
  const i = s.indexOf('.');
  return i < 0 ? 0 : s.length - i - 1;
};

function normalizarDecimal(texto: string, casas = 2): string | null {
  let t = texto.replace(/\s/g, '');
  if (t === '') return '';
  if (/[^\d.,]/.test(t)) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  if ((t.match(/,/g) ?? []).length > 0) return null;
  const partes = t.split('.');
  if (partes.length > 2) return null;
  if (partes.length === 2 && (casas === 0 || partes[1].length > casas)) return null;
  return t;
}

export default function CampoDecimal({ value, onChange, min, max, step, ...resto }: Props) {
  void min;
  const casas = casasDe(step);
  const texto = value == null ? '' : String(value);

  const mudar = (digitado: string) => {
    const novo = normalizarDecimal(digitado, casas);
    if (novo === null) return;
    if (max != null && novo !== '' && Number(novo) > Number(max)) return;
    onChange?.({ target: { value: novo } });
  };

  return (
    <input {...resto} type="text" inputMode="decimal" autoComplete="off"
      value={texto.replace('.', ',')} onChange={e => mudar(e.target.value)} />
  );
}
