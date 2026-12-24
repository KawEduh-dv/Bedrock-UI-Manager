// Conteúdo de um pack novo. A tela de Novo pack usa os nomes para mostrar o destino antes de criar, e o
// processo principal usa os arquivos para gravar.
import { packManifest } from './export-entries.mjs';

const json = data => JSON.stringify(data, null, 2) + '\n';
// Nome de pasta que o Windows aceita, com os acentos e espaços que a pessoa escreveu.
export function packFolderName(name) {
  const value = String(name)
    .replace(/[^\p{L}\p{N}_ -]/gu, '_')
    .trim()
    .slice(0, 70)
    .trim();
  return !value || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(value) ? 'meu_pack' : value;
}
// Nome do arquivo e namespace da UI: letras minúsculas sem acento, números e sublinhado.
export function uiName(name) {
  const value = String(name)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  return !value ? 'minha_tela' : /^\d/.test(value) ? 'ui_' + value : value;
}
export function newPackFiles({ name, description, ui, tool }) {
  const screen = uiName(ui),
    relative = 'ui/' + screen + '.json';
  return [
    {
      relative: 'manifest.json',
      text: json(
        packManifest({
          name: name.trim(),
          description: description?.trim() || 'Interface criada no Bedrock UI Manager',
          tool,
        }),
      ),
    },
    { relative: 'ui/_ui_defs.json', text: json({ ui_defs: [relative] }) },
    {
      relative,
      text: json({ namespace: screen, main: { type: 'panel', size: [320, 200], controls: [] } }),
    },
  ];
}
