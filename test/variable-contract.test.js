import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Document, Registry, rootCandidates } from '../src/model.js';
import { layout } from '../src/layout.js';
import { CrossDocumentHistory, VariableIndex } from '../src/variable-index.js';
import { vanillaBase } from './environment.js';

const vanillaRoot = await vanillaBase();

const samplesRoot = vanillaRoot ? path.join(vanillaRoot, 'ui') : '';
const skip = fs.existsSync(samplesRoot)
  ? false
  : 'bloqueado pelo ambiente: defina STUDIO_SAMPLES com a pasta bedrock-samples';
const file = (name, data, extra = {}) => {
  const document = new Document({ name, text: JSON.stringify(data, null, 2) });
  return { document, data: document.data, path: name, name, role: 'project', text: document.text, ...extra };
};
const indexOf = sources => {
  const registry = new Registry(),
    index = new VariableIndex();
  registry.set(sources.map(source => source.data));
  index.set(sources, registry);
  return { registry, index };
};
const declared = (index, name, key) =>
  index.declarations.find(row => row.name === name && (!key || row.path.join('/').includes(key)));
const texts = (data, registry, root = 'main') =>
  layout(data, root, registry, 320, 180)
    .items.filter(node => node.value.type === 'label')
    .map(node => node.value.text);
const apply = (index, row, next) => {
  const history = new CrossDocumentHistory(),
    changes = index.rename(row, next, source => source.document);
  history.apply(changes);
  return { history, changes };
};
const library = () =>
  file('common.json', {
    namespace: 'common',
    card: {
      type: 'panel',
      '$card_title|default': 'Sem título',
      size: [120, 40],
      controls: [{ title: { type: 'label', text: '$card_title', size: [100, 12] } }],
    },
  });
const screen = () =>
  file('screen.json', {
    namespace: 'screen',
    main: {
      type: 'panel',
      size: ['100%', '100%'],
      controls: [
        { 'card_a@common.card': { '$card_title': 'Cartão A' } },
        { 'card_b@common.card': { '$card_title': 'Cartão B' } },
        { 'card_c@common.card': {} },
      ],
    },
  });

test('BIB-02: renomear o parâmetro do template leva as chaves das instâncias e o texto continua igual', () => {
  const common = library(),
    use = screen(),
    { registry, index } = indexOf([common, use]),
    before = texts(use.data, registry),
    originals = [common.document.text, use.document.text];
  assert.deepEqual(before, ['Cartão A', 'Cartão B', 'Sem título']);
  const { history, changes } = apply(index, declared(index, '$card_title', 'card/'), '$card_heading');
  assert.deepEqual(
    changes.map(row => [row.document.name, row.declarations.length, row.references.length]),
    [
      ['common.json', 1, 1],
      ['screen.json', 2, 0],
    ],
  );
  assert.deepEqual(Object.keys(common.document.data.card).filter(key => key.startsWith('$')), [
    '$card_heading|default',
  ]);
  assert.equal(common.document.data.card.controls[0].title.text, '$card_heading');
  assert.equal(use.document.data.main.controls[0]['card_a@common.card'].$card_heading, 'Cartão A');
  assert.equal(use.document.data.main.controls[1]['card_b@common.card'].$card_heading, 'Cartão B');
  const after = new Registry();
  after.set([common.document.data, use.document.data]);
  assert.deepEqual(texts(use.document.data, after), before);
  assert(history.undo());
  assert.deepEqual([common.document.text, use.document.text], originals);
  assert(history.redo());
  assert.equal(use.document.data.main.controls[1]['card_b@common.card'].$card_heading, 'Cartão B');
});

test('BIB-02: a partir da chave de uma instância o resultado é o mesmo, sem perder comentários', () => {
  const common = library(),
    use = file('screen.json', {});
  use.document.setText(`{
  // Tela com dois cartões
  "namespace": "screen",
  "main": {
    "type": "panel",
    "controls": [
      { "card_a@common.card": { /* principal */ "$card_title": "Cartão A" } },
      { "card_b@common.card": { "$card_title": "Cartão B" } }
    ]
  }
}`);
  use.data = use.document.data;
  use.text = use.document.text;
  const { index } = indexOf([common, use]);
  apply(index, declared(index, '$card_title', 'card_b'), '$card_heading');
  assert(use.document.text.includes('// Tela com dois cartões'));
  assert(use.document.text.includes('/* principal */ "$card_heading": "Cartão A"'));
  assert(common.document.text.includes('"$card_heading|default": "Sem título"'));
});

test('BIB-02: a lista de usos e os diagnósticos contam o parâmetro passado pela instância', () => {
  const common = library(),
    use = screen(),
    { index } = indexOf([common, use]),
    instance = declared(index, '$card_title', 'card_a'),
    template = declared(index, '$card_title', 'card/');
  assert(index.uses(instance).some(row => row.source.path === 'common.json' && row.value === '$card_title'));
  assert.equal(index.uses(template).length, 1);
  assert.equal(index.contract(template).declarations.length, 3);
  assert(!index.diagnostics().some(row => row.message.includes('sem usos') && row.name === '$card_title'));
  assert(index.fallback(instance));
  assert(!index.fallback(template));
});

test('parâmetro sem default no template liga as instâncias pela referência', () => {
  const lib = file('lib.json', { namespace: 'lib', cell: { type: 'label', text: '$caption', size: [10, 10] } }),
    use = file('use.json', {
      namespace: 'use',
      main: {
        type: 'panel',
        controls: [{ 'a@lib.cell': { '$caption': 'A' } }, { 'b@lib.cell': { '$caption': 'B' } }],
      },
    }),
    { index } = indexOf([lib, use]);
  assert(!index.diagnostics().some(row => row.message.includes('sem usos') && row.name === '$caption'));
  apply(index, declared(index, '$caption', 'a@'), '$label');
  assert.equal(lib.document.data.cell.text, '$label');
  assert.equal(use.document.data.main.controls[1]['b@lib.cell'].$label, 'B');
});

test('cadeia de herança, filho que herda e controle pai entram no mesmo contrato', () => {
  const lib = file('lib.json', {
      namespace: 'lib',
      text_label: { type: 'label', text: '$value', '$value|default': 'padrão', size: [40, 10] },
      box: { type: 'panel', '$value|default': 'caixa', controls: [{ 'inner@lib.text_label': {} }] },
      'fancy@lib.box': { '$value': 'especial' },
    }),
    use = file('use.json', {
      namespace: 'use',
      main: {
        type: 'panel',
        '$value': 'do pai',
        controls: [{ 'first@lib.box': {} }, { 'second@lib.fancy': { '$value': 'da instância' } }],
      },
      other: { type: 'panel', controls: [{ 'solo@lib.text_label': { '$value': 'solo' } }] },
    }),
    { registry, index } = indexOf([lib, use]),
    before = [texts(use.data, registry), texts(use.data, registry, 'other')];
  assert.deepEqual(before, [['do pai', 'da instância'], ['solo']]);
  const { changes } = apply(index, declared(index, '$value', 'text_label'), '$content');
  assert.equal(changes.flatMap(row => row.declarations).length, 6);
  const after = new Registry();
  after.set([lib.document.data, use.document.data]);
  assert.deepEqual([texts(use.document.data, after), texts(use.document.data, after, 'other')], before);
  assert(!lib.document.text.includes('$value'));
  assert(!use.document.text.includes('$value'));
});

test('valor próprio de um filho esconde o de fora e fica de fora da renomeação', () => {
  const data = file('a.json', {
      namespace: 'a',
      main: {
        type: 'panel',
        '$value': 'de fora',
        controls: [
          { open: { type: 'label', text: '$value' } },
          { closed: { type: 'label', '$value': 'próprio', text: '$value' } },
          { 'made@a.fixed': {} },
        ],
      },
      fixed: { type: 'label', '$value': 'do template', text: '$value' },
    }),
    { index } = indexOf([data]);
  apply(index, declared(index, '$value', 'main/$value'), '$changed');
  const [open, closed, made] = data.document.data.main.controls;
  assert.equal(open.open.text, '$changed');
  assert.equal(closed.closed.$value, 'próprio');
  assert.equal(closed.closed.text, '$value');
  assert.deepEqual(made, { 'made@a.fixed': {} });
  assert.equal(data.document.data.fixed.$value, 'do template');
});

test('a instância substitui o valor escrito no template, então os dois mudam juntos', () => {
  const data = file('a.json', {
      namespace: 'a',
      fixed: { type: 'label', '$value': 'do template', text: '$value' },
      main: { type: 'panel', controls: [{ 'made@a.fixed': { '$value': 'da instância' } }] },
    }),
    { index } = indexOf([data]);
  apply(index, declared(index, '$value', 'made'), '$changed');
  assert.equal(data.document.data.fixed.$changed, 'do template');
  assert.equal(data.document.data.fixed.text, '$changed');
  assert.equal(data.document.data.main.controls[0]['made@a.fixed'].$changed, 'da instância');
});

test('grid, factory e chave pai/filho também ligam a variável', () => {
  const sources = () => {
    const data = file('a.json', {
        namespace: 'a',
        cell: { type: 'label', text: '$title' },
        row: { type: 'label', text: '$title' },
        named: { type: 'label', text: '$title' },
        button: {
          type: 'panel',
          '$title|default': 'botão',
          controls: [{ caption: { type: 'label', text: '$title' } }],
        },
        list: { type: 'grid', '$title': 'grade', grid_item_template: 'a.cell' },
        rows: { type: 'stack_panel', '$title': 'linhas', factory: { name: 'f', control_ids: { row: '@a.row' } } },
        single: { type: 'stack_panel', '$title': 'um', factory: { name: 'g', control_name: 'a.named' } },
        menu: { type: 'panel', controls: [{ 'first@a.button': {} }] },
      }),
      pack = file('pack.json', { namespace: 'a', 'menu/first': { '$title': 'no pack' } });
    return { data, pack, index: indexOf([data, pack]).index };
  };
  const renamed = key => {
    const set = sources(),
      { changes } = apply(set.index, declared(set.index, '$title', key), '$name');
    return { ...set, changes, data: set.data.document.data, pack: set.pack.document.data };
  };
  let result = renamed('list');
  assert.equal(result.data.cell.text, '$name');
  assert.equal(result.data.row.text, '$title');
  result = renamed('rows');
  assert.equal(result.data.row.text, '$name');
  assert.equal(result.data.cell.text, '$title');
  result = renamed('single');
  assert.equal(result.data.named.text, '$name');
  result = renamed('button');
  assert.equal(result.data.button.controls[0].caption.text, '$name');
  assert.equal(result.pack['menu/first'].$name, 'no pack');
  assert.deepEqual(result.changes.map(row => row.document.name), ['a.json', 'pack.json']);
  result = renamed('menu/first');
  assert.equal(Object.keys(result.data.button).find(key => key.startsWith('$')), '$name|default');
});

test('BIB-02: origem somente leitura recusa a renomeação inteira e não abre nenhum arquivo', () => {
  const vanilla = file('common.json', library().data && JSON.parse(library().text), { role: 'vanilla' }),
    use = screen(),
    { index } = indexOf([vanilla, use]),
    before = [vanilla.document.text, use.document.text];
  let opened = 0;
  for (const row of [declared(index, '$card_title', 'card_a'), declared(index, '$card_title', 'card/')])
    assert.throws(
      () =>
        index.rename(row, '$changed', source => {
          opened++;
          return source.document;
        }),
      /somente leitura.* · common\.json/,
    );
  assert.equal(opened, 0);
  assert.deepEqual([vanilla.document.text, use.document.text], before);
  const reference = file('common.json', JSON.parse(library().text), { role: 'extra' }),
    locked = file('common.json', JSON.parse(library().text));
  locked.document.readOnly = true;
  for (const source of [reference, locked]) {
    const { index } = indexOf([source, screen()]);
    assert.throws(
      () => index.rename(declared(index, '$card_title', 'card_a'), '$changed', row => row.document),
      /somente leitura/,
    );
  }
});

test('nome já usado em qualquer ponta do contrato é recusado antes de gravar', () => {
  const common = library(),
    use = file('screen.json', {
      namespace: 'screen',
      main: { type: 'panel', controls: [{ 'a@common.card': { '$card_title': 'A', '$outra': 1 } }] },
    }),
    { index } = indexOf([common, use]),
    before = use.document.text;
  assert.throws(
    () => index.rename(declared(index, '$card_title', 'card/'), '$outra', row => row.document),
    /Já existe/,
  );
  assert.equal(use.document.text, before);
});

test('parâmetro que também é global fica recusado, com a global ou com a instância como ponto de partida', () => {
  const globals = file('ui/_global_variables.json', { '$surface': 'textures/base' }),
    screen = file('ui/a.json', {
      namespace: 'a',
      cell: { type: 'image', texture: '$surface' },
      main: { type: 'panel', controls: [{ 'one@a.cell': { '$surface': 'textures/own' } }, { 'two@a.cell': {} }] },
    }),
    { index } = indexOf([globals, screen]);
  for (const row of [
    index.declarations.find(row => row.global),
    index.declarations.find(row => !row.global),
  ])
    assert.throws(() => index.rename(row, '$changed', source => source.document), /variável global/);
});

test('duas camadas da mesma definição e herança por variável entram no contrato', () => {
  const lower = file('lower.json', {
      namespace: 'a',
      card: { type: 'label', '$value|default': 'de baixo', text: '$value' },
    }),
    upper = file('upper.json', { namespace: 'a', card: { '$value|default': 'de cima' } }),
    use = file('use.json', {
      namespace: 'use',
      main: {
        type: 'panel',
        '$kind': 'a.card',
        controls: [{ 'item@$kind': { '$value': 'dinâmico' } }],
      },
    }),
    { index } = indexOf([upper, lower, use]);
  apply(index, declared(index, '$value', 'item@'), '$content');
  assert.equal(lower.document.data.card.text, '$content');
  assert(Object.hasOwn(lower.document.data.card, '$content|default'));
  assert(Object.hasOwn(upper.document.data.card, '$content|default'));
  assert.equal(use.document.data.main.controls[0]['item@$kind'].$content, 'dinâmico');
});

test('samples oficiais: renomear variável de vários arquivos não muda nenhuma tela tocada', { skip }, () => {
  const sources = fs
      .readdirSync(samplesRoot)
      .filter(name => name.endsWith('.json'))
      .map(name => file(name, {}, { path: 'ui/' + name }))
      .map(row => {
        row.document.setText(fs.readFileSync(path.join(samplesRoot, row.name), 'utf8'));
        return { ...row, data: row.document.data, text: row.document.text };
      })
      .filter(row => row.document.valid && row.data && !Array.isArray(row.data)),
    ui = sources.filter(row => row.data.namespace),
    registry = new Registry(),
    index = new VariableIndex();
  registry.set(ui.map(row => row.data));
  index.set(sources, registry);
  const globals = sources.find(row => row.name === '_global_variables.json')?.data || {},
    scene = (data, root, current) =>
      JSON.stringify(
        layout(data, root, current, 480, 270, globals, { includeHidden: true }).items.map(node => [
          node.runtimeName,
          Math.round(node.x),
          Math.round(node.y),
          Math.round(node.w),
          Math.round(node.h),
          node.value.text,
          node.value.texture,
          node.hidden,
        ]),
      );
  let compared = 0,
    spread = 0;
  for (const name of ['$button_text_max_size', '$image_size', '$pressed_button_name', '$text_color', '$button_text']) {
    const declaration = index.declarations.find(row => row.name === name && !row.global),
      changes = index.rename(declaration, '$renomeada', row => row.document),
      next = new Map(changes.map(change => [change.document, new Document({ text: change.after })])),
      after = new Registry();
    after.set(ui.map(row => next.get(row.document)?.data || row.data));
    if (changes.length > 1) spread++;
    for (const change of changes.slice(0, 4)) {
      const source = ui.find(row => row.document === change.document);
      if (!source) continue;
      const [root] = rootCandidates(source.data, registry);
      if (!root) continue;
      const key = root.name.split('@')[0];
      assert.equal(
        scene(next.get(change.document).data, key, after).replaceAll('$renomeada', name),
        scene(source.data, key, registry),
        name + ' mudou ' + source.name + ' / ' + key,
      );
      compared++;
    }
  }
  assert(spread >= 3 && compared >= 8, spread + ' renomeações em vários arquivos, ' + compared + ' telas');
});
test('REV-heranca-8: variável usada como chave em controls muda junto, e o controle continua o mesmo', () => {
  const common = file('common.json', {
      namespace: 'common',
      esquerda: { type: 'label', text: 'esquerda', size: [40, 10] },
      direita: { type: 'label', text: 'direita', size: [40, 10] },
      barra: {
        type: 'panel',
        '$ajuda|default': 'ajuda@common.esquerda',
        size: [120, 40],
        controls: [{ '$ajuda': { offset: [0, 4] } }, { fixo: { type: 'label', text: 'fixo', size: [40, 10] } }],
      },
    }),
    tela = file('tela.json', {
      namespace: 'tela',
      main: {
        type: 'panel',
        size: [320, 180],
        controls: [{ 'a@common.barra': {} }, { 'b@common.barra': { '$ajuda': 'ajuda@common.direita' } }],
      },
    }),
    { registry, index } = indexOf([common, tela]),
    scene = (data, active) => layout(data, 'main', active, 320, 180).items.map(node => node.runtimeName),
    before = scene(tela.data, registry);
  assert.deepEqual(before.filter(name => name.startsWith('ajuda')), ['ajuda@common.esquerda', 'ajuda@common.direita']);
  assert.equal(
    index.declarations.filter(row => row.name === '$ajuda' && row.path.includes('controls') && !row.path.includes('main')).length,
    0,
    'chave em controls lê a variável, não declara',
  );
  const { changes } = apply(index, declared(index, '$ajuda', 'barra'), '$dica');
  assert.equal(changes.length, 2);
  const after = new Registry();
  after.set([common.document.data, tela.document.data]);
  assert.deepEqual(scene(tela.document.data, after), before);
  assert.ok(common.document.text.includes('"$dica": {'));
  assert.ok(!common.document.text.includes('$ajuda'));
});
