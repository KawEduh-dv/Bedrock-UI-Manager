const labels = {
  'pt-br': ['Gráfico de interpolação', 'Valor', 'Velocidade', 'Sem dados numéricos com unidade compatível'],
  en: ['Interpolation graph', 'Value', 'Velocity', 'No numeric data with compatible units'],
  es: ['Gráfico de interpolación', 'Valor', 'Velocidad', 'Sin datos numéricos con unidades compatibles'],
  fr: ['Graphique d’interpolation', 'Valeur', 'Vitesse', 'Aucune donnée numérique d’unité compatible'],
  de: ['Interpolationsdiagramm', 'Wert', 'Geschwindigkeit', 'Keine Zahlenwerte mit kompatiblen Einheiten'],
  it: ['Grafico di interpolazione', 'Valore', 'Velocità', 'Nessun dato numerico con unità compatibili'],
  ja: ['補間グラフ', '値', '速度', '互換性のある単位の数値データがありません'],
  pl: ['Wykres interpolacji', 'Wartość', 'Prędkość', 'Brak danych liczbowych o zgodnych jednostkach'],
};

function graphValue(raw) {
  if (Number.isFinite(raw)) return [raw, ''];
  if (typeof raw !== 'string') return [];
  const match = /^(-?(?:\d+(?:\.\d*)?|\.\d+))(px|%[a-z]*)?$/i.exec(raw.trim());
  return match ? [Number(match[1]), match[2]?.toLowerCase() || ''] : [];
}

export function segmentGraph(sample, start, end, component = 0, count = 121) {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || count < 3) return;
  const step = (end - start) / (count - 1);
  const readings = Array.from({ length: count }, (_, i) => {
    const value = sample(i === count - 1 ? end : start + step * i);
    return graphValue(Array.isArray(value) ? value[component] : value);
  });
  const unit = readings[0][1];
  if (readings.some(([value, symbol]) => !Number.isFinite(value) || symbol !== unit)) return;
  const values = readings.map(([value]) => value);
  const velocity = values.map((_, i) => {
    const low = Math.max(0, i - 1);
    const high = Math.min(values.length - 1, i + 1);
    return (values[high] - values[low]) / ((high - low) * step);
  });
  if (!velocity.every(Number.isFinite)) return;
  return { values, velocity, unit };
}

export function drawAnimationGraph(workspace, sampleTimeline) {
  const { graph, track, focusedPoint } = workspace;
  if (!graph || !track || !focusedPoint) return;
  const { type, points } = track.model;
  const index = points?.indexOf(focusedPoint) ?? -1;
  if (index < 0 || points.length < 2 || type === 'wait') return;
  const start = points[Math.max(0, index - 1)].time;
  const end = points[Math.max(1, index)].time;
  let data;
  try {
    data = segmentGraph(sampleTimeline(type, points), start, end, workspace.component || 0);
  } catch {
    // The inspector reports invalid keyframes.
  }

  const locale = document.documentElement.lang || 'pt-BR';
  const [title, valueLabel, velocityLabel, unavailable] =
    labels[locale.toLowerCase()] || labels[locale.split('-')[0]] || labels.en;
  const panel = document.createElement('section');
  panel.className = 'animation-graph-panel';
  const mode = document.createElement('select');
  mode.setAttribute('aria-label', title);
  mode.add(new Option(valueLabel, 'value'));
  mode.add(new Option(velocityLabel, 'velocity'));
  mode.value = workspace.graphMode || 'value';
  mode.disabled = !data;
  const caption = document.createElement('p');
  caption.className = 'animation-graph-summary';
  graph.before(panel);
  panel.append(mode, graph, caption);
  graph.setAttribute('aria-hidden', 'true');
  graph.hidden = !data;
  if (!data) {
    caption.textContent = unavailable;
    return;
  }

  const formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 });
  const format = number => formatter.format(Object.is(number, -0) ? 0 : number);
  const paint = () => {
    workspace.graphMode = mode.value;
    const speed = mode.value === 'velocity';
    const values = speed ? data.velocity : data.values;
    const limit = ['alpha', 'clip', 'color'].includes(type) && !speed ? 1 : 0;
    const low = Math.min(0, ...values);
    const high = Math.max(limit, ...values);
    const unit = speed ? (data.unit || 'u') + '/s' : data.unit;
    const ctx = graph.getContext('2d');
    const { width, height } = graph;
    const x = i => 10 + (i / (values.length - 1)) * (width - 20);
    const y = value =>
      low === high ? height / 2 : height - 10 - ((value - low) / (high - low)) * (height - 20);
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = '#747e85';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x(0), y(0));
    ctx.lineTo(x(values.length - 1), y(0));
    ctx.stroke();
    ctx.strokeStyle = '#7dd34b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x(0), y(values[0]));
    values.slice(1).forEach((value, i) => ctx.lineTo(x(i + 1), y(value)));
    ctx.stroke();
    caption.textContent = `${format(start)}–${format(end)} s · ${mode.selectedOptions[0].text} ${format(Math.min(...values))}…${format(Math.max(...values))}${unit ? ' ' + unit : ''}`;
  };
  mode.addEventListener('change', paint);
  paint();
}
