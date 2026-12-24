import { playbackPoints } from './timeline-modes.js';
import { ease, interpolate } from './animation-interpolation.js';
import { uniqueName } from './operations.js';
import { defaultPoints, validatePoints } from './animation-data.js';
import { nativeFrameStep } from './sprite-resource.js';
import { evaluate, scope } from './expression.js';
export { timelineTypes, animationProperty, defaultPoints, validatePoints } from './animation-data.js';
export function compileTimeline(
  {
    namespace,
    name,
    type,
    points,
    play_event,
    reset_event,
    end_event,
    reversible = false,
    flipbook,
    playback_mode,
    resettable,
  },
  reserved = new Set(),
  segmentNames = [],
) {
  if (!/^[A-Za-z_][\w]*$/.test(name) || !namespace) throw Error('Nome ou namespace da animação inválido.');
  if (['flip_book', 'aseprite_flip_book'].includes(type)) {
    const value = {
      ...structuredClone(flipbook || {}),
      anim_type: type,
      initial_uv: flipbook?.initial_uv || [0, 0],
    };
    if (type === 'flip_book') {
      if (
        !Number.isInteger(flipbook?.frame_count) ||
        flipbook.frame_count < 1 ||
        flipbook.frame_count > 4096 ||
        !(flipbook.fps > 0)
      )
        throw Error('Flipbook precisa de frame_count entre 1 e 4096 e fps positivo.');
      Object.assign(value, { frame_count: flipbook.frame_count, fps: flipbook.fps });
      // frame_step sai como número e só quando já existe (D19).
      if (flipbook.frame_step === undefined) delete value.frame_step;
      else Object.assign(value, nativeFrameStep(flipbook));
    }
    for (const [key, event] of Object.entries({ play_event, reset_event, end_event }))
      if (event !== undefined) {
        delete value[key];
        if (event) value[key] = event;
      }
    if (resettable !== undefined && value.resettable === undefined) value.resettable = resettable;
    if (reversible) value.reversible = true;
    return {
      reference: '@' + namespace + '.' + name,
      names: [name],
      definitions: { [name]: value },
      duration: type === 'flip_book' ? flipbook.frame_count / flipbook.fps : 0,
    };
  }
  const frames = validatePoints(type, playback_mode ? playbackPoints(points, playback_mode) : points),
    names = [name],
    used = new Set(reserved);
  used.add(name);
  // Segmento que já existia na cadeia mantém o nome; só o segmento a mais ganha nome novo.
  for (let i = 1; i < frames.length - 1; i++) {
    const existing = segmentNames[i],
      id =
        typeof existing === 'string' && /^[A-Za-z_]\w*$/.test(existing) && !used.has(existing)
          ? existing
          : uniqueName(name + '_segment_' + (i + 1), new Set([...used, ...segmentNames.filter(Boolean)]));
    used.add(id);
    names.push(id);
  }
  const definitions = {},
    // destroy_at_end é campo nativo: o comportamento escolhido não o apaga, só o leva ao fim da animação.
    moveDestroy = playback_mode && playback_mode !== 'native-loop',
    destroyAtEnd = frames.findLast(frame => frame.native?.destroy_at_end !== undefined)?.native
      .destroy_at_end;
  for (let i = 0; i < frames.length - 1; i++) {
    const a = frames[i],
      b = frames[i + 1],
      // Trecho que chega num keyframe de espera sai como wait, sem from, to nem easing.
      waiting = type === 'wait' || !!b.wait,
      value = {
        ...structuredClone(b.native || {}),
        anim_type: waiting ? 'wait' : type,
        duration: Number((b.time - a.time).toFixed(6)),
      };
    if (!waiting) {
      Object.assign(value, {
        from: writtenValue(a, 'from'),
        to: writtenValue(b, 'to'),
        easing: b.easing || 'linear',
      });
      // from ou to que a definição não tinha continua ausente enquanto o keyframe não muda (ANIM-40).
      for (const side of ['from', 'to']) if (value[side] === undefined) delete value[side];
    }
    if (i === 0)
      for (const [key, event] of Object.entries({ play_event, reset_event }))
        if (event !== undefined) {
          delete value[key];
          if (event) value[key] = event;
        }
    if (i < names.length - 1) value.next = '@' + namespace + '.' + names[i + 1];
    else if (['loop', 'native-loop'].includes(playback_mode)) value.next = '@' + namespace + '.' + names[0];
    if (playback_mode) {
      if (moveDestroy) {
        delete value.destroy_at_end;
        if (i === frames.length - 2 && destroyAtEnd !== undefined) value.destroy_at_end = destroyAtEnd;
      }
      if (playback_mode === 'hold' || playback_mode === 'mirror') {
        if (i === names.length - 1) delete value.next;
      }
    }
    if (resettable !== undefined && value.resettable === undefined) value.resettable = resettable;
    if (reversible) value.reversible = true;
    if (b.end_event) value.end_event = b.end_event;
    if (playback_mode === 'mirror' && i < frames.length - 2 && value.end_event === end_event)
      delete value.end_event;
    if (i === frames.length - 2 && end_event !== undefined) {
      delete value.end_event;
      if (end_event) value.end_event = end_event;
    }
    definitions[names[i]] = value;
  }
  return {
    reference: '@' + namespace + '.' + name,
    names,
    definitions,
    duration: frames.at(-1).time * (reversible ? 2 : 1),
  };
}
// Valor de keyframe lido de from ou to. Com variável, guarda a expressão e o valor avaliado no ponto.
// Sem from ou to, o keyframe mostra o valor padrão do tipo e lembra que o campo não existia (ANIM-40): o
// significado nativo da ausência não foi verificado, então a gravação não inventa um valor.
function keyframeValue(type, raw, vars, side) {
  if (type === 'wait') return { value: raw, side: {} };
  if (raw === undefined) {
    const placeholder = defaultPoints(type)[side === 'from' ? 0 : 1].value;
    return { value: placeholder, side: { absent: { [side]: structuredClone(placeholder) } } };
  }
  const value = evaluate(raw, vars);
  if (JSON.stringify(value) === JSON.stringify(raw)) {
    if (/[$#(]/.test(JSON.stringify(raw)))
      throw Error(
        side +
          ' usa ' +
          JSON.stringify(raw) +
          ', que não tem valor conhecido aqui. A definição foi preservada; edite no editor avançado.',
      );
    return { value, side: {} };
  }
  try {
    validatePoints(type, [
      { time: 0, value },
      { time: 1, value },
    ]);
  } catch (error) {
    throw Error(
      side +
        ' usa ' +
        JSON.stringify(raw) +
        ', que vale ' +
        JSON.stringify(value) +
        ' e não pode virar keyframe (' +
        error.message +
        '). A definição foi preservada; edite no editor avançado.',
    );
  }
  return { value, side: { expression: { [side]: structuredClone(raw) }, evaluated: structuredClone(value) } };
}
// Grava a expressão original enquanto o keyframe mantém o valor que ela produziu.
// Campo que a definição não tinha volta ausente (undefined) enquanto o keyframe mantém o valor mostrado.
function writtenValue(point, side) {
  if (
    point.absent &&
    side in point.absent &&
    JSON.stringify(point.value) === JSON.stringify(point.absent[side])
  )
    return undefined;
  const expression = point.expression?.[side];
  return expression !== undefined && JSON.stringify(point.value) === JSON.stringify(point.evaluated)
    ? structuredClone(expression)
    : structuredClone(point.value);
}
export function timelineFromReference(reference, registry, context, vars = {}) {
  const seen = new Set(),
    points = [],
    chain = [];
  let ref = reference,
    time = 0,
    type,
    first,
    playbackMode;
  while (ref) {
    const id = ref.replace(/^@/, '');
    if (seen.has(id)) {
      if (id === reference.replace(/^@/, '') && points.length > 1) {
        // A espera no fim de um loop leva de volta ao primeiro valor.
        fillWaits(points, points[0].value);
        playbackMode =
          JSON.stringify(points[0].value) === JSON.stringify(points.at(-1).value) ? 'loop' : 'native-loop';
        break;
      }
      throw Error('Cadeia com loop ou salto: edite a definição sem achatar o loop.');
    }
    seen.add(id);
    if (seen.size > 512) throw Error('Cadeia longa demais para a timeline.');
    const definition = registry.lookup(id, context);
    if (!definition) throw Error('Animação ausente: ' + id);
    const value = registry.resolve(definition.name, definition.value, definition.data, new Set(), vars).value;
    first ??= value;
    // wait no meio de uma cadeia de outro tipo vira trecho de espera da faixa; o tipo vem do primeiro
    // segmento que anima.
    const waiting = value.anim_type === 'wait';
    if (!waiting) type ??= value.anim_type;
    chain.push(definition);
    if (['flip_book', 'aseprite_flip_book'].includes(type)) {
      if (points.length) throw Error('A cadeia mistura tipos; preserve os segmentos no editor avançado.');
      return {
        type,
        points: [],
        // Cópia: a faixa edita o rascunho, e a definição do documento só muda pela gravação (ANIM-37).
        flipbook: structuredClone(value),
        chain,
        play_event: value.play_event,
        reset_event: value.reset_event,
        end_event: value.end_event,
      };
    }
    if (!waiting && value.anim_type !== type)
      throw Error('A cadeia mistura tipos; preserve os segmentos no editor avançado.');
    if (value.duration === 0)
      throw Error(
        'Segmento com duração 0 s: a timeline precisa de tempos crescentes. Edite no editor avançado.',
      );
    if (!Number.isFinite(value.duration) || value.duration < 0)
      throw Error('Duração dinâmica: use o editor avançado.');
    if (value.reversible)
      throw Error('Segmento reversível: use o editor avançado para preservar a sequência.');
    const native = Object.fromEntries(
      Object.entries(value).filter(
        ([key]) => !['anim_type', 'from', 'to', 'duration', 'easing', 'next'].includes(key),
      ),
    );
    if (waiting) {
      // O valor do keyframe de espera é o from do trecho seguinte; até lá, fica em aberto.
      if (!points.length) points.push({ time: 0, value: undefined, easing: 'linear' });
      time += value.duration;
      points.push({
        time,
        value: undefined,
        wait: true,
        easing: 'linear',
        ...(Object.keys(native).length ? { native } : {}),
        ...(value.end_event ? { end_event: value.end_event } : {}),
      });
      ref = value.next;
      context = definition.data;
      continue;
    }
    // from e to com variável aparecem com o valor avaliado; a expressão volta ao gravar se o valor não mudar.
    const local = scope(vars, value),
      from = keyframeValue(type, value.from, local, 'from'),
      to = keyframeValue(type, value.to, local, 'to');
    // Na junção da cadeia, o lado ausente mostra o valor do vizinho, e não o padrão do tipo, que criaria um
    // salto falso. Continua ausente na gravação enquanto o keyframe não muda (ANIM-40).
    const previous = points.at(-1);
    if (previous && previous.value !== undefined) {
      if (from.side.absent) {
        from.value = structuredClone(previous.value);
        from.side.absent = { from: structuredClone(previous.value) };
      } else if (
        previous.absent &&
        'to' in previous.absent &&
        JSON.stringify(previous.value) !== JSON.stringify(from.value)
      ) {
        previous.value = structuredClone(from.value);
        previous.absent = { ...previous.absent, to: structuredClone(from.value) };
      }
    }
    if (!points.length) points.push({ time: 0, value: from.value ?? 0, easing: 'linear', ...from.side });
    else if (points.at(-1).value === undefined) {
      // Depois de uma espera, o trecho pode começar em outro valor: o keyframe de espera guarda esse from.
      for (let i = points.length - 1; i >= 0 && points[i].value === undefined; i--)
        Object.assign(points[i], { value: structuredClone(from.value ?? 0), ...structuredClone(from.side) });
    } else if (JSON.stringify(points.at(-1).value) !== JSON.stringify(from.value) && type !== 'wait')
      throw Error('A cadeia contém um salto entre segmentos; use o editor avançado.');
    else if (from.side.expression || from.side.absent) {
      const last = points.at(-1);
      if (from.side.expression) {
        last.expression = { ...last.expression, ...from.side.expression };
        last.evaluated ??= from.side.evaluated;
      }
      if (from.side.absent) last.absent = { ...last.absent, ...from.side.absent };
    }
    time += value.duration;
    points.push({
      time,
      value: to.value ?? 0,
      ...to.side,
      easing: value.easing || 'linear',
      ...(Object.keys(native).length ? { native } : {}),
      ...(value.end_event ? { end_event: value.end_event } : {}),
    });
    ref = value.next;
    context = definition.data;
  }
  if (!type) {
    // Cadeia só de wait: continua uma faixa de espera, como antes.
    type = 'wait';
    for (const point of points) {
      point.value ??= 0;
      delete point.wait;
    }
  } else fillWaits(points);
  return {
    type,
    points,
    chain,
    ...(playbackMode ? { playback_mode: playbackMode } : {}),
    play_event: first?.play_event,
    reset_event: first?.reset_event,
    end_event: chain.at(-1)?.value.end_event,
  };
}
// Espera no fim da cadeia segura o último valor; antes de um loop, volta ao primeiro.
function fillWaits(points, value) {
  for (let i = points.length - 1; i >= 0 && points[i].value === undefined; i--)
    points[i].value = structuredClone(value ?? points.findLast(p => p.value !== undefined)?.value ?? 0);
}
// Para editar: durante o atraso inicial devolve o valor do primeiro keyframe, nunca null.
export function sampleTimeline(type, points, time) {
  return timelineSampler(type, points, { delayValue: true })(time);
}
// Durante o atraso inicial (wait no primeiro trecho) a prévia devolve null: a propriedade fica com o valor
// do controle, como em sampleAnimation. Numa espera do meio, o valor fica parado no keyframe anterior.
export function timelineSampler(type, points, { loop = false, delayValue = false } = {}) {
  const frames = validatePoints(type, points);
  return time => {
    if (loop && frames.at(-1).time > 0) time = Math.max(0, time) % frames.at(-1).time;
    if (type === 'wait') return null;
    if (frames[1].wait && time < frames[1].time) return delayValue ? frames[0].value : null;
    if (time <= 0) return frames[0].value;
    if (time >= frames.at(-1).time) return frames.at(-1).value;
    let low = 1,
      high = frames.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (frames[middle].time < time) low = middle + 1;
      else high = middle;
    }
    const a = frames[low - 1],
      b = frames[low];
    if (b.wait && time < b.time) return a.value;
    return interpolate(a.value, b.value, ease(b.easing || 'linear', (time - a.time) / (b.time - a.time)));
  };
}
