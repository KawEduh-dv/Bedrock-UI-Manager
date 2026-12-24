// Ligação de uma UI do pack com uma tela do jogo, na forma da wiki.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'jsonc-parser';
import { InterfaceLanguage } from '../src/i18n.js';
import {
  linkedScreenText,
  packControls,
  screenChoices,
  screenLinkNote,
  screenLinkNotes,
  screenTargets,
  suggestedTarget,
} from '../src/screen-link.js';

const link = {
    namespace: 'minha_tela',
    control: 'main',
    relative: 'ui/hud_screen.json',
    target: 'root_panel',
    operation: 'insert_front',
  },
  jsonc = text => parse(text, [], { allowTrailingComma: true, disallowComments: false }),
  english = value => InterfaceLanguage.prototype.t.call({ locale: 'en-US' }, value);

test('arquivo novo sai na forma da wiki, sem namespace e marcado como não validado', () => {
  const text = linkedScreenText(null, link);
  assert(text.startsWith(screenLinkNote + '\n'));
  assert.match(screenLinkNote, /Ainda não validada no jogo/);
  assert.deepEqual(jsonc(text), {
    root_panel: {
      modifications: [
        {
          array_name: 'controls',
          operation: 'insert_front',
          value: [{ 'minha_tela_main@minha_tela.main': {} }],
        },
      ],
    },
  });
});

test('fim da lista usa insert_back', () => {
  const data = jsonc(linkedScreenText(null, { ...link, operation: 'insert_back' }));
  assert.equal(data.root_panel.modifications[0].operation, 'insert_back');
});

test('arquivo existente só recebe o trecho novo e mantém comentários e outras ligações', () => {
  const before = `// comentario da pessoa
{
  "root_panel": {
    "modifications": [
      { "array_name": "controls", "operation": "insert_back", "value": [ { "a@b.c": {} } ] }
    ]
  },
  "outro": { "alpha": 0.5 }
}
`,
    after = linkedScreenText(before, link),
    data = jsonc(after);
  assert(after.includes('// comentario da pessoa'));
  assert(after.startsWith(screenLinkNote + '\n'));
  assert.equal(data.root_panel.modifications.length, 2);
  assert.deepEqual(data.root_panel.modifications[0].value, [{ 'a@b.c': {} }]);
  assert.deepEqual(data.outro, { alpha: 0.5 });
});

test('controle novo no arquivo existente ganha modifications sem mexer no resto', () => {
  const data = jsonc(linkedScreenText('{ "hud_content": { "alpha": 1 } }', link));
  assert.deepEqual(data.hud_content, { alpha: 1 });
  assert.equal(data.root_panel.modifications.length, 1);
});

test('controle com herança no nome é o mesmo controle', () => {
  const data = jsonc(linkedScreenText('{ "root_panel@hud.base": { "modifications": [] } }', link));
  assert.equal(data['root_panel@hud.base'].modifications.length, 1);
  assert.equal(data.root_panel, undefined);
});

test('pack que redefine a lista de filhos recebe a UI nessa lista', () => {
  const front = jsonc(
      linkedScreenText('{ "root_panel": { "type": "panel", "controls": [ { "a@b.c": {} } ] } }', link),
    ),
    back = jsonc(
      linkedScreenText('{ "root_panel": { "controls": [ { "a@b.c": {} } ] } }', {
        ...link,
        operation: 'insert_back',
      }),
    );
  assert.deepEqual(front.root_panel.controls, [{ 'minha_tela_main@minha_tela.main': {} }, { 'a@b.c': {} }]);
  assert.equal(front.root_panel.modifications, undefined);
  assert.deepEqual(back.root_panel.controls, [{ 'a@b.c': {} }, { 'minha_tela_main@minha_tela.main': {} }]);
});

test('ligar de novo não repete nada', () => {
  const once = linkedScreenText(null, link);
  assert.equal(linkedScreenText(once, link), once);
});

test('BOM continua no começo do arquivo', () => {
  const text = linkedScreenText('﻿{ "outro": {} }', link);
  assert(text.startsWith('﻿' + screenLinkNote));
  assert(jsonc(text.slice(1)).root_panel);
});

test('JSON quebrado no arquivo da tela é recusado com o nome do arquivo', () => {
  assert.throws(() => linkedScreenText('{ "root_panel": ', link), /ui\/hud_screen\.json/);
  assert.throws(() => linkedScreenText('[]', link), /Corrija o JSON/);
});

test('destino que não é controle é recusado com explicação, sem trocar o valor que está lá', () => {
  const message = /Corrija o JSON do arquivo da tela antes de ligar a UI: ui\/hud_screen\.json/;
  assert.throws(() => linkedScreenText('{ "root_panel": 5 }', link), message);
  assert.throws(() => linkedScreenText('{ "root_panel": { "modifications": 5 } }', link), message);
});

test('só controle com lista própria de filhos serve de destino', () => {
  assert.deepEqual(
    screenTargets({
      namespace: 'x',
      $var: { controls: [] },
      sem_lista: { type: 'label' },
      'com_heranca@a.b': { controls: [] },
      painel: { controls: [{}] },
    }),
    ['com_heranca', 'painel'],
  );
});

test('destino sugerido: root_panel, depois o conteúdo que a própria tela declara', () => {
  assert.equal(
    suggestedTarget({ hud_content: { controls: [] }, root_panel: { controls: [] } }),
    'root_panel',
  );
  assert.equal(
    suggestedTarget({
      namespace: 'start',
      'start_screen@common.base_screen': { $screen_content: 'start.conteudo' },
      lista: { controls: [] },
      conteudo: { controls: [] },
    }),
    'conteudo',
  );
  assert.equal(
    suggestedTarget({ a: { controls: [] }, pause_screen_content: { controls: [] } }),
    'pause_screen_content',
  );
  assert.equal(suggestedTarget({ a: { controls: [] }, b: { controls: [] } }), 'a');
});

test('telas conhecidas vêm primeiro, com o nome que a pessoa conhece', () => {
  const data = { root_panel: { controls: [] } },
    screens = screenChoices([
      { relative: 'ui/zebra_screen.json', data },
      { relative: 'ui/hud_screen.json', data },
      { relative: 'ui/sem_filhos_screen.json', data: { a: { type: 'label' } } },
      { relative: 'ui/ui_common.json', data },
      { relative: 'ui/server_form.json', data },
    ]);
  assert.deepEqual(
    screens.map(row => row.relative),
    ['ui/hud_screen.json', 'ui/server_form.json', 'ui/zebra_screen.json'],
  );
  assert.equal(screens[0].label, 'HUD (durante o jogo)');
  assert.equal(screens[2].label, 'zebra_screen');
});

test('sem base vanilla fica a tela que a wiki documenta', () => {
  assert.deepEqual(
    screenChoices([]).map(row => [row.relative, row.target]),
    [['ui/hud_screen.json', 'root_panel']],
  );
});

const samples = process.env.BEDROCK_SAMPLES_UI;
test('nos samples oficiais cada tela listada tem destino que existe', { skip: !samples }, async () => {
  const names = (await fs.readdir(samples)).filter(name => /\.json$/.test(name)),
    rows = await Promise.all(
      names.map(async name => ({
        relative: 'ui/' + name,
        data: jsonc(await fs.readFile(path.join(samples, name), 'utf8')),
      })),
    ),
    screens = screenChoices(rows),
    pick = relative => screens.find(row => row.relative === relative)?.target;
  assert(screens.length > 50, 'lista de telas: ' + screens.length);
  for (const screen of screens) assert(screen.targets.includes(screen.target), screen.relative);
  assert.equal(pick('ui/hud_screen.json'), 'root_panel');
  assert.equal(pick('ui/pause_screen.json'), 'pause_screen_content');
  assert.equal(pick('ui/start_screen.json'), 'start_screen_content');
  assert.equal(pick('ui/chat_screen.json'), 'chat_screen_content');
});

const rows = {
  ui: { relative: 'ui/minha_tela.json', text: '{"namespace":"minha_tela","main":{"type":"panel"},"$x":{}}' },
  support: { relative: 'ui/_ui_defs.json', text: '{"ui_defs":["ui/minha_tela.json"]}' },
  link: { relative: 'ui/hud_screen.json', text: linkedScreenText(null, link) },
};

test('UIs do pack não contam arquivo que sobrescreve tela nem arquivo de apoio', () => {
  assert.deepEqual(
    packControls(
      [
        rows.ui,
        rows.support,
        { relative: 'ui/pause_screen.json', text: '{"namespace":"pause","x":{}}' },
        { relative: 'textures/ui/a.json', text: '{"namespace":"z","x":{}}' },
        { relative: 'ui/quebrado.json', text: '{ "namespace": ' },
      ],
      new Set(['ui/pause_screen.json']),
    ),
    [{ namespace: 'minha_tela', control: 'main', relative: 'ui/minha_tela.json' }],
  );
});

test('resumo avisa quando nenhuma tela abre a UI do pack', () => {
  const [note] = screenLinkNotes([rows.ui, rows.support]);
  assert.match(note, /Nenhuma tela do jogo abre a UI deste pack/);
  assert.match(note, /Ligar a uma tela do jogo/);
});

test('resumo lembra que a ligação não foi validada no jogo', () => {
  assert.deepEqual(screenLinkNotes([rows.ui, rows.support, rows.link], new Set(['ui/hud_screen.json'])), [
    'Ligação com tela do jogo ainda não validada no jogo: ui/hud_screen.json',
  ]);
  assert.equal(screenLinkNotes([rows.ui, rows.link]).length, 1, 'sem base vanilla também reconhece');
});

test('pack que só ajusta tela vanilla não recebe aviso sobre UI nova', () => {
  assert.deepEqual(
    screenLinkNotes([{ relative: 'ui/hud_screen.json', text: '{"root_panel":{"alpha":1}}' }]),
    [],
  );
});

test('textos da ligação têm versão em inglês', () => {
  for (const [portuguese, translated] of [
    ['Ligar a uma tela do jogo', 'Link to a game screen'],
    ['Ligar à tela', 'Link to screen'],
    ['Tela do jogo', 'Game screen'],
    ['Controle da tela', 'Screen control'],
    ['No início da lista de controles', 'At the start of the control list'],
    ['HUD (durante o jogo)', 'HUD (during play)'],
    [
      'Ligação com tela do jogo ainda não validada no jogo: ui/hud_screen.json',
      'Link to a game screen not validated in the game yet: ui/hud_screen.json',
    ],
    [
      'UI ligada à tela em ui/hud_screen.json. Ligação ainda não validada no jogo: exporte o pack e confira a tela no Minecraft.',
      'UI linked to the screen in ui/hud_screen.json. Link not validated in the game yet: export the pack and check the screen in Minecraft.',
    ],
    [
      'Nenhuma tela do jogo abre a UI deste pack. Para ela aparecer no jogo, use Ligar a uma tela do jogo, no menu Arquivo.',
      'No game screen opens the UI of this pack. For it to appear in the game, use Link to a game screen in the File menu.',
    ],
    [
      'Corrija o JSON do arquivo da tela antes de ligar a UI: ui/hud_screen.json',
      'Fix the JSON of the screen file before linking the UI: ui/hud_screen.json',
    ],
  ])
    assert.equal(english(portuguese), translated);
});
