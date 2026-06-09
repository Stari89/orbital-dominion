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
  input.addEventListener('input', () => { onInput(Number(input.value)); });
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
  input.addEventListener('change', () => { onChange(input.checked); });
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
