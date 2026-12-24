import { commandIcon } from './workspace-chrome.js';
const clamp = n => Math.max(0, Math.min(1, n));
export function hsvRGB(h, s, v) {
  h = ((h % 360) + 360) % 360;
  s = clamp(s);
  v = clamp(v);
  const c = v * s,
    x = c * (1 - Math.abs(((h / 60) % 2) - 1)),
    m = v - c,
    r =
      h < 60
        ? [c, x, 0]
        : h < 120
          ? [x, c, 0]
          : h < 180
            ? [0, c, x]
            : h < 240
              ? [0, x, c]
              : h < 300
                ? [x, 0, c]
                : [c, 0, x];
  return r.map(n => Math.round((n + m) * 255));
}
export function rgbHSV(r, g, b) {
  r = clamp(r / 255);
  g = clamp(g / 255);
  b = clamp(b / 255);
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min;
  return {
    h: d
      ? (max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60
      : 0,
    s: max ? d / max : 0,
    v: max,
  };
}
export function gradientColor(shape, x, y, h = 0, v = 1) {
  x = clamp(x);
  y = clamp(y);
  if (shape === 'square') return [h, x, 1 - y];
  if (shape === 'triangle') {
    const hue = 1 - y,
      white = x - hue / 2,
      black = 1 - hue - white;
    if (white < 0 || black < 0) return null;
    const value = hue + white;
    return [h, value ? hue / value : 0, value];
  }
  const dx = (x - 0.5) * 2,
    dy = (y - 0.5) * 2,
    r = Math.hypot(dx, dy);
  if (r > 1) return null;
  return [
    ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360,
    r,
    shape === 'sphere' ? v * (0.3 + 0.7 * Math.sqrt(1 - r * r)) : v,
  ];
}
export function colorGradientPicker(host) {
  const panel = document.createElement('section');
  panel.className = 'texture-color-picker';
  panel.ariaLabel = 'Seletor de cor';
  let shape = 'square',
    hsv = rgbHSV(...host.get()),
    alpha = host.get()[3],
    marker = null,
    baseValue = hsv.v;
  const shapes = document.createElement('nav');
  shapes.ariaLabel = 'Formato do gradiente';
  const names = { square: 'Quadrado', circle: 'Círculo', triangle: 'Triângulo', sphere: 'Esfera' },
    icons = { square: 'panel', circle: 'colorCircle', triangle: 'colorTriangle', sphere: 'colorSphere' };
  for (const [id, name] of Object.entries(names)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = b.ariaLabel = name;
    b.dataset.colorShape = id;
    b.append(commandIcon(icons[id]));
    b.onclick = () => {
      shape = id;
      marker = null;
      draw();
    };
    shapes.append(b);
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 180;
  canvas.tabIndex = 0;
  canvas.ariaLabel = 'Gradiente de cor';
  canvas.setAttribute('role', 'slider');
  canvas.setAttribute('aria-valuemin', '0');
  canvas.setAttribute('aria-valuemax', '100');
  canvas.title = 'Arraste para escolher a cor · setas ajustam saturação e brilho';
  const hue = document.createElement('input');
  hue.type = 'range';
  hue.min = 0;
  hue.max = 359;
  hue.ariaLabel = 'Matiz';
  hue.className = 'texture-hue-range';
  const value = document.createElement('input');
  value.type = 'range';
  value.min = 0;
  value.max = 100;
  value.ariaLabel = 'Brilho';
  const opacity = document.createElement('input');
  opacity.type = 'range';
  opacity.min = 0;
  opacity.max = 255;
  opacity.ariaLabel = 'Transparência da cor';
  const hex = document.createElement('input');
  hex.type = 'text';
  hex.ariaLabel = 'Cor hexadecimal RGBA';
  hex.maxLength = 9;
  hex.spellcheck = false;
  const sample = document.createElement('output');
  sample.className = 'texture-color-sample';
  sample.ariaLabel = 'Cor atual';
  const fields = document.createElement('div');
  fields.className = 'texture-color-components';
  const mode = document.createElement('select');
  mode.ariaLabel = 'Modelo de cor';
  mode.add(new Option('RGB', 'rgb'));
  mode.add(new Option('HSV', 'hsv'));
  mode.onchange = () => draw();
  const inputs = [0, 1, 2].map(() => {
    const i = document.createElement('input');
    i.type = 'number';
    i.min = 0;
    i.step = 1;
    fields.append(i);
    return i;
  });
  const rgba = () => hsvRGB(hsv.h, hsv.s, hsv.v).concat(alpha),
    emit = () => {
      host.pick(rgba());
      draw();
    };
  function draw() {
    const data = canvas.getContext('2d').createImageData(180, 180);
    for (let y = 0; y < 180; y++)
      for (let x = 0; x < 180; x++) {
        const c = gradientColor(shape, x / 179, y / 179, hsv.h, baseValue),
          p = (y * 180 + x) * 4;
        if (c) {
          const rgb = hsvRGB(...c);
          data.data[p] = rgb[0];
          data.data[p + 1] = rgb[1];
          data.data[p + 2] = rgb[2];
          data.data[p + 3] = 255;
        }
      }
    const ctx = canvas.getContext('2d');
    ctx.putImageData(data, 0, 0);
    if (marker) {
      ctx.beginPath();
      ctx.arc(marker.x * 179, marker.y * 179, 4, 0, Math.PI * 2);
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    for (const b of shapes.children) b.setAttribute('aria-pressed', String(b.dataset.colorShape === shape));
    hue.value = hsv.h;
    value.value = baseValue * 100;
    opacity.value = alpha;
    value.hidden = shape === 'square' || shape === 'triangle';
    const c = rgba();
    hex.value = '#' + c.map(n => n.toString(16).padStart(2, '0')).join('');
    sample.style.background = `rgba(${c[0]},${c[1]},${c[2]},${alpha / 255})`;
    sample.textContent = hex.value;
    const labels = mode.value === 'rgb' ? ['R', 'G', 'B'] : ['H', 'S', 'V'],
      values =
        mode.value === 'rgb' ? c : [Math.round(hsv.h), Math.round(hsv.s * 100), Math.round(hsv.v * 100)];
    inputs.forEach((i, n) => {
      i.ariaLabel = labels[n];
      i.title = labels[n];
      i.max = mode.value === 'rgb' ? 255 : n === 0 ? 359 : 100;
      if (document.activeElement !== i) i.value = values[n];
    });
    canvas.setAttribute('aria-valuenow', String(Math.round(hsv.s * 100)));
    canvas.setAttribute('aria-valuetext', hex.value);
  }
  const select = e => {
    const r = canvas.getBoundingClientRect(),
      x = clamp((e.clientX - r.left) / r.width),
      y = clamp((e.clientY - r.top) / r.height),
      c = gradientColor(shape, x, y, hsv.h, baseValue);
    if (!c) return;
    hsv = { h: c[0], s: c[1], v: c[2] };
    marker = { x, y };
    emit();
  };
  let dragging = false;
  canvas.onpointerdown = e => {
    if (e.button !== 0) return;
    e.preventDefault();
    canvas.focus();
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
    select(e);
  };
  canvas.onpointermove = e => {
    if (dragging) select(e);
  };
  canvas.onpointerup = canvas.onpointercancel = () => (dragging = false);
  canvas.onkeydown = e => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    hsv.s = clamp(hsv.s + (e.key === 'ArrowLeft' ? -0.01 : e.key === 'ArrowRight' ? 0.01 : 0));
    hsv.v = clamp(hsv.v + (e.key === 'ArrowDown' ? -0.01 : e.key === 'ArrowUp' ? 0.01 : 0));
    marker = null;
    emit();
  };
  hue.oninput = () => {
    hsv.h = Number(hue.value);
    marker = null;
    emit();
  };
  value.oninput = () => {
    hsv.v = baseValue = Number(value.value) / 100;
    marker = null;
    emit();
  };
  opacity.oninput = () => {
    alpha = Number(opacity.value);
    emit();
  };
  hex.onchange = () => {
    if (!/^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(hex.value)) {
      hex.setCustomValidity('Use #RRGGBB ou #RRGGBBAA');
      hex.reportValidity();
      return;
    }
    hex.setCustomValidity('');
    const c = [1, 3, 5].map(i => parseInt(hex.value.slice(i, i + 2), 16));
    alpha = hex.value.length === 9 ? parseInt(hex.value.slice(7, 9), 16) : 255;
    hsv = rgbHSV(...c);
    baseValue = hsv.v;
    marker = null;
    emit();
  };
  hex.oninput = () => hex.setCustomValidity('');
  inputs.forEach(
    (i, n) =>
      (i.onchange = () => {
        if (!i.checkValidity() || !Number.isFinite(i.valueAsNumber)) return;
        if (mode.value === 'rgb') {
          const c = rgba();
          c[n] = i.valueAsNumber;
          hsv = rgbHSV(...c);
        } else hsv[['h', 's', 'v'][n]] = i.valueAsNumber / (n ? 100 : 1);
        baseValue = hsv.v;
        marker = null;
        emit();
      }),
  );
  panel.append(shapes, canvas, hue, value, opacity, sample, hex, mode, fields);
  panel.sync = () => {
    hsv = rgbHSV(...host.get());
    alpha = host.get()[3];
    baseValue = hsv.v;
    marker = null;
    draw();
  };
  draw();
  return panel;
}
