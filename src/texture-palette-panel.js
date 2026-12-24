import builtinPalettes from './builtin-palettes.json' with { type: 'json' };
import { paletteAddress } from '../palette-source.mjs';
import { commandIcon } from './workspace-chrome.js';
import { basePalette, imagePalette, parseGimpPalette } from './texture-palette.js';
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
  let colors = copyPalette(host.colors?.length ? host.colors : basePalette),
    selected = 0,
    swatchSize = 28;
  const undo = [],
    redo = [];
  const action = (label, icon, run) => {
    const b = el('button');
    b.type = 'button';
    b.title = b.ariaLabel = label;
    b.append(commandIcon(icon));
    b.onclick = () => {
      try {
        run();
      } catch (error) {
        status.textContent = error.message;
      }
    };
    return b;
  };
  const draw = () => {
    grid.replaceChildren();
    grid.style.setProperty('--palette-swatch-size', swatchSize + 'px');
    colors.forEach((c, i) => {
      const b = el('button');
      b.type = 'button';
      b.title = b.ariaLabel = hex(c) + ' · ' + c[3];
      b.style.background = `rgba(${c[0]},${c[1]},${c[2]},${c[3] / 255})`;
      b.setAttribute('aria-pressed', String(i === selected));
      b.onclick = () => {
        selected = i;
        host.pick([...c]);
        for (const [n, other] of [...grid.children].entries())
          other.setAttribute('aria-pressed', String(n === i));
      };
      grid.append(b);
    });
    host.change(copyPalette(colors));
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
        { name: 'Paleta padrão', colors: basePalette },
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
        const row = await window.studio.paletteResource({ action: 'load', slug: slug.value }),
          next = saved().filter(p => p.source !== row.source && p.name !== row.name);
        if (next.length >= 24) throw Error('Use até 24 presets de paleta.');
        next.push(row);
        localStorage.setItem(storageKey, JSON.stringify(next));
        set(row.colors);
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
    edit.oninput = () => {
      const next = copyPalette(colors);
      next[selected] = [1, 3, 5].map(i => parseInt(edit.value.slice(i, i + 2), 16)).concat(next[selected][3]);
      set(next);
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
    operations.append(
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
        status.textContent = 'Preset de paleta salvo.';
      }),
      action('Exportar paleta .gpl', 'file', () => {
        const url = URL.createObjectURL(new Blob([exportGimpPalette(colors)], { type: 'text/plain' })),
          a = el('a');
        a.href = url;
        a.download = 'bedrock-ui-manager-palette.gpl';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        status.textContent = 'GPL guarda RGB; os presets do aplicativo preservam RGBA.';
      }),
      action('Importar paleta .gpl', 'folder', () => {
        const file = el('input');
        file.type = 'file';
        file.accept = '.gpl';
        file.onchange = async () => {
          try {
            const selectedFile = file.files[0];
            if (!selectedFile) return;
            if (selectedFile.size > 65536) throw Error('Paleta maior que 64 KiB.');
            set(parseGimpPalette(await selectedFile.text()));
            count.value = colors.length;
          } catch (error) {
            status.textContent = error.message;
          }
        };
        file.click();
      }),
      action('Extrair cores da imagem', 'picker', () => {
        const next = imagePalette(host.pixels());
        set(next.length ? next : basePalette);
        count.value = colors.length;
      }),
      action('Restaurar paleta', 'rotate', () => {
        set(basePalette);
        count.value = colors.length;
      }),
    );
    d.append(
      section,
      operations,
      el('p', 'A paleta altera as cores disponíveis para desenho; não recolore os pixels existentes.'),
    );
    d.showModal();
  };
  tools.append(
    action('Biblioteca de paletas', 'folder', library),
    action('Opções da paleta', 'settings', configure),
  );
  panel.append(heading, tools, grid, status);
  draw();
  return panel;
}
