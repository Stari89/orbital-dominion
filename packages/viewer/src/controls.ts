import type { Rgb } from '@orbital-dominion/render';

export function rangeRow(
  label: string,
  value: number,
  min: number,
  max: number,
  step: number,
  onInput: (v: number) => void,
): HTMLElement {
  const row = document.createElement('div');
  row.className = 'row';
  const l = document.createElement('label');
  l.textContent = label;
  const input = document.createElement('input');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.addEventListener('input', () => {
    onInput(Number(input.value));
  });
  row.append(l, input);
  return row;
}

export function checkboxRow(label: string, value: boolean, onChange: (v: boolean) => void): HTMLElement {
  const row = document.createElement('div');
  row.className = 'row';
  const l = document.createElement('label');
  l.textContent = label;
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = value;
  input.addEventListener('change', () => {
    onChange(input.checked);
  });
  row.append(l, input);
  return row;
}

export function group(title: string): HTMLDetailsElement {
  const d = document.createElement('details');
  d.className = 'group';
  d.open = true;
  const s = document.createElement('summary');
  s.textContent = title;
  d.append(s);
  return d;
}

const toHex = (c: Rgb): string =>
  '#' +
  c
    .map((n) =>
      Math.max(0, Math.min(255, Math.round(n)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
const channel = (hex: string, from: number, to: number): number => {
  const v = parseInt(hex.slice(from, to), 16);
  return Number.isNaN(v) ? 0 : v;
};
const fromHex = (hex: string): Rgb => [channel(hex, 1, 3), channel(hex, 3, 5), channel(hex, 5, 7)];

export function rampRow(label: string, ramp: Rgb[], onChange: (next: Rgb[]) => void): HTMLElement {
  const row = document.createElement('div');
  row.className = 'row';
  const l = document.createElement('label');
  l.textContent = label;
  row.append(l);
  ramp.forEach((stop, i) => {
    const input = document.createElement('input');
    input.type = 'color';
    input.value = toHex(stop);
    input.addEventListener('input', () => {
      const next = ramp.slice();
      next[i] = fromHex(input.value);
      onChange(next);
    });
    row.append(input);
  });
  return row;
}
