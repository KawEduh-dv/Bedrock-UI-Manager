// Liga uma UI do pack a uma tela do jogo na forma da wiki (JSON UI, Best Practices): o arquivo com o nome
// da tela traz só o controle de entrada e um modifications, sem namespace, e o jogo junta isso com a tela
// vanilla. A wiki também pede para não listar esse arquivo em _ui_defs.json. Nada disso foi conferido no
// jogo por este aplicativo: o arquivo gerado, o assistente e o resumo da exportação dizem isso.
import { applyEdits, modify, parse } from 'jsonc-parser';
import { isUiDefinitionFile } from '../export-entries.mjs';
import { parseUI } from './model.js';

export const screenLinkNote = '// Ligação criada pelo Bedrock UI Manager. Ainda não validada no jogo.';
const formatting = { formattingOptions: { insertSpaces: true, tabSize: 2 } };
export const screenOperations = [
  { value: 'insert_front', label: 'No início da lista de controles' },
  { value: 'insert_back', label: 'No fim da lista de controles' },
];
// Telas mais procuradas, com o nome que a pessoa conhece. As outras aparecem pelo nome do arquivo.
const screenNames = {
  'ui/hud_screen.json': 'HUD (durante o jogo)',
  'ui/start_screen.json': 'Tela inicial',
  'ui/pause_screen.json': 'Pausa',
  'ui/inventory_screen.json': 'Inventário',
  'ui/chest_screen.json': 'Baú',
  'ui/chat_screen.json': 'Chat',
  'ui/death_screen.json': 'Tela de morte',
  'ui/server_form.json': 'Formulário do servidor',
};
// Vale também sem base vanilla, quando não há outra lista de arquivos do jogo para conferir.
export const knownScreen = relative => Object.hasOwn(screenNames, relative);
// Sem base vanilla não há lista de telas. Fica a que a wiki documenta.
const documentedScreen = {
  relative: 'ui/hud_screen.json',
  label: screenNames['ui/hud_screen.json'],
  targets: ['root_panel'],
  target: 'root_panel',
};
const object = value => !!value && typeof value === 'object' && !Array.isArray(value);

// Só controle que declara a própria lista de filhos pode receber a UI por array_name controls.
export const screenTargets = data =>
  Object.entries(data || {})
    .filter(([key, value]) => !key.startsWith('$') && Array.isArray(value?.controls))
    .map(([key]) => key.split('@')[0]);

// root_panel é o ponto de entrada que a wiki mostra. Fora dele vale o conteúdo que a própria tela declara.
export function suggestedTarget(data, targets = screenTargets(data)) {
  if (targets.includes('root_panel')) return 'root_panel';
  const declared = Object.values(data || {})
    .map(value => value?.$screen_content)
    .filter(value => typeof value === 'string')
    .map(value => value.split('.').at(-1))
    .find(name => targets.includes(name));
  return declared ?? targets.find(name => /_screen_content$/.test(name)) ?? targets[0];
}

// rows: { relative, data } dos arquivos vanilla.
export function screenChoices(rows = []) {
  const screens = rows
    .filter(({ relative }) => /^ui\/[^/]+_screen(?:_pocket)?\.json$/i.test(relative) || screenNames[relative])
    .map(({ relative, data }) => {
      const targets = screenTargets(data);
      return {
        relative,
        label: screenNames[relative] || relative.slice('ui/'.length).replace(/\.json$/i, ''),
        targets,
        target: suggestedTarget(data, targets),
      };
    })
    .filter(screen => screen.targets.length);
  // Telas conhecidas na ordem da lista, com a da wiki à frente, e o resto em ordem alfabética.
  const known = Object.keys(screenNames),
    rank = row => (known.includes(row.relative) ? known.indexOf(row.relative) : known.length);
  screens.sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label));
  return screens.length ? screens : [documentedScreen];
}

// Definições das UIs do próprio pack. Arquivo com caminho vanilla sobrescreve a tela, não é UI nova.
export function packControls(rows = [], vanillaPaths = new Set()) {
  const controls = [];
  for (const { relative, text } of rows) {
    if (!isUiDefinitionFile(relative) || vanillaPaths.has(relative)) continue;
    const { data, issues } = parseUI(text);
    if (issues.length || typeof data?.namespace !== 'string') continue;
    for (const [key, value] of Object.entries(data))
      if (key !== 'namespace' && !key.startsWith('$') && object(value))
        controls.push({ namespace: data.namespace, control: key.split('@')[0], relative });
  }
  return controls;
}

const linkKey = ({ namespace, control }) => namespace + '_' + control + '@' + namespace + '.' + control;
const modification = (link, entry) => ({ array_name: 'controls', operation: link.operation, value: [entry] });

// Texto do arquivo da tela depois da ligação. Arquivo que já existe só recebe o trecho novo, então
// comentários, formatação e modifications de outras ligações continuam como estavam.
export function linkedScreenText(text, link) {
  const entry = { [linkKey(link)]: {} };
  if (text === null || text === undefined)
    return (
      screenLinkNote +
      '\n' +
      JSON.stringify({ [link.target]: { modifications: [modification(link, entry)] } }, null, 2) +
      '\n'
    );
  const bom = text.startsWith('﻿') ? '﻿' : '',
    body = text.slice(bom.length),
    errors = [],
    data = parse(body, errors, { allowTrailingComma: true, disallowComments: false });
  if (errors.length || !object(data))
    throw Error('Corrija o JSON do arquivo da tela antes de ligar a UI: ' + link.relative);
  const key = Object.keys(data).find(name => name.split('@')[0] === link.target) ?? link.target,
    own = data[key];
  if ((own !== undefined && !object(own)) || (own?.modifications && !Array.isArray(own.modifications)))
    throw Error('Corrija o JSON do arquivo da tela antes de ligar a UI: ' + link.relative);
  if (JSON.stringify(own ?? {}).includes(JSON.stringify(linkKey(link)))) return text;
  // Se o pack redefine a lista de filhos, modifications não teria o que alterar nela: a UI entra na lista.
  const edits = Array.isArray(own?.controls)
      ? modify(body, [key, 'controls', link.operation === 'insert_front' ? 0 : own.controls.length], entry, {
          ...formatting,
          isArrayInsertion: true,
        })
      : Array.isArray(own?.modifications)
        ? modify(body, [key, 'modifications', own.modifications.length], modification(link, entry), {
            ...formatting,
            isArrayInsertion: true,
          })
        : modify(body, [key, 'modifications'], [modification(link, entry)], formatting),
    next = applyEdits(body, edits);
  return bom + (next.includes(screenLinkNote) ? '' : screenLinkNote + '\n') + next;
}

// O que o resumo da exportação diz sobre o caminho até o jogo. rows: { relative, text } do pack.
export function screenLinkNotes(rows = [], vanillaPaths = new Set()) {
  const namespaces = [...new Set(packControls(rows, vanillaPaths).map(row => row.namespace))];
  if (!namespaces.length) return [];
  const links = rows.filter(({ relative, text }) => {
    if (!isUiDefinitionFile(relative)) return false;
    const { data, issues } = parseUI(text);
    return (
      !issues.length &&
      (vanillaPaths.has(relative) || typeof data?.namespace !== 'string') &&
      namespaces.some(namespace => text.includes('@' + namespace + '.'))
    );
  });
  return links.length
    ? links.map(row => 'Ligação com tela do jogo ainda não validada no jogo: ' + row.relative)
    : [
        'Nenhuma tela do jogo abre a UI deste pack. Para ela aparecer no jogo, use Ligar a uma tela do jogo, no menu Arquivo.',
      ];
}
