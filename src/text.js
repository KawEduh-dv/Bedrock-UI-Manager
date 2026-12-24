let context;
export function useTextContext(value) {
  context = value;
  clearTextCache();
}
const cache = new Map(),
  lineCache = new Map(),
  formattedCache = new Map();
export function clearTextCache() {
  cache.clear();
  lineCache.clear();
  formattedCache.clear();
  verticalMetrics.clear();
}
// As fontes do jogo são opcionais (DECISOES.md, D25). Sem elas, o texto cai em Noto Sans, que vem com o
// aplicativo, e nunca na fonte serifada padrão do navegador.
export const PREVIEW_FONT_FALLBACK = "MinecraftNoto, 'Segoe UI', sans-serif";
export const PREVIEW_FONT_DEFAULT = 'MinecraftSeven, StudioPixel, ' + PREVIEW_FONT_FALLBACK;
// Espaço entre linhas quando line_padding falta. Samples e wiki não dizem o valor do jogo; a
// bateria L0, L1, L2 e Lone mede. Um valor numérico declarado, inclusive 0, sempre vale.
export const DEFAULT_LINE_PADDING = 2;
function linePadding(value) {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) ? number : DEFAULT_LINE_PADDING;
}
export function textStyle(v) {
  const size =
    ({ small: 8, normal: 10, large: 16, extra_large: 22 }[v.font_size] || 10) *
    (Number(v.font_scale_factor) || 1);
  const family = /ten/i.test(v.font_type || '')
    ? 'MinecraftTen, StudioDisplay, ' + PREVIEW_FONT_FALLBACK
    : /five/i.test(v.font_type || '')
      ? 'MinecraftFive, StudioPixel, ' + PREVIEW_FONT_FALLBACK
      : /smooth|noto/i.test(v.font_type || '')
        ? PREVIEW_FONT_FALLBACK
        : PREVIEW_FONT_DEFAULT;
  return {
    size,
    font: `${v.bold ? 'bold ' : ''}${size}px ${family}`,
    lineHeight: size + linePadding(v.line_padding),
  };
}
export function measure(text, font) {
  if (!context && typeof document !== 'undefined')
    context = document.createElement('canvas').getContext('2d');
  const key = font + '\n' + text;
  if (cache.has(key)) return cache.get(key);
  let width;
  if (context) {
    context.font = font;
    width = context.measureText(text).width;
  } else width = String(text).length * (Number.parseFloat(font) || 10) * 0.6;
  if (cache.size > 16000) cache.clear();
  cache.set(key, width);
  return width;
}
export const sectionColors = Object.freeze({
  '0': '#000000',
  '1': '#0000aa',
  '2': '#00aa00',
  '3': '#00aaaa',
  '4': '#aa0000',
  '5': '#aa00aa',
  '6': '#ffaa00',
  '7': '#aaaaaa',
  '8': '#555555',
  '9': '#5555ff',
  a: '#55ff55',
  b: '#55ffff',
  c: '#ff5555',
  d: '#ff55ff',
  e: '#ffff55',
  f: '#ffffff',
  g: '#ddd605',
  h: '#e3d4d1',
  i: '#cecaca',
  j: '#443a3b',
  m: '#971607',
  n: '#b4684d',
  p: '#deb12d',
  q: '#47a036',
  s: '#2cbaa8',
  t: '#21497b',
  u: '#9a5cc6',
});
export function sectionTextRuns(text) {
  const runs = [];
  let style = { color: null, bold: false, italic: false, obfuscated: false },
    buffer = '';
  const flush = () => {
    if (buffer) {
      runs.push({ text: buffer, ...style });
      buffer = '';
    }
  };
  text = String(text ?? '');
  for (let i = 0; i < text.length; i++) {
    const code = text[i] === '§' ? text[i + 1]?.toLowerCase() : null;
    if (code && (Object.hasOwn(sectionColors, code) || 'klorvwxyz'.includes(code))) {
      flush();
      i++;
      if (code === 'r') style = { color: null, bold: false, italic: false, obfuscated: false };
      else if (Object.hasOwn(sectionColors, code)) style = { ...style, color: sectionColors[code] };
      else if (code === 'l') style = { ...style, bold: true };
      else if (code === 'o') style = { ...style, italic: true };
      else if (code === 'k') style = { ...style, obfuscated: true };
      continue;
    }
    buffer += text[i];
  }
  flush();
  return runs;
}
export function formattedTextLines(v, width) {
  const base = textStyle(v),
    hyphen = v.hide_hyphen === true ? '' : '-',
    key = JSON.stringify([base.font, width, v.text, hyphen]);
  if (formattedCache.has(key)) return formattedCache.get(key);
  const lines = [[]];
  let length = 0;
  const trim = () => {
      const line = lines.at(-1);
      while (line.length && /^\s+$/.test(line.at(-1).text)) {
        length -= line.pop().width;
      }
    },
    newline = () => {
      lines.push([]);
      length = 0;
    };
  for (const run of sectionTextRuns(v.text)) {
    const font = (run.italic ? 'italic ' : '') + (run.bold && !v.bold ? 'bold ' : '') + base.font;
    for (const text of run.text.match(/\n|[^\S\n]+|[^\s]+/g) || []) {
      if (text === '\n') {
        newline();
        continue;
      }
      const w = measure(text, font),
        space = /^\s+$/.test(text),
        wraps = width > 0;
      if (wraps && !space && length && length + w > width) {
        trim();
        newline();
      }
      if (space && !length && lines.length > 1) continue;
      if (wraps && !space && w > width) {
        // A word wider than the whole line breaks across lines, with a hyphen unless hide_hyphen.
        // Text without spaces (Chinese, Japanese, a long URL) is one word: scan forward from the
        // start of each line so the cost follows the line, not the whole remaining word.
        const chars = Array.from(text);
        let start = 0;
        for (;;) {
          let fit = 0;
          while (
            start + fit < chars.length &&
            measure(chars.slice(start, start + fit + 1).join(''), font) <= width
          )
            fit++;
          if (chars.length - start <= 1 || start + fit >= chars.length) break;
          let count = Math.max(1, Math.min(fit, chars.length - start - 1));
          while (count > 1 && measure(chars.slice(start, start + count).join('') + hyphen, font) > width)
            count--;
          const piece = chars.slice(start, start + count).join('') + hyphen;
          lines.at(-1).push({ ...run, text: piece, font, width: measure(piece, font), hyphenated: !!hyphen });
          newline();
          start += count;
        }
        const piece = chars.slice(start).join(''),
          pieceWidth = measure(piece, font);
        lines.at(-1).push({ ...run, text: piece, font, width: pieceWidth });
        length += pieceWidth;
        continue;
      }
      lines.at(-1).push({ ...run, text, font, width: w });
      length += w;
    }
  }
  if (formattedCache.size >= 2000) formattedCache.delete(formattedCache.keys().next().value);
  formattedCache.set(key, lines);
  return lines;
}
export function textLines(v, width) {
  return formattedTextLines(v, width).map(line => line.map(run => run.text).join(''));
}
export const TEXT_ELLIPSIS = '...';
/**
 * The lines a label shows in a box: what does not fit the height is cut, and the last line
 * shown ends in an ellipsis inside the width.
 *
 * Example: three lines of 12 px in a box of 30 x 12.
 *   visibleTextLines({ text: 'aaaa bbbb cccc' }, 30, 12); // one line, 'aa...'
 *
 * Warning: samples and the wiki (hide_hyphen, notify_on_ellipses) point to this, but the exact
 * cut in the game is still to be confirmed in Minecraft. At least one line is always shown.
 */
export function visibleTextLines(v, width, height) {
  const lines = formattedTextLines(v, width),
    style = textStyle(v),
    // The last line needs no padding below it; a negative padding gives no such slack, since the
    // natural height of k lines is k * lineHeight.
    padding = Math.max(0, style.lineHeight - style.size),
    max = Math.max(1, Math.floor((height + padding) / style.lineHeight + 1e-6));
  if (lines.length <= max) return lines;
  const kept = lines.slice(0, max),
    last = kept[max - 1].slice(),
    font = last.at(-1)?.font ?? style.font,
    ellipsis = measure(TEXT_ELLIPSIS, font);
  const shorten = () => {
    const run = last.pop(),
      chars = Array.from(run.text).slice(0, -1);
    if (chars.length) {
      const text = chars.join('');
      last.push({ ...run, text, width: measure(text, run.font), hyphenated: false });
    }
  };
  if (last.at(-1)?.hyphenated) shorten();
  const used = () => last.reduce((sum, run) => sum + run.width, 0);
  while (last.length && (/^\s*$/.test(last.at(-1).text) || used() + ellipsis > width)) shorten();
  last.push({ ...(last.at(-1) ?? kept[max - 1][0] ?? {}), text: TEXT_ELLIPSIS, font, width: ellipsis });
  kept[max - 1] = last;
  return kept;
}
const horizontalAnchor = {
  top_left: 'left',
  left_middle: 'left',
  bottom_left: 'left',
  top_middle: 'center',
  center: 'center',
  bottom_middle: 'center',
  top_right: 'right',
  right_middle: 'right',
  bottom_right: 'right',
};
/**
 * Horizontal text alignment of a label. Without text_alignment, the declared anchor decides
 * (anchor_to first, then anchor_from); with no anchor, the text stays on the left.
 *
 * Example:
 *   labelAlignment({ anchor_from: 'top_right', anchor_to: 'top_right' }); // 'right'
 *   labelAlignment({}); // 'left', like chat lines with no anchor
 *
 * Warning: the wiki says the anchor adjusts the alignment; the fine rule (which anchor wins
 * when they differ, an explicit center) is still to be confirmed in Minecraft.
 */
export function labelAlignment(v) {
  if (['left', 'center', 'right'].includes(v.text_alignment)) return v.text_alignment;
  return horizontalAnchor[v.anchor_to] ?? horizontalAnchor[v.anchor_from] ?? 'left';
}
export function drawFormattedLine(
  ctx,
  line,
  x,
  y,
  { align = 'left', color = '#ffffff', shadow = false } = {},
) {
  const width = line.reduce((sum, run) => sum + run.width, 0);
  let cursor = x - (align === 'right' ? width : align === 'center' ? width / 2 : 0);
  const previous = ctx.textAlign;
  ctx.textAlign = 'left';
  for (const run of line) {
    ctx.font = run.font;
    if (shadow) {
      ctx.fillStyle = '#000a';
      ctx.fillText(run.text, cursor + 1, y + 1);
    }
    ctx.fillStyle = run.color || color;
    ctx.fillText(run.text, cursor, y);
    cursor += run.width;
  }
  ctx.textAlign = previous;
}

const verticalMetrics = new Map();
export function centeredTextBaseline(ctx, font) {
  if (verticalMetrics.has(font)) return verticalMetrics.get(font);
  ctx.font = font;
  const metric = ctx.measureText('Mg'),
    offset = (metric.actualBoundingBoxAscent - metric.actualBoundingBoxDescent) / 2;
  const value = Number.isFinite(offset) ? offset : 0;
  if (verticalMetrics.size > 128) verticalMetrics.clear();
  verticalMetrics.set(font, value);
  return value;
}
