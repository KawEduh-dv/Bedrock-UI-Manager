// Temporary capture mode: picking must never activate, drag or edit a control.
export function pickPreviewControl({
  canvas,
  candidates,
  types = [],
  message = 'Clique no controle de origem · Esc cancela',
}) {
  return new Promise(resolve => {
    const allowed = new Set(types),
      cursor = canvas.style.cursor,
      hint = document.createElement('div');
    hint.className = 'preview-control-pick-hint';
    hint.role = 'status';
    hint.textContent = message;
    document.body.append(hint);
    canvas.style.cursor = 'crosshair';
    let picked = null,
      finished = false;
    const end = value => {
      if (finished) return;
      finished = true;
      canvas.style.cursor = cursor;
      hint.remove();
      for (const type of ['pointerdown', 'pointerup', 'pointercancel'])
        document.removeEventListener(type, pointer, true);
      document.removeEventListener('keydown', key, true);
      window.removeEventListener('blur', blur);
      resolve(value);
    };
    const key = event => {
        event.stopImmediatePropagation();
        event.preventDefault();
        if (event.key === 'Escape') end(null);
      },
      blur = () => end(null);
    const pointer = event => {
      if (event.type === 'pointercancel') {
        end(null);
        return;
      }
      if (event.target !== canvas) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.button !== 0) return;
      if (event.type === 'pointerdown') {
        picked = null;
        for (const hit of candidates(event)) {
          if (event.shiftKey && !allowed.size)
            for (let node = hit.parent; node?.key; node = node.parent)
              if (['panel', 'stack_panel', 'grid'].includes(node.value.type)) {
                picked = node;
                break;
              }
          if (picked) break;
          for (let node = hit; node?.key; node = node.parent)
            if (!allowed.size || allowed.has(node.value.type)) {
              picked = node;
              break;
            }
          if (picked) break;
        }
        if (!picked) hint.textContent = 'Escolha um controle compatível · Esc cancela';
      } else if (picked) {
        const suppress = event => {
          event.preventDefault();
          event.stopImmediatePropagation();
        };
        canvas.addEventListener('click', suppress, { capture: true, once: true });
        setTimeout(() => canvas.removeEventListener('click', suppress, true), 0);
        end(picked);
      }
    };
    for (const type of ['pointerdown', 'pointerup', 'pointercancel'])
      document.addEventListener(type, pointer, true);
    document.addEventListener('keydown', key, true);
    window.addEventListener('blur', blur);
  });
}
