// Presentation only: never round the document/model to shorten a field.
export function compactNumber(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return String(value ?? '');
  const rounded = Number(value.toFixed(6));
  return rounded === 0 && value !== 0 ? String(value) : String(rounded);
}
export function presentNumericInput(input, value) {
  let exact = String(value ?? ''),
    dirty = false;
  const show = () => {
    input.value = compactNumber(Number(exact));
    input.title = exact;
  };
  show();
  input.addEventListener('focus', () => {
    input.value = exact;
    input.select();
    dirty = false;
  });
  input.addEventListener('input', () => {
    exact = input.value;
    dirty = true;
    input.title = exact;
  });
  // Do not format an edited value before the owner's change handler reads it.
  input.addEventListener('change', event => {
    // Browsers may emit change for the full-precision value restored on focus.
    if (!dirty) {
      event.stopImmediatePropagation();
      show();
      return;
    }
  });
  input.addEventListener('blur', () => {
    if (!dirty) show();
  });
}
