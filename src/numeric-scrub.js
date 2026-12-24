import { shiftDimension } from './dimension.js';
import { decimalText } from './property-input.js';

const precision = value => {
  const text = String(value);
  return Math.min(8, Math.max(0, (text.split('.')[1] || '').length));
};
const fields = 'input[type="number"],input[data-scrub]';

/**
 * Tabela única de modificadores do Inspector, para o arraste e para a roda do mouse:
 * Shift é rápido (10 vezes o passo) e Alt é fino (um décimo do passo).
 *
 * Exemplo: modifierFactor({ shiftKey: true }) === 10; modifierFactor({ altKey: true }) === 0.1.
 * Exemplo: modifiedStep(0.01, { altKey: true }) === 0.001; modifiedStep(1, { altKey: true }, true) === 1.
 *
 * Aviso: campo de passo inteiro (como layer) nunca recebe fração. Com Alt, a roda mantém o
 * passo e o arraste pede dez vezes mais distância para cada passo.
 */
export function modifierFactor(event) {
  return event?.shiftKey ? 10 : event?.altKey ? 0.1 : 1;
}
export function modifiedStep(step, event, integer = false) {
  const factor = modifierFactor(event);
  return integer && factor < 1 ? step : Number((step * factor).toPrecision(12));
}
/**
 * Valor do arraste pela distância total desde o início, já multiplicada pelos modificadores
 * de cada movimento: a mesma distância dá o mesmo valor em qualquer velocidade.
 *
 * Exemplo: scrubValue({ start: 0, step: 1, travel: 120 }) === 30 (4 px por passo).
 * Exemplo: scrubValue({ start: 0.5, step: 0.01, travel: 0.4, fine: true }) === 0.501.
 */
export function scrubValue({
  start,
  step,
  travel,
  pixelsPerStep = 4,
  fine = false,
  integer = false,
  min,
  max,
}) {
  const grain = Number((fine && !integer ? step / 10 : step).toPrecision(12)),
    digits = Math.max(precision(start), precision(grain)),
    count = Math.trunc(Math.round((((travel / pixelsPerStep) * step) / grain) * 1e9) / 1e9);
  let next = start + count * grain;
  if (min !== undefined) next = Math.max(min, next);
  if (max !== undefined) next = Math.min(max, next);
  return Number(next.toFixed(digits));
}
const plainPixels = /^(-?(?:\d+(?:\.\d+)?|\.\d+))(px)?$/;

/**
 * Arraste horizontal ajusta valores numéricos do Inspector. Um clique ainda foca o campo; o
 * arraste só começa depois de alguns pixels. Ao soltar, o campo recebe um único `change`, então
 * o gesto inteiro vira uma edição e um Desfazer. Esc durante o arraste devolve o valor de antes
 * e não grava nada. Shift é rápido e Alt é fino, como na roda (modifierFactor).
 *
 * Campos de texto marcados com `data-scrub` também aceitam: número, `px` e medida com
 * porcentagem, que ganha pixels sem mudar o percentual (`50%` vira `50% + 4px`, D17).
 * `data-min` limita um número simples.
 *
 * Exemplo: montar sobre os dois Inspectors.
 *   new NumericScrub(document, { within: '#inspector,#animation-keyframe-inspector' });
 *
 * Exemplo: marcar um eixo de size.
 *   input.dataset.scrub = '';
 *   input.dataset.min = '0';
 *
 * Avisos:
 * - Valor dinâmico (`$`, `#`, `@`, expressão), `fill` e `default` não são arrastados.
 * - Campo já focado, de texto ou número, não é arrastado: o mouse seleciona o texto, como
 *   sempre. O cursor `ew-resize` (professional.css) mostra quando o campo serve de alça.
 */
export class NumericScrub {
  constructor(root, { pixelsPerStep = 4, within = null } = {}) {
    this.root = root;
    this.within = within;
    this.pixelsPerStep = pixelsPerStep;
    this.gesture = null;
    root.addEventListener('pointerdown', event => this.start(event));
    root.addEventListener('pointerover', event => {
      const input = this.field(event.target);
      if (input && !input.title)
        input.title = 'Arraste horizontalmente para ajustar · Shift: rápido · Alt: fino · Esc: cancelar';
    });
    document.addEventListener(
      'keydown',
      event => {
        if (event.key !== 'Escape' || !this.gesture) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        this.cancel();
      },
      true,
    );
    document.addEventListener('pointermove', event => this.move(event), true);
    document.addEventListener('pointerup', event => this.end(event), true);
    document.addEventListener('pointercancel', event => this.end(event), true);
  }
  field(target) {
    const input = target?.closest?.(fields);
    if (!input || !this.root.contains(input)) return null;
    return !this.within || input.closest(this.within) ? input : null;
  }
  start(event) {
    const input = this.field(event.target);
    if (!input || input.disabled || input.readOnly || event.button !== 0 || event.target.closest('button'))
      return;
    const number = input.type === 'number',
      text = number ? input.value : decimalText(input.value),
      pixels = number ? null : plainPixels.exec(text);
    if (document.activeElement === input) return;
    let value,
      step,
      suffix = '',
      relative = null;
    if (number || pixels) {
      value = Number(number ? input.value : pixels[1]);
      if (!Number.isFinite(value)) return;
      suffix = pixels?.[2] || '';
      step =
        number && input.step && input.step !== 'any'
          ? Number(input.step)
          : number
            ? 10 ** -Math.min(1, precision(input.value))
            : 1;
    } else {
      if (shiftDimension(text, 0) === null) return;
      relative = text;
      value = 0;
      step = 1;
    }
    const limit = name => {
      const raw = number ? input[name] : input.dataset[name];
      return raw === undefined || raw === '' ? undefined : Number(raw);
    };
    this.gesture = {
      input,
      original: input.value,
      id: event.pointerId,
      x: event.clientX,
      last: event.clientX,
      travel: 0,
      start: value,
      value,
      step,
      integer: number && Number.isInteger(step),
      suffix,
      relative,
      min: relative ? undefined : limit('min'),
      max: relative ? undefined : limit('max'),
      moved: false,
    };
  }
  move(event) {
    const g = this.gesture;
    if (!g || event.pointerId !== g.id) return;
    // A distância conta desde o início, inclusive a do limiar, para nenhum passo se perder.
    g.travel += (event.clientX - g.last) * modifierFactor(event);
    g.last = event.clientX;
    if (!g.moved && Math.abs(event.clientX - g.x) < 4) return;
    if (!g.moved) {
      g.moved = true;
      try {
        g.input.setPointerCapture(event.pointerId);
      } catch {}
      g.input.classList.add('numeric-scrubbing');
    }
    const next = scrubValue({
      start: g.start,
      step: g.step,
      travel: g.travel,
      pixelsPerStep: this.pixelsPerStep,
      fine: modifierFactor(event) < 1,
      integer: g.integer,
      min: g.min,
      max: g.max,
    });
    event.preventDefault();
    if (next === g.value) return;
    g.value = next;
    g.input.value = g.relative ? String(shiftDimension(g.relative, g.value)) : g.value + g.suffix;
    g.input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  // Esc: o campo e a prévia voltam ao valor de antes, e soltar o botão não grava.
  cancel() {
    const g = this.gesture;
    if (!g) return;
    this.gesture = null;
    g.input.classList.remove('numeric-scrubbing');
    try {
      g.input.releasePointerCapture(g.id);
    } catch {}
    if (g.input.value === g.original) return;
    g.input.value = g.original;
    g.input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  end(event) {
    const g = this.gesture;
    if (!g || event.pointerId !== g.id) return;
    this.gesture = null;
    g.input.classList.remove('numeric-scrubbing');
    if (g.moved) {
      g.input.dispatchEvent(new Event('change', { bubbles: true }));
      event.preventDefault();
    }
  }
}
