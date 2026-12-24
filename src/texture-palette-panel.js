import builtinPalettes from './builtin-palettes.json' with { type: 'json' };
import { paletteAddress, parseLospecPalette } from '../palette-source.mjs';
import { commandIcon } from './workspace-chrome.js';
import {
  basePalette,
  imagePalette,
  paletteFileLimit,
  pixelArtPalette,
  readPaletteFile,
  writePaletteJson,
} from './texture-palette.js';
import {
  copyPalette,
  sortPalette,
  paletteGradient,
  exportGimpPalette,
  studioPalettes,
} from './palette-operations.js';
const el = (tag, text) => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  return n;
};
const hex = c =>
  '#' +
  c
    .slice(0, 3)
    .map(n => n.toString(16).padStart(2, '0'))
    .join('');
const storageKey = 'bedrock-studio-palette-presets-v1';
export function texturePalette(host) {
  const panel = el('aside');
  panel.className = 'texture-editor-palette';
  panel.ariaLabel = 'Paleta de cores';
  const heading = el('h3', 'Paleta'),
    tools = el('div'),
    grid = el('div'),
    status = el('p');
  tools.className = 'texture-palette-tools';
  grid.className = 'texture-palette-grid';
  grid.setAttribute('role', 'group');
  grid.ariaLabel = 'Cores da paleta';
  status.setAttribute('role', 'status');
  grid.tabIndex = -1;
  const colorInfo = el('output');
  colorInfo.className = 'texture-palette-color-info';
  const imported = el('input');
  imported.type = 'file';
  imported.accept = '.gpl,.json';
  imported.hidden = true;
  let paletteName = 'Pixel Art · 36 cores';
  let colors = copyPalette(host.colors?.length ? host.colors : pixelArtPalette),
    selected = 0,
    swatchSize = 28;
  const undo = [],
    redo = [];
  const action = (label, icon, run, visibleLabel = '') => {
    const b = el('button');
    b.type = 'button';
    b.title = b.ariaLabel = label;
    b.append(commandIcon(icon));
    if (visibleLabel) b.append(el('span', visibleLabel));
    b.onclick = async () => {
      try {
        await run();
      } catch (error) {
        (b.closest('dialog.texture-palette-dialog')?.querySelector('[role="status"]') || status).textContent =
          error.message;
      }
    };
    return b;
  };
  const showColor = () => {
    const color = colors[selected];
    colorInfo.textContent = `${hex(color).toUpperCase()} · ${Math.round((color[3] / 255) * 100)}%`;
  };
  const select = i => {
    selected = i;
    host.pick([...colors[i]]);
    for (const [n, other] of [...grid.children].entries()) {
      other.setAttribute('aria-pressed', String(n === i));
      other.tabIndex = n === i ? 0 : -1;
    }
    showColor();
  };
  const draw = () => {
    grid.replaceChildren();
    grid.style.setProperty('--palette-swatch-size', swatchSize + 'px');
    colors.forEach((c, i) => {
      const b = el('button');
      b.type = 'button';
      b.title = b.ariaLabel = hex(c) + ' · ' + c[3];
      b.style.setProperty('--swatch', `rgba(${c[0]},${c[1]},${c[2]},${c[3] / 255})`);
      b.setAttribute('aria-pressed', String(i === selected));
      b.tabIndex = i === selected ? 0 : -1;
      b.onclick = () => select(i);
      grid.append(b);
    });
    showColor();
    host.change(copyPalette(colors));
  };
  grid.onkeydown = event => {
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns };
    const index =
      event.key === 'Home' ? 0 : event.key === 'End' ? colors.length - 1 : selected + offsets[event.key];
    if (!Number.isFinite(index)) return;
    event.preventDefault();
    event.stopPropagation();
    select(Math.min(colors.length - 1, Math.max(0, index)));
    grid.children[selected].focus();
  };
  const set = next => {
    const copy = copyPalette(next);
    if (JSON.stringify(copy) === JSON.stringify(colors)) return;
    undo.push(copyPalette(colors));
    if (undo.length > 32) undo.shift();
    redo.length = 0;
    colors = copy;
    selected = Math.min(selected, colors.length - 1);
    draw();
  };
  async function importFile(file) {
    if (!file) return;
    if (file.size > paletteFileLimit) throw Error('Paleta maior que 64 KiB.');
    const row = readPaletteFile(file.name, await file.text());
    set(row.colors);
    select(0);
    paletteName = row.name;
    status.textContent = `${row.name} · ${row.colors.length} cores importadas`;
  }
  imported.addEventListener('change', async () => {
    const file = imported.files[0];
    imported.value = '';
    try {
      await importFile(file);
    } catch (error) {
      status.textContent = error.message;
    }
  });
  const importButton = (label = 'Importar paleta', caption = 'Importar') =>
    action(label, 'open', () => imported.click(), caption);
  async function exportPalette(format, message = status) {
    const content = format === 'gpl' ? exportGimpPalette(colors) : writePaletteJson(paletteName, colors);
    const filename = 'bedrock-ui-manager-palette.' + format;
    if (host.save) {
      const saved = await host.save(format, content);
      if (!saved) return;
    } else {
      const url = URL.createObjectURL(new Blob([content], { type: 'text/plain' }));
      const link = el('a');
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    message.textContent =
      format === 'gpl' ? 'GPL exportado sem canal alfa.' : 'Paleta JSON exportada com transparência.';
  }
  const saved = () => {
    try {
      const rows = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (!Array.isArray(rows)) return [];
      return rows.slice(0, 24).flatMap(row => {
        try {
          return [
            {
              name: String(row.name).slice(0, 60),
              colors: copyPalette(row.colors),
              author: typeof row.author === 'string' ? row.author.slice(0, 120) : '',
              source: typeof row.source === 'string' && row.source ? paletteAddress(row.source).page : '',
            },
          ];
        } catch {
          return [];
        }
      });
    } catch {
      return [];
    }
  };
  const dialog = name => {
    const d = el('dialog');
    d.className = 'texture-palette-dialog';
    d.ariaLabel = name;
    const header = el('header'),
      close = action('Fechar painel', 'close', () => d.close());
    header.append(el('h3', name), close);
    d.append(header);
    d.onclose = () => d.remove();
    d.onkeydown = e => e.stopPropagation();
    document.body.append(d);
    return d;
  };
  const library = () => {
    const d = dialog('Biblioteca de paletas'),
      search = el('input'),
      list = el('div');
    search.type = 'search';
    search.ariaLabel = search.placeholder = 'Buscar paleta';
    list.className = 'texture-palette-library';
    const own = saved(),
      rows = [
        { name: 'Pixel Art · 36 cores', colors: pixelArtPalette },
        { name: 'Paleta clássica', colors: basePalette },
        ...studioPalettes,
        ...builtinPalettes,
        ...own.map((row, i) => ({ ...row, custom: i })),
      ];
    const drawList = () => {
      list.replaceChildren();
      const query = search.value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
      for (const row of rows.filter(r =>
        r.name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().includes(query),
      )) {
        const wrap = el('div'),
          b = el('button');
        b.type = 'button';
        b.ariaLabel = 'Carregar paleta · ' + row.name;
        b.dataset.userContent = '';
        b.title = [row.name, row.author, row.license, row.source].filter(Boolean).join(' · ');
        const label = el('span', row.name),
          strip = el('span');
        strip.className = 'texture-palette-strip';
        for (const c of row.colors) {
          const s = el('i');
          s.style.background = `rgba(${c[0]},${c[1]},${c[2]},${c[3] / 255})`;
          strip.append(s);
        }
        b.append(label, strip);
        b.onclick = () => {
          set(row.colors);
          paletteName = row.name;
          d.close();
        };
        wrap.append(b);
        if (row.custom !== undefined)
          wrap.append(
            action('Excluir preset de paleta', 'trash', () => {
              const next = own.filter((_, i) => i !== row.custom);
              localStorage.setItem(storageKey, JSON.stringify(next));
              d.close();
              library();
            }),
          );
        list.append(wrap);
      }
      if (!list.children.length) list.append(el('p', 'Nenhuma paleta encontrada.'));
    };
    search.oninput = drawList;
    const online = el('div'),
      slug = el('input'),
      feedback = el('p');
    online.className = 'texture-palette-online';
    slug.type = 'text';
    slug.ariaLabel = 'Nome ou link do Lospec';
    slug.placeholder = 'sweetie-16';
    slug.maxLength = 220;
    feedback.setAttribute('role', 'status');
    const load = action('Carregar paleta do Lospec', 'open', async () => {
      load.disabled = true;
      feedback.textContent = 'Carregando paleta…';
      try {
        const address = paletteAddress(slug.value);
        const payload = await window.studio.paletteResource({ action: 'load', slug: address.slug });
        const row =
          typeof payload.colors?.[0] === 'string'
            ? parseLospecPalette(JSON.stringify(payload), address.page)
            : payload;
        const next = saved().filter(p => p.source !== row.source && p.name !== row.name);
        if (next.length >= 24) throw Error('Use até 24 presets de paleta.');
        next.push(row);
        localStorage.setItem(storageKey, JSON.stringify(next));
        set(row.colors);
        paletteName = row.name;
        status.textContent = 'Paleta carregada · ' + row.name;
        d.close();
      } catch (error) {
        feedback.textContent = error.message;
      } finally {
        load.disabled = false;
      }
    });
    slug.onkeydown = event => {
      if (event.key === 'Enter' && !load.disabled) {
        event.preventDefault();
        load.click();
      }
    };
    online.append(
      slug,
      load,
      action('Abrir Lospec no navegador', 'external', () =>
        window.studio
          .paletteResource({ action: 'browse' })
          .catch(error => (feedback.textContent = error.message)),
      ),
    );
    d.append(search, online, feedback, list);
    drawList();
    d.showModal();
    search.focus();
  };
  const exchange = () => {
    const d = dialog('Exportar paleta'),
      controls = el('div'),
      message = el('p');
    controls.className = 'texture-palette-transfer';
    message.setAttribute('role', 'status');
    controls.append(
      action(
        'Exportar paleta JSON com transparência',
        'file',
        () => exportPalette('json', message),
        'JSON · RGBA',
      ),
      action('Exportar paleta .gpl', 'file', () => exportPalette('gpl', message), 'GPL · RGB'),
    );
    d.append(
      el('p', 'JSON preserva a transparência. GPL permite abrir as cores no GIMP e em editores compatíveis.'),
      controls,
      message,
    );
    d.showModal();
  };
  const configure = () => {
    const d = dialog('Opções da paleta'),
      section = el('div');
    section.className = 'texture-palette-options';
    const field = (name, input) => {
      const label = el('label', name);
      input.ariaLabel = name;
      label.append(input);
      section.append(label);
      return input;
    };
    const size = field('Tamanho das amostras', el('select'));
    for (const [value, label] of [
      [20, 'Pequeno'],
      [28, 'Médio'],
      [36, 'Grande'],
    ])
      size.add(new Option(label, String(value)));
    size.value = String(swatchSize);
    size.onchange = () => {
      swatchSize = Number(size.value);
      draw();
    };
    const count = field('Quantidade de cores', el('input'));
    count.type = 'number';
    count.min = 1;
    count.max = 256;
    count.value = colors.length;
    count.onchange = () => {
      const n = count.valueAsNumber;
      if (!Number.isInteger(n) || n < 1 || n > 256) {
        count.value = colors.length;
        return;
      }
      set(Array.from({ length: n }, (_, i) => colors[i] || [...colors.at(-1)]));
    };
    const edit = field('Cor selecionada', el('input'));
    edit.type = 'color';
    edit.value = hex(colors[selected]);
    edit.onchange = () => {
      const next = copyPalette(colors);
      next[selected] = [1, 3, 5].map(i => parseInt(edit.value.slice(i, i + 2), 16)).concat(next[selected][3]);
      set(next);
      select(selected);
    };
    const opacity = field('Opacidade da cor (%)', el('input'));
    opacity.type = 'number';
    opacity.min = 0;
    opacity.max = 100;
    const syncSelection = () => {
      count.value = colors.length;
      edit.value = hex(colors[selected]);
      opacity.value = Math.round((colors[selected][3] / 255) * 100);
    };
    syncSelection();
    opacity.onchange = () => {
      if (opacity.value === '' || !opacity.checkValidity()) return syncSelection();
      const next = copyPalette(colors);
      next[selected][3] = Math.round((Number(opacity.value) / 100) * 255);
      set(next);
      select(selected);
    };
    const order = field('Ordenar cores por', el('select'));
    for (const [value, label] of Object.entries({
      hue: 'Matiz',
      saturation: 'Saturação',
      brightness: 'Brilho',
      luminance: 'Luminância',
      red: 'Vermelho',
      green: 'Verde',
      blue: 'Azul',
      alpha: 'Transparência',
    }))
      order.add(new Option(label, value));
    const descending = field('Ordem decrescente', el('input'));
    descending.type = 'checkbox';
    const operations = el('div');
    operations.className = 'texture-palette-operation-tools';
    operations.addEventListener('click', () => queueMicrotask(syncSelection));
    operations.append(
      action('Adicionar cor de desenho à paleta', 'new', () => {
        if (colors.length >= 256) throw Error('Use até 256 cores na paleta.');
        set([...colors, host.current?.() || colors[selected]]);
        select(colors.length - 1);
      }),
      action('Remover cor selecionada', 'trash', () => {
        if (colors.length === 1) throw Error('A paleta precisa de pelo menos uma cor.');
        set(colors.filter((_, i) => i !== selected));
        select(selected);
      }),
      action('Ordenar cores', 'down', () => set(sortPalette(colors, order.value, descending.checked))),
      action('Inverter cores', 'flipX', () => set([...colors].reverse())),
      action('Gradiente RGB entre primeira e última cor', 'colorCircle', () => set(paletteGradient(colors))),
      action('Gradiente por matiz entre primeira e última cor', 'colorSphere', () =>
        set(paletteGradient(colors, 'hue')),
      ),
      action('Desfazer alteração da paleta', 'undo', () => {
        if (undo.length) {
          redo.push(copyPalette(colors));
          colors = undo.pop();
          selected = Math.min(selected, colors.length - 1);
          draw();
          count.value = colors.length;
        }
      }),
      action('Refazer alteração da paleta', 'redo', () => {
        if (redo.length) {
          undo.push(copyPalette(colors));
          colors = redo.pop();
          selected = Math.min(selected, colors.length - 1);
          draw();
          count.value = colors.length;
        }
      }),
    );
    const preset = field('Nome do preset de paleta', el('input'));
    preset.type = 'text';
    preset.maxLength = 60;
    preset.value = 'Minha paleta';
    operations.append(
      action('Salvar paleta como preset', 'save', () => {
        const name = preset.value.trim();
        if (!name) return;
        const rows = saved().filter(r => r.name !== name);
        if (rows.length >= 24) throw Error('Use até 24 presets de paleta.');
        rows.push({ name, colors: copyPalette(colors) });
        localStorage.setItem(storageKey, JSON.stringify(rows));
        paletteName = name;
        status.textContent = 'Preset de paleta salvo.';
      }),
      action('Exportar paleta .gpl', 'file', () => exportPalette('gpl', feedback)),
      action('Extrair cores da imagem', 'picker', () => {
        const next = imagePalette(host.pixels());
        if (!next.length) throw Error('A imagem está transparente. Acrescente pixels para extrair cores.');
        set(next);
        paletteName = 'Cores da imagem';
      }),
      action('Restaurar paleta', 'rotate', () => {
        set(pixelArtPalette);
        paletteName = 'Pixel Art · 36 cores';
      }),
    );
    const feedback = el('p');
    feedback.setAttribute('role', 'status');
    d.append(section, operations, feedback);
    d.showModal();
  };
  tools.append(
    action('Biblioteca de paletas', 'folder', library, 'Biblioteca'),
    action('Opções da paleta', 'settings', configure, 'Editar'),
    importButton(),
    action('Exportar paleta', 'save', exchange, 'Exportar'),
  );
  const disclosure = el('details'),
    summary = el('summary', 'Paleta de cores');
  disclosure.className = 'texture-palette-disclosure';
  disclosure.open = window.innerWidth > 760;
  disclosure.append(summary, tools, grid, colorInfo, status, imported);
  panel.append(heading, disclosure);
  panel.appendColorPicker = picker => disclosure.append(picker);
  draw();
  return panel;
}
