import { commandIcon } from './workspace-chrome.js';
import { readableError } from './texture-failure.js';
import localeLabels from './i18n/locales.json' with { type: 'json' };
import { localeForLanguage } from './i18n/runtime.js';
import { createControlSettings, resetEditorControls } from './editor-controls.js';
const interfaceLanguages = Object.keys(localeLabels);
export const settingDefaults = {
  language: 'auto',
  theme: 'dark',
  motion: 'system',
  transitionMs: 140,
  editorFont: 13,
  indent: 2,
  automaticCompletion: true,
  lint: true,
  guides: true,
  guideSensitivity: 5,
  showGuides: true,
  structureGuides: true,
  layerInvertX: true,
  layerInvertY: true,
  preload: true,
  quality: 'auto',
  previewSound: true,
  autoSave: true,
  autoSaveFiles: false,
  autoSaveInterval: 30,
};
export function normalizeSettings(stored = {}) {
  const result = { ...settingDefaults };
  for (const [key, base] of Object.entries(settingDefaults)) {
    if (typeof base === 'boolean' && typeof stored[key] === 'boolean') result[key] = stored[key];
    else if (typeof base === 'number' && Number.isFinite(Number(stored[key])))
      result[key] = Number(stored[key]);
  }
  for (const [key, choices] of Object.entries({
    language: ['auto', ...interfaceLanguages],
    theme: ['dark', 'light'],
    quality: ['auto', 'pixel', 'high'],
    motion: ['system', 'on', 'reduced', 'off'],
  }))
    if (choices.includes(stored[key])) result[key] = stored[key];
  result.autoSaveInterval = Math.max(5, Math.min(300, Math.round(result.autoSaveInterval)));
  result.editorFont = Math.max(10, Math.min(24, result.editorFont));
  result.indent = [2, 4].includes(result.indent) ? result.indent : 2;
  result.guideSensitivity = Math.max(1, Math.min(12, result.guideSensitivity));
  result.transitionMs = Math.max(0, Math.min(240, result.transitionMs));
  return result;
}
export function readSettings(storage = globalThis.localStorage) {
  let stored = {};
  try {
    stored = JSON.parse(storage.getItem('bedrock-settings-v2')) || {};
  } catch {}
  return normalizeSettings(stored);
}
export function appLocale(settings, languages = globalThis.navigator?.languages || ['en']) {
  return localeForLanguage(settings.language, languages, localeLabels);
}
export class Settings {
  constructor(host) {
    this.host = host;
    this.values = readSettings();
    this.listeners = new Set();
  }
  set(key, value) {
    if (!(key in settingDefaults)) return;
    this.values = normalizeSettings({ ...this.values, [key]: value });
    localStorage.setItem('bedrock-settings-v2', JSON.stringify(this.values));
    for (const listener of this.listeners) listener(this.values, key);
  }
  reset() {
    resetEditorControls();
    this.values = normalizeSettings();
    localStorage.setItem('bedrock-settings-v2', JSON.stringify(this.values));
    for (const listener of this.listeners) listener(this.values, 'reset');
  }
  open() {
    const dialog = document.createElement('dialog');
    dialog.className = 'studio-tool settings-dialog';
    dialog.setAttribute('aria-label', 'Configurações');
    const heading = document.createElement('h2');
    heading.textContent = 'Configurações';
    dialog.append(heading);
    const groups = [
      [
        'Salvamento automático',
        [
          ['autoSave', 'Recuperação automática de rascunhos', 'checkbox'],
          ['autoSaveFiles', 'Salvar arquivos editáveis automaticamente', 'checkbox'],
          ['autoSaveInterval', 'Intervalo de salvamento dos arquivos (s)', 'number'],
        ],
      ],
      [
        'Geral',
        [
          ['language', 'Idioma do aplicativo', ['auto', ...interfaceLanguages]],
          ['theme', 'Tema', ['dark', 'light']],
          ['motion', 'Animações da interface', ['system', 'on', 'reduced', 'off']],
          ['transitionMs', 'Duração das transições (ms)', 'number'],
        ],
      ],
      [
        'Editor JSON',
        [
          ['editorFont', 'Tamanho da fonte do código', 'number'],
          ['indent', 'Espaços por Tab', [2, 4]],
          ['automaticCompletion', 'Sugestões automáticas de propriedades', 'checkbox'],
          ['lint', 'Erros e avisos no código', 'checkbox'],
        ],
      ],
      [
        'Editor visual',
        [
          ['guides', 'Alinhamento inteligente', 'checkbox'],
          ['showGuides', 'Mostrar guias', 'checkbox'],
          ['structureGuides', 'Contornos dos controles sem visual', 'checkbox'],
          ['guideSensitivity', 'Sensibilidade em pixels', 'number'],
        ],
      ],
      [
        'Prévia e desempenho',
        [
          ['preload', 'Preparar dependências e estados ao abrir', 'checkbox'],
          ['quality', 'Qualidade do preview', ['auto', 'pixel', 'high']],
          ['previewSound', 'Sons vanilla na prévia', 'checkbox'],
        ],
      ],
    ];
    for (const [title, fields] of groups) {
      const section = document.createElement('fieldset'),
        legend = document.createElement('legend');
      legend.textContent = title;
      section.append(legend);
      for (const [key, label, type] of fields) {
        const wrap = document.createElement('label'),
          text = document.createElement('span'),
          input = document.createElement(Array.isArray(type) ? 'select' : 'input');
        wrap.className = 'field';
        text.textContent = label;
        input.setAttribute('aria-label', label);
        if (Array.isArray(type)) {
          for (const value of type)
            input.append(
              new Option(
                {
                  system: 'Preferência do sistema',
                  on: 'Ativadas',
                  reduced: 'Reduzidas',
                  off: 'Desativadas',
                  auto: 'Detectar automaticamente',
                  dark: 'Escuro',
                  light: 'Claro',
                  ...localeLabels,
                  pixel: 'Pixel Perfect',
                  high: 'Alta qualidade',
                }[value] || String(value),
                value,
              ),
            );
          input.value = String(this.values[key]);
        } else {
          input.type = type;
          if (type === 'checkbox') input.checked = this.values[key];
          else {
            input.value = this.values[key];
            input.min =
              key === 'autoSaveInterval' ? 5 : key === 'editorFont' ? 10 : key === 'transitionMs' ? 0 : 1;
            input.max =
              key === 'autoSaveInterval'
                ? 300
                : key === 'editorFont'
                  ? 24
                  : key === 'transitionMs'
                    ? 240
                    : 12;
          }
        }
        input.onchange = () => {
          const value =
            type === 'checkbox'
              ? input.checked
              : type === 'number' || key === 'indent'
                ? Number(input.value)
                : input.value;
          this.set(key, value);
        };
        wrap.append(text, input);
        section.append(wrap);
      }
      dialog.append(section);
    }
    dialog.append(createControlSettings());
    if (this.host?.externalEditor) dialog.append(this.externalEditorField());
    const maintenance = document.createElement('fieldset'),
      legend = document.createElement('legend'),
      actions = document.createElement('div'),
      status = document.createElement('p');
    legend.textContent = 'Manutenção';
    actions.className = 'settings-maintenance-actions';
    status.setAttribute('role', 'status');
    maintenance.append(legend, actions, status);
    for (const [label, icon, description, run, browse] of [
      [
        'Limpar cache de imagens e navegador',
        'refresh',
        'As imagens serão carregadas novamente. Packs, Samples, arquivos importados, rascunhos e histórico de Undo serão preservados.',
        async () => {
          await this.host?.clearCache?.();
        },
      ],
      [
        'Restaurar preferências e layout',
        'settings',
        'Restaura idioma, tema, editor, opções e layout padrão. Projetos, fontes de recursos, recentes, rascunhos, paletas e histórico de Undo serão preservados.',
        async () => {
          this.reset();
          await this.host?.resetLayout?.();
        },
      ],
      ...(this.host?.importedCopies
        ? [
            [
              'Limpar cópias de packs importados',
              'trash',
              this.host.importedCopies.describe,
              this.host.importedCopies.clean,
              this.host.importedCopies.browse,
            ],
          ]
        : []),
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.title = label;
      b.setAttribute('aria-label', label);
      b.append(commandIcon(icon));
      b.onclick = async () => {
        const confirmation = document.createElement('section'),
          text = document.createElement('p'),
          apply = document.createElement('button'),
          cancel = document.createElement('button');
        confirmation.className = 'settings-maintenance-confirm';
        try {
          text.textContent = typeof description === 'function' ? await description() : description;
        } catch (error) {
          status.textContent = String(error.message || error);
          return;
        }
        apply.textContent = 'Confirmar';
        cancel.textContent = 'Cancelar';
        cancel.onclick = () => confirmation.remove();
        apply.onclick = async () => {
          apply.disabled = true;
          cancel.disabled = true;
          status.textContent = 'Aplicando…';
          try {
            await run();
            status.textContent = 'Concluído.';
            if (icon === 'settings') {
              dialog.close();
              dialog.remove();
              this.open();
            }
          } catch (error) {
            status.textContent = String(error.message || error);
          } finally {
            confirmation.remove();
          }
        };
        confirmation.append(text, apply, cancel);
        if (browse) {
          const folder = document.createElement('button');
          folder.textContent = 'Abrir pasta';
          folder.onclick = () =>
            Promise.resolve()
              .then(browse)
              .catch(error => (status.textContent = String(error.message || error)));
          confirmation.append(folder);
        }
        maintenance.querySelector('.settings-maintenance-confirm')?.remove();
        maintenance.append(confirmation);
      };
      actions.append(b);
    }
    dialog.append(maintenance);
    const fonts = document.createElement('fieldset'),
      fontsLegend = document.createElement('legend'),
      openFonts = document.createElement('button');
    fontsLegend.textContent = 'Fontes do jogo';
    openFonts.type = 'button';
    openFonts.textContent = 'Gerenciar fontes do jogo';
    openFonts.onclick = () => this.host?.fonts?.();
    fonts.append(fontsLegend, openFonts);
    dialog.append(fonts);
    const about = document.createElement('fieldset'),
      aboutLegend = document.createElement('legend'),
      openNotices = document.createElement('button');
    aboutLegend.textContent = 'Sobre';
    openNotices.type = 'button';
    openNotices.textContent = 'Licenças de terceiros';
    openNotices.onclick = () => this.host?.notices?.();
    about.append(aboutLegend, openNotices);
    dialog.append(about);
    const note = document.createElement('p');
    note.textContent =
      'Idioma do aplicativo e idioma dos textos do pack são configurações independentes. Preferências ficam salvas neste computador. Rascunhos são cópias locais de recuperação. Salvar arquivos automaticamente exige ativar a opção; só grava documentos válidos e editáveis já salvos, sem substituir alterações externas.';
    const close = document.createElement('button');
    close.textContent = 'Fechar';
    close.onclick = () => {
      dialog.close();
      dialog.remove();
    };
    dialog.append(note, close);
    document.body.append(dialog);
    dialog.showModal();
    return dialog;
  }
  externalEditorField() {
    const { status, choose } = this.host.externalEditor,
      section = document.createElement('fieldset'),
      legend = document.createElement('legend'),
      current = document.createElement('p'),
      change = document.createElement('button'),
      show = editor => {
        current.textContent =
          editor?.label ??
          'Nenhum editor escolhido. O app pergunta na primeira vez que você abrir uma imagem.';
        current.title = editor?.file ?? '';
        current.toggleAttribute('data-user-content', !!editor);
      };
    legend.textContent = 'Editor externo de imagens';
    current.setAttribute('role', 'status');
    change.type = 'button';
    change.title = 'Trocar editor externo';
    change.setAttribute('aria-label', 'Trocar editor externo');
    change.append(commandIcon('external'));
    change.onclick = async () => {
      try {
        const editor = await choose();
        if (editor) show(editor);
      } catch (error) {
        current.textContent = readableError(error);
      }
    };
    section.append(legend, current, change);
    show(null);
    void status().then(show, () => {});
    return section;
  }
}
