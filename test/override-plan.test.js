import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Document, Registry, attachNamespace, get, rootCandidates } from '../src/model.js';
import { layout } from '../src/layout.js';
import { insertionPatch } from '../src/insertion.js';
import { captureControls, pasteControls } from '../src/control-transfer.js';
import { editChildList, planControlEdit } from '../src/referenced-editing.js';
import { localPropertiesPatch, withCopyConsent } from '../src/local-property.js';
import {
  addressOf,
  definitionUses,
  hasControlOperations,
  hasSubtree,
  listChanges,
  overrideAddress,
} from '../src/override-plan.js';
import { controlNames, copyImpact } from '../src/inheritance-dialogs.js';
import { applyModifications, declaredChain } from '../src/modifications.js';
import { diagnoseDocument } from '../src/diagnostic-engine.js';
import { auditNativeDocument } from '../src/native-audit.js';
import { vanillaBase } from './environment.js';

const vanillaRoot = await vanillaBase();

const samplesRoot = vanillaRoot ? path.join(vanillaRoot, 'ui') : '';
const skip = fs.existsSync(samplesRoot)
  ? false
  : 'bloqueado pelo ambiente: defina STUDIO_SAMPLES com a pasta bedrock-samples';
const entry = (name, value = {}) => ({ [name]: value });
// Referência protegida e pack parcial de mesmo namespace, como um arquivo do jogo e o override dele.
function pack(text) {
  const reference = new Document({
      name: 'tela.json',
      readOnly: true,
      text: JSON.stringify({
        namespace: 'tela',
        cartao: { type: 'label', text: 'Base', size: [40, 10] },
        menu: {
          type: 'panel',
          size: [300, 180],
          controls: [
            entry('titulo', { type: 'label', text: 'Título', size: [60, 12], offset: [1, 2] }),
            {
              lista: {
                type: 'stack_panel',
                size: [100, 100],
                controls: [
                  entry('primeiro@tela.cartao'),
                  entry('segundo@tela.cartao', { size: [50, 12] }),
                  entry('terceiro@tela.cartao'),
                ],
              },
            },
          ],
        },
        tela: { type: 'panel', size: [300, 180], controls: [entry('menu@tela.menu')] },
      }),
    }),
    owner = new Document({ name: 'tela.json', text }),
    registry = new Registry(),
    scene = root => {
      registry.set([owner.data, reference.data]);
      return layout(owner.data, root, registry, 480, 270, {}, { retainStates: true });
    };
  return { reference, owner, registry, scene };
}
const partial = `{
  // minha marca entra na frente
  "namespace": "tela",
  "menu": {
    "modifications": [
      { "array_name": "controls", "operation": "insert_front",
        "value": [ { "marca": { "type": "image", "texture": "textures/ui/marca", "size": [ 32, 32 ] } } ] }
    ]
  }
}
`;
const named = (scene, name) => scene.items.find(n => n.runtimeName === name);
const names = (scene, parent) =>
  named(scene, parent).kids.map(n => n.runtimeName);
test('LAC-02: propriedade de filho herdado grava só a chave pai/filho e mantém modifications', () => {
  const { reference, owner, scene } = pack(partial),
    protectedText = reference.text,
    node = named(scene('menu'), 'titulo');
  owner.editMany(localPropertiesPatch(owner, node, { offset: [5, 2] }));
  assert.equal(owner.data.menu.modifications.length, 1);
  assert.equal(owner.data.menu.controls, undefined);
  assert.deepEqual(owner.data['menu/titulo'], { offset: [5, 2] });
  assert.ok(owner.text.includes('// minha marca entra na frente'));
  assert.equal(reference.text, protectedText);
  assert.deepEqual(named(scene('menu'), 'titulo').value.offset, [5, 2]);
  assert.equal(named(scene('menu'), 'marca').value.type, 'image');
  owner.undo();
  assert.equal(owner.text, partial);
});
test('segunda edição volta para a mesma entrada, sem chave repetida nem cópia', () => {
  const { owner, scene } = pack(partial);
  owner.editMany(localPropertiesPatch(owner, named(scene('menu'), 'titulo'), { offset: [5, 2] }));
  owner.editMany(localPropertiesPatch(owner, named(scene('menu'), 'titulo'), { offset: [6, 2], alpha: 0.5 }));
  assert.deepEqual(owner.data['menu/titulo'], { offset: [6, 2], alpha: 0.5 });
  assert.equal(owner.text.match(/menu\/titulo/g).length, 1);
  owner.editMany(localPropertiesPatch(owner, named(scene('menu'), 'titulo'), { alpha: undefined }));
  assert.deepEqual(owner.data['menu/titulo'], { offset: [6, 2] });
  owner.editMany(localPropertiesPatch(owner, named(scene('menu'), 'titulo'), { offset: undefined }));
  assert.equal(owner.data['menu/titulo'], undefined);
  assert.deepEqual(named(scene('menu'), 'titulo').value.offset, [1, 2]);
});
test('chave escrita à mão é reconhecida e recebe as próximas edições', () => {
  const { owner, scene } = pack(
    '{ "namespace": "tela", "menu": { "alpha": 0.9 }, "menu/titulo": { "color": [ 1, 0, 0 ] } }',
  );
  owner.editMany(localPropertiesPatch(owner, named(scene('menu'), 'titulo'), { alpha: 0.2 }));
  assert.deepEqual(owner.data['menu/titulo'], { color: [1, 0, 0], alpha: 0.2 });
  assert.equal(Object.keys(owner.data).length, 3);
});
test('neto em stack herdado usa o caminho inteiro declarado, sem atravessar a referência', () => {
  const { owner, scene } = pack(partial),
    node = named(scene('menu'), 'segundo');
  assert.equal(overrideAddress(node).key, 'menu/lista/segundo');
  owner.editMany(localPropertiesPatch(owner, node, { size: [70, 12] }));
  assert.deepEqual(owner.data['menu/lista/segundo'], { size: [70, 12] });
  assert.deepEqual(named(scene('menu'), 'segundo').value.size, [70, 12]);
  assert.deepEqual(named(scene('menu'), 'primeiro').value.size, [40, 10]);
});
test('definição raiz herdada vira entrada parcial com o nome dela, sem `@`', () => {
  const { owner, scene } = pack('{ "namespace": "tela", "tela": { "alpha": 1 } }'),
    node = named(scene('tela'), 'menu');
  // A instância é declarada em `tela`, então a chave parte dela.
  assert.equal(overrideAddress(node).key, 'tela/menu');
  const plan = planControlEdit(owner, node, { alpha: 0.5 }, {});
  assert.equal(plan.scope, 'override');
  assert.equal(plan.key, 'tela/menu');
  owner.editMany(plan.patches);
  assert.equal(named(scene('tela'), 'menu').value.alpha, 0.5);
});
test('filho inserido pelo próprio pack é editado onde foi escrito', () => {
  const { owner, scene } = pack(partial),
    node = named(scene('menu'), 'marca');
  owner.editMany(localPropertiesPatch(owner, node, { size: [20, 20] }));
  assert.deepEqual(owner.data.menu.modifications[0].value[0].marca.size, [20, 20]);
  assert.equal(Object.keys(owner.data).length, 2);
});
test('nome repetido ou variável na cadeia não vira chave, porque ela apontaria para o controle errado', () => {
  const data = {
    namespace: 'x',
    a: { controls: [entry('b'), entry('b'), entry('$c@$c')] },
  };
  assert.equal(addressOf(data, ['a', 'controls', 0, 'b']), null);
  assert.equal(addressOf(data, ['a', 'controls', 2, '$c@$c']), null);
  assert.equal(addressOf({ namespace: 'x', a: { controls: [entry('b@y.z')] } }, ['a', 'controls', 0, 'b@y.z']).key, 'a/b');
});
test('sem forma comprovada a edição pede a cópia, e a cópia não apaga modifications', () => {
  const base = {
      namespace: 'base',
      raiz: { type: 'panel', size: [100, 100], controls: [entry('velho', { type: 'label', text: 'x' })] },
    },
    owner = new Document({
      text: JSON.stringify({
        namespace: 'dono',
        'main@base.raiz': {
          modifications: [
            { array_name: 'controls', operation: 'insert_back', value: [entry('novo', { type: 'label', text: 'y' })] },
          ],
        },
      }),
    }),
    registry = new Registry(),
    scene = () => {
      registry.set([owner.data, base]);
      return layout(owner.data, 'main@base.raiz', registry, 300, 200);
    },
    node = named(scene(), 'velho');
  assert.throws(
    () => localPropertiesPatch(owner, node, { alpha: 0.5 }),
    error => error.code === 'copy-consent',
  );
  owner.editMany(withCopyConsent(() => localPropertiesPatch(owner, node, { alpha: 0.5 })));
  const declared = owner.data['main@base.raiz'];
  assert.equal(declared.modifications.length, 2);
  assert.equal(declared.modifications[1].operation, 'replace');
  assert.equal(declared.controls, undefined);
  const after = scene();
  assert.deepEqual(names(after, 'main'), ['velho', 'novo']);
  assert.equal(named(after, 'velho').value.alpha, 0.5);
});
test('inserir em lista herdada acrescenta uma modificação e mantém as que existem', () => {
  const { owner, scene } = pack(partial),
    node = named(scene('menu'), 'menu'),
    plan = insertionPatch(owner, node.path, node, 'novo', { type: 'panel', size: [5, 5] }, scene('menu').items);
  owner.editMany(plan.patches);
  assert.equal(owner.data.menu.modifications.length, 2);
  assert.equal(owner.data.menu.modifications[1].operation, 'insert_back');
  assert.equal(owner.data.menu.controls, undefined);
  assert.deepEqual(names(scene('menu'), 'menu'), ['marca', 'titulo', 'lista', 'novo']);
});
test('remover, duplicar e reordenar em lista protegida viram modifications no pack', () => {
  const { reference, owner, scene } = pack(partial),
    protectedText = reference.text,
    write = (name, operation) => {
      const node = named(scene('menu'), name),
        parent = node.parent,
        plan = planControlEdit(owner, parent, { controls: editChildList(parent, node, operation) }, {});
      assert.equal(plan.document, owner);
      owner.editMany(plan.patches);
    };
  write('segundo', 'remove');
  assert.deepEqual(owner.data['menu/lista'].modifications, [
    { array_name: 'controls', operation: 'remove', control_name: 'segundo' },
  ]);
  assert.deepEqual(names(scene('menu'), 'lista'), ['primeiro', 'terceiro']);
  write('primeiro', 'duplicate');
  assert.equal(owner.data['menu/lista'].modifications[1].operation, 'insert_after');
  assert.equal(owner.data['menu/lista'].modifications[1].control_name, 'primeiro');
  assert.deepEqual(names(scene('menu'), 'lista'), ['primeiro', 'primeiro_2', 'terceiro']);
  write('terceiro', 'up');
  assert.deepEqual(names(scene('menu'), 'lista'), ['primeiro', 'terceiro', 'primeiro_2']);
  assert.equal(owner.data['menu/lista'].modifications.length, 3);
  assert.equal(owner.data.menu.modifications.length, 1);
  assert.equal(reference.text, protectedText);
});
test('lista compartilhada não muda de todos sem perguntar, e derivado de outro nome também não', () => {
  const reference = {
      namespace: 'tela',
      molde: { type: 'panel', size: [50, 50], controls: [entry('a', { type: 'label', text: 'a' })] },
      tela: {
        type: 'panel',
        size: [200, 200],
        controls: [entry('um@tela.molde'), entry('dois@tela.molde')],
      },
    },
    owner = new Document({ text: '{ "namespace": "tela", "tela": { "alpha": 1 } }' }),
    registry = new Registry();
  registry.set([owner.data, reference]);
  const scene = layout(owner.data, 'tela', registry, 300, 300),
    node = scene.items.find(n => n.runtimeName === 'a'),
    parent = node.parent;
  assert.throws(
    () => localPropertiesPatch(owner, parent, { controls: editChildList(parent, node, 'remove') }),
    error => error.code === 'copy-consent' && error.shared === true,
  );
  const derived = new Document({
      text: '{ "namespace": "tela", "novo@tela.molde": { "size": [ 10, 10 ] } }',
    }),
    other = new Registry();
  other.set([derived.data, reference]);
  const root = layout(derived.data, 'novo@tela.molde', other, 300, 300).items[0];
  assert.throws(
    () => insertionPatch(derived, root.path, root, 'b', { type: 'panel' }, []),
    error => error.code === 'copy-consent',
  );
});
test('lista com namespaces misturados: remover um item não reescreve os vizinhos', () => {
  const base = {
      namespace: 'base',
      raiz: { type: 'panel', size: [100, 100], controls: [entry('velho@rotulo'), entry('outro@rotulo')] },
      rotulo: { type: 'label', text: 'base' },
    },
    owner = new Document({
      text: JSON.stringify({
        namespace: 'dono',
        rotulo: { type: 'label', text: 'local' },
        'main@base.raiz': {
          modifications: [
            { array_name: 'controls', operation: 'insert_back', value: [entry('novo@rotulo')] },
          ],
        },
      }),
    }),
    registry = new Registry(),
    scene = () => {
      registry.set([owner.data, base]);
      return layout(owner.data, 'main@base.raiz', registry, 300, 200);
    },
    node = named(scene(), 'velho');
  owner.editMany(localPropertiesPatch(owner, node.parent, { controls: editChildList(node.parent, node, 'remove') }));
  const modifications = owner.data['main@base.raiz'].modifications;
  assert.equal(modifications.length, 2);
  assert.deepEqual(modifications[1], { array_name: 'controls', operation: 'remove', control_name: 'velho' });
  assert.deepEqual(names(scene(), 'main'), ['outro', 'novo']);
  assert.equal(named(scene(), 'novo').value.text, 'local');
});
test('colar em contêiner herdado entra como modificação, sem copiar a lista do destino', () => {
  const { owner, registry, scene } = pack(partial),
    current = scene('menu'),
    payload = captureControls(owner, [named(current, 'marca')], registry),
    result = pasteControls(owner, named(current, 'lista'), payload, registry, { geometry: 'declared' });
  owner.editMany(result.patches);
  assert.equal(owner.data['menu/lista'].modifications[0].operation, 'insert_back');
  assert.equal(owner.data['menu/lista'].controls, undefined);
  assert.deepEqual(names(scene('menu'), 'lista'), ['primeiro', 'segundo', 'terceiro', 'marca']);
});
test('excluir filho que o pack inseriu tira o item do value, sem criar operação de remoção', () => {
  const { owner, scene } = pack(partial),
    node = named(scene('menu'), 'marca'),
    parent = node.parent;
  owner.editMany(localPropertiesPatch(owner, parent, { controls: editChildList(parent, node, 'remove') }));
  assert.deepEqual(names(scene('menu'), 'menu'), ['titulo', 'lista']);
  assert.ok(!owner.text.includes('"marca"'));
  assert.ok(!owner.text.includes('"remove"'));
});
test('aba protegida nunca recebe a gravação: vai para o pack ou é recusada com explicação', () => {
  const { reference, owner, registry, scene } = pack(partial),
    item = named(scene('menu'), 'titulo'),
    text = reference.text,
    plan = planControlEdit(reference, item, { alpha: 0.1 }, { writable: () => owner });
  assert.equal(plan.document, owner);
  assert.throws(
    () => planControlEdit(reference, item, { alpha: 0.1 }, {}),
    /referência protegida/,
  );
  const definition = planControlEdit(owner, item, { alpha: 0.2 }, {
    mode: 'definition',
    source: { document: reference, path: item.originPath },
    writable: () => owner,
  });
  assert.equal(definition.document, owner);
  assert.deepEqual(definition.patches, [{ path: ['menu/titulo'], value: { alpha: 0.2 } }]);
  assert.throws(
    () =>
      planControlEdit(owner, item, { alpha: 0.2 }, {
        mode: 'definition',
        source: { document: reference, path: item.originPath },
      }),
    error => error.code === 'protected-target',
  );
  assert.equal(reference.text, text);
  assert.ok(registry);
});
test('definição do próprio arquivo com um uso é editada no lugar; com dois usos, pergunta', () => {
  const unique = new Document({
      text: JSON.stringify({
        namespace: 'x',
        cartao: { type: 'panel', controls: [entry('nome', { type: 'label', text: 'a' })] },
        main: { type: 'panel', size: [100, 100], controls: [entry('c1@x.cartao')] },
      }),
    }),
    twice = new Document({
      text: JSON.stringify({
        namespace: 'x',
        cartao: { type: 'panel', controls: [entry('nome', { type: 'label', text: 'a' })] },
        main: { type: 'panel', size: [100, 100], controls: [entry('c1@x.cartao'), entry('c2@x.cartao')] },
      }),
    }),
    scene = doc => {
      const registry = new Registry();
      registry.set([doc.data]);
      return layout(doc.data, 'main', registry, 200, 200);
    };
  unique.editMany(localPropertiesPatch(unique, named(scene(unique), 'nome'), { text: 'b' }));
  assert.equal(unique.data.cartao.controls[0].nome.text, 'b');
  assert.equal(unique.data.main.controls[0]['c1@x.cartao'].controls, undefined);
  assert.equal(definitionUses(twice.data, 'cartao'), 2);
  const shared = named(scene(twice), 'nome');
  assert.throws(
    () => localPropertiesPatch(twice, shared, { text: 'b' }),
    error => error.code === 'copy-consent' && error.shared === true,
  );
  twice.editMany(withCopyConsent(() => localPropertiesPatch(twice, shared, { text: 'b' })));
  assert.equal(twice.data.main.controls[0]['c1@x.cartao'].controls[0].nome.text, 'b');
  assert.equal(twice.data.cartao.controls[0].nome.text, 'a');
});
test('prévia aplica a chave pelo lugar da declaração, mesmo com outro nome de instância', () => {
  const reference = {
      namespace: 'tela',
      base: { type: 'panel', size: [10, 10], controls: [entry('filho', { type: 'label', text: 'a' })] },
      meio: { type: 'panel' },
    },
    owner = new Document({
      text: JSON.stringify({
        namespace: 'tela',
        'base/filho': { text: 'b' },
        main: { type: 'panel', size: [100, 100], controls: [entry('qualquer@tela.neta')] },
        'neta@tela.base': {},
      }),
    }),
    registry = new Registry();
  registry.set([owner.data, reference]);
  const scene = layout(owner.data, 'main', registry, 200, 200);
  assert.equal(named(scene, 'filho').value.text, 'b');
});
test('arquivo sem definição nenhuma não pega a composição de outro arquivo', () => {
  const empty = new Document({ text: '{ "namespace": "tela" }' }),
    registry = new Registry();
  registry.set([empty.data, { namespace: 'tela', outra: { type: 'panel' } }]);
  assert.deepEqual(rootCandidates(empty.data, registry), []);
});
test('sem namespace não há chave pai/filho, porque ela não teria onde valer', () => {
  assert.equal(addressOf({ a: { controls: [entry('b')] } }, ['a', 'controls', 0, 'b']), null);
});
test('arquivo só com chaves pai/filho abre a composição do namespace', () => {
  const { owner, registry } = pack('{ "namespace": "tela", "menu/titulo": { "alpha": 0.5 } }');
  registry.set([owner.data, ...[]]);
  assert.deepEqual(rootCandidates(owner.data, registry), []);
  const { owner: other, registry: full, scene } = pack(
    '{ "namespace": "tela", "menu/titulo": { "alpha": 0.5 } }',
  );
  scene('tela');
  assert.ok(rootCandidates(other.data, full).some(row => row.name === 'tela'));
  assert.equal(named(scene('tela'), 'titulo').value.alpha, 0.5);
});
test('operações de mover simulam a forma da wiki, com o alvo em value', () => {
  const list = names => names.map(name => entry(name));
  const run = (operation, modifications = [operation]) =>
    applyModifications(
      {
        value: { controls: list(['a', 'b', 'c']) },
        origins: {},
        warnings: [],
      },
      modifications,
      { namespace: 'x' },
      ['p'],
    )
      .value.controls.map(item => Object.keys(item)[0]);
  assert.deepEqual(run({ array_name: 'controls', operation: 'move_front', value: [entry('c@x.y')] }), ['c', 'a', 'b']);
  assert.deepEqual(run({ array_name: 'controls', operation: 'move_back', value: [entry('a')] }), ['b', 'c', 'a']);
  assert.deepEqual(run({ control_name: 'a', operation: 'move_after', value: [entry('c')] }), ['a', 'c', 'b']);
  assert.deepEqual(run({ control_name: 'c', operation: 'move_before', value: [entry('a')] }), ['b', 'a', 'c']);
  assert.deepEqual(run({ control_name: 'b', operation: 'insert_after', value: [entry('n')] }), ['a', 'b', 'n', 'c']);
});
test('diferença entre listas gera poucas operações e aplicá-las chega na lista pedida', () => {
  const list = names => names.map(name => entry(name)),
    apply = (before, operations) =>
      applyModifications(
        { value: { controls: before }, origins: {}, warnings: [] },
        operations,
        { namespace: 'x' },
        ['p'],
      ).value.controls.map(item => Object.keys(item)[0]);
  const cases = [
    [['a', 'b', 'c'], ['a', 'b', 'c', 'd'], 1],
    [['a', 'b', 'c'], ['z', 'a', 'b', 'c'], 1],
    [['a', 'b', 'c'], ['a', 'z', 'b', 'c'], 1],
    [['a', 'b', 'c'], ['a', 'c'], 1],
    [['a', 'b', 'c'], ['c', 'a', 'b'], 1],
    [['a', 'b', 'c', 'd'], ['b', 'a', 'd', 'c'], 2],
    [['a', 'b', 'c', 'd'], ['d', 'n', 'c', 'b', 'a', 'm'], 5],
  ];
  for (const [before, after, count] of cases) {
    const change = listChanges(list(before), list(after));
    assert.equal(change.operations.length, count, JSON.stringify(change.operations));
    assert.deepEqual(apply(list(before), change.operations), after);
  }
  assert.equal(listChanges(list(['a', 'a']), list(['a'])), null);
});
test('o que a confirmação de cópia mostra sai de um rascunho, sem tocar no arquivo', () => {
  const base = {
      namespace: 'base',
      raiz: {
        type: 'panel',
        size: [100, 100],
        controls: [{ a: { type: 'panel', controls: [entry('b', { type: 'label', text: 'x' })] } }],
      },
    },
    owner = new Document({ text: JSON.stringify({ namespace: 'dono', 'main@base.raiz': {} }) }),
    registry = new Registry();
  registry.set([owner.data, base]);
  const node = named(layout(owner.data, 'main@base.raiz', registry, 300, 200), 'b'),
    text = owner.text;
  let error;
  try {
    localPropertiesPatch(owner, node, { alpha: 0.5 });
  } catch (caught) {
    error = caught;
  }
  assert.equal(error.code, 'copy-consent');
  assert.deepEqual(error.properties, { alpha: 0.5 });
  const impact = copyImpact(error);
  assert.equal(owner.text, text);
  assert.equal(impact.before, text.length);
  assert.ok(impact.after > impact.before);
  assert.deepEqual(impact.names, ['a', 'b']);
  assert.deepEqual(controlNames({ controls: [{ 'x@y.z': { controls: [entry('w')] } }] }), ['x', 'w']);
  assert.equal(hasSubtree(entry('x', { size: [1, 1] })), false);
  assert.equal(hasSubtree(entry('x', { controls: [entry('w')] })), true);
});
test('modification de bindings não conta como operação de lista, e control_name sozinho conta', () => {
  assert.equal(hasControlOperations({ modifications: [{ array_name: 'bindings', operation: 'remove' }] }), false);
  assert.equal(hasControlOperations({ modifications: [{ control_name: 'a', operation: 'insert_after' }] }), true);
  assert.equal(hasControlOperations({}), false);
});
test('caminho de declaração reconhece filhos de controls e de modifications', () => {
  assert.deepEqual(declaredChain(['a@x.y', 'controls', 2, 'b', 'controls', 0, 'c@z']).names, ['b', 'c@z']);
  assert.deepEqual(declaredChain(['a', 'modifications', 1, 'value', 0, 'b']), {
    definition: 'a',
    names: ['b'],
    inserted: true,
  });
  assert.deepEqual(declaredChain(['a', 'modifications', 1, 'value', 'b']).names, ['b']);
  assert.equal(declaredChain(['a', 'bindings', 0]), null);
});
test('pack parcial real: seta em controle herdado do pause_screen não toca em modifications', { skip }, () => {
  const text = fs.readFileSync(path.join(samplesRoot, 'pause_screen.json'), 'utf8'),
    vanilla = new Document({ name: 'pause_screen.json', text, readOnly: true }),
    common = ['ui_common.json', 'ui_template_buttons.json', 'ui_art_assets_common.json'].map(name =>
      new Document({ name, text: fs.readFileSync(path.join(samplesRoot, name), 'utf8'), readOnly: true }),
    ),
    source = `{
  // Meu logo entra na frente sem mexer nos irmaos
  "namespace": "pause",
  "pause_screen_content": {
    "modifications": [
      { "array_name": "controls", "operation": "insert_front",
        "value": [ { "meu_logo": { "type": "image", "texture": "textures/ui/marca", "size": [32, 32], "layer": 50 } } ] }
    ]
  }
}
`,
    owner = new Document({ name: 'pause_screen.json', text: source }),
    registry = new Registry(),
    scene = () => {
      for (const doc of common) attachNamespace(doc.data, doc.data.namespace);
      registry.set([owner.data, vanilla.data, ...common.map(doc => doc.data)]);
      return layout(owner.data, 'pause_screen_content', registry, 1280, 720, {}, { retainStates: true });
    },
    node = named(scene(), 'button_panel');
  assert.ok(node, 'o botão do jogo precisa existir na composição');
  const plan = planControlEdit(owner, node, { offset: [1, 0] }, {});
  assert.equal(plan.key, 'menu_background/button_panel');
  owner.editMany(plan.patches);
  assert.equal(owner.data.pause_screen_content.modifications.length, 1);
  assert.equal(owner.data.pause_screen_content.controls, undefined);
  assert.ok(owner.text.includes('Meu logo'));
  assert.ok(owner.text.length - source.length < 80, 'cresce só com o override: ' + owner.text.length);
  assert.deepEqual(named(scene(), 'button_panel').value.offset, [1, 0]);
  assert.equal(vanilla.text, text);
  assert.ok(get(owner.data, ['menu_background/button_panel']));
});
// Definição reaproveitada: `caixa` tem filhos próprios e entra numa lista herdada.
function nested(text) {
  const reference = new Document({
      name: 'tela.json',
      readOnly: true,
      text: JSON.stringify({
        namespace: 'tela',
        caixa: {
          type: 'panel',
          size: [60, 40],
          controls: [entry('fundo', { type: 'image' }), entry('texto', { type: 'label', text: 'c' })],
        },
        menu: {
          type: 'panel',
          size: [300, 180],
          controls: [
            entry('titulo', { type: 'label', text: 'T' }),
            {
              lista: {
                type: 'stack_panel',
                size: [100, 100],
                controls: [
                  entry('b', { type: 'label', text: 'b' }),
                  entry('c@tela.caixa'),
                  entry('d', { type: 'image' }),
                ],
              },
            },
          ],
        },
      }),
    }),
    owner = new Document({ name: 'tela.json', text }),
    registry = new Registry(),
    scene = () => {
      registry.set([owner.data, reference.data]);
      return layout(owner.data, 'menu', registry, 480, 270, {}, { retainStates: true });
    };
  return { reference, owner, registry, scene };
}
const operations = rows => JSON.stringify(rows);
const inserted = (key, rows) => `{ "namespace": "tela", ${JSON.stringify(key)}: { "modifications": ${operations(rows)} } }`;
const remove = (owner, parent, child) =>
  owner.editMany(planControlEdit(owner, parent, { controls: editChildList(parent, child, 'remove') }, {}).patches);
test('REV-heranca-2: item que um replace substituiu sai de verdade, sem voltar o de antes', () => {
  const { owner, scene } = pack(
    inserted('menu', [
      { array_name: 'controls', operation: 'insert_back', value: [entry('novo', { type: 'panel' })] },
      {
        array_name: 'controls',
        operation: 'replace',
        control_name: 'novo',
        value: [entry('novo', { type: 'image' })],
      },
    ]),
  );
  remove(owner, named(scene('menu'), 'menu'), named(scene('menu'), 'novo'));
  assert.deepEqual(names(scene('menu'), 'menu'), ['titulo', 'lista']);
  assert.equal(owner.data.menu.modifications.length, 3, 'as operações escritas continuam no arquivo');
});
test('REV-heranca-2: item inserido que outra operação usa como alvo não leva o vizinho junto', () => {
  const { owner, scene } = pack(
    inserted('menu', [
      { array_name: 'controls', operation: 'insert_front', value: [entry('marca', { type: 'image' })] },
      {
        array_name: 'controls',
        operation: 'insert_after',
        control_name: 'marca',
        value: [entry('marca_2', { type: 'image' })],
      },
    ]),
  );
  remove(owner, named(scene('menu'), 'menu'), named(scene('menu'), 'marca'));
  assert.deepEqual(names(scene('menu'), 'menu'), ['marca_2', 'titulo', 'lista']);
});
test('REV-heranca-2: item inserido sem ninguém dependendo dele sai da própria inserção', () => {
  const { owner, scene } = pack(partial);
  remove(owner, named(scene('menu'), 'menu'), named(scene('menu'), 'marca'));
  assert.deepEqual(owner.data.menu.modifications, []);
  assert.deepEqual(names(scene('menu'), 'menu'), ['titulo', 'lista']);
});
const insertions = [
  {
    array_name: 'controls',
    operation: 'insert_after',
    control_name: 'b',
    value: [entry('b_2', { type: 'label', text: 'x' })],
  },
  { array_name: 'controls', operation: 'insert_back', value: [entry('c_2@tela.caixa')] },
];
test('REV-heranca-3: lista herdada de instância que o pack declarou é copiada nela, não no pai', () => {
  const { owner, scene } = nested(inserted('menu/lista', insertions)),
    parent = named(scene(), 'c_2'),
    child = parent.kids.find(n => n.runtimeName === 'texto'),
    properties = { controls: editChildList(parent, child, 'remove') };
  assert.throws(
    () => planControlEdit(owner, parent, properties, {}),
    error => error.code === 'copy-consent',
  );
  owner.editMany(withCopyConsent(() => planControlEdit(owner, parent, properties, {})).patches);
  assert.deepEqual(names(scene(), 'lista'), ['b', 'b_2', 'c', 'd', 'c_2']);
  assert.deepEqual(names(scene(), 'c_2'), ['fundo']);
  assert.deepEqual(names(scene(), 'c'), ['fundo', 'texto']);
  assert.equal(owner.data.menu, undefined, 'a cópia não sobe para o pai');
});
test('REV-heranca-3: cópia pedida embaixo de uma lista com operações não repete essas operações', () => {
  const { owner, scene } = nested(inserted('menu/lista', insertions)),
    parent = named(scene(), 'c'),
    child = parent.kids.find(n => n.runtimeName === 'texto'),
    properties = { controls: editChildList(parent, child, 'remove') };
  owner.editMany(withCopyConsent(() => planControlEdit(owner, parent, properties, {})).patches);
  assert.deepEqual(names(scene(), 'lista'), ['b', 'b_2', 'c', 'd', 'c_2']);
  assert.deepEqual(names(scene(), 'c'), ['fundo']);
  assert.deepEqual(names(scene(), 'c_2'), ['fundo', 'texto']);
  assert.equal(owner.data['menu/lista'].modifications.length, 3, 'nada some, a cópia entra como operação');
  assert.equal(owner.data['menu/lista'].modifications[2].operation, 'replace');
  assert.equal(owner.data.menu, undefined);
});
test('REV-heranca-3: chave que já monta a lista recebe a próxima operação, mesmo com definição compartilhada', () => {
  const { owner, scene } = nested(`{
  "namespace": "tela",
  "menu/lista": { "modifications": [ { "array_name": "controls", "operation": "insert_back", "value": [ { "c_2@tela.caixa": {} } ] } ] },
  "menu/lista/c": { "modifications": [ { "array_name": "controls", "operation": "remove", "control_name": "fundo" } ] }
}`),
    parent = named(scene(), 'c'),
    child = parent.kids.find(n => n.runtimeName === 'texto');
  remove(owner, parent, child);
  assert.deepEqual(names(scene(), 'c'), []);
  assert.deepEqual(names(scene(), 'c_2'), ['fundo', 'texto']);
  assert.equal(owner.data['menu/lista/c'].modifications.length, 2);
});
test('REV-heranca-4: copiar controle aninhado funciona mesmo com a lista do filho menor que o índice do pai', () => {
  const base = {
      namespace: 'base',
      raiz: {
        type: 'panel',
        size: [100, 100],
        controls: [
          entry('primeiro', { type: 'panel' }),
          entry('segundo', { type: 'panel' }),
          { terceiro: { type: 'panel', controls: [{ neto: { type: 'panel', controls: [entry('bisneto', { type: 'label', text: 'x' })] } }] } },
        ],
      },
    },
    owner = new Document({
      text: JSON.stringify({ namespace: 'dono', main: { type: 'panel', controls: [entry('c@base.raiz')] } }),
    }),
    registry = new Registry(),
    scene = () => {
      registry.set([owner.data, base]);
      return layout(owner.data, 'main', registry, 300, 200);
    },
    node = named(scene(), 'bisneto');
  assert.throws(
    () => localPropertiesPatch(owner, node, { alpha: 0.5 }),
    error => error.code === 'copy-consent',
  );
  owner.editMany(withCopyConsent(() => localPropertiesPatch(owner, node, { alpha: 0.5 })));
  assert.equal(named(scene(), 'bisneto').value.alpha, 0.5);
  assert.deepEqual(names(scene(), 'c'), ['primeiro', 'segundo', 'terceiro']);
});
test('REV-heranca-6: operação em chave pai/filho é conferida na lista que ela modifica', () => {
  const warnings = (rows, key = 'menu/lista') => {
    const { owner, registry, scene } = pack(inserted(key, rows));
    scene('menu');
    return diagnoseDocument(owner, registry, { paths: null })
      .map(row => row.message)
      .filter(message => message.includes('não encontrado'));
  };
  assert.deepEqual(
    warnings([{ array_name: 'controls', operation: 'remove', control_name: 'segundo' }]),
    [],
    'o alvo existe na lista herdada',
  );
  assert.deepEqual(
    warnings([
      { array_name: 'controls', operation: 'move_after', control_name: 'terceiro', value: [entry('primeiro@tela.cartao')] },
      { array_name: 'controls', operation: 'move_front', value: [entry('terceiro@tela.cartao')] },
      { array_name: 'controls', operation: 'insert_after', control_name: 'segundo', value: [entry('novo', { type: 'panel' })] },
      { array_name: 'controls', operation: 'remove', control_name: 'novo' },
    ]),
    [],
    'cada operação enxerga o resultado da anterior',
  );
  assert.equal(
    warnings([{ array_name: 'controls', operation: 'remove', control_name: 'nao_existe' }]).length,
    1,
    'alvo que não existe continua avisando',
  );
  assert.deepEqual(
    warnings([{ array_name: 'controls', operation: 'remove', control_name: 'titulo' }], 'menu'),
    [],
    'definição de mesmo nome já via a lista',
  );
});
test('REV-heranca-11: gravação visual nunca altera a referência protegida', () => {
  const { reference } = pack(partial),
    before = reference.text;
  assert.throws(
    () => reference.editMany([{ path: ['menu', 'alpha'], value: 0.5 }]),
    error => error.code === 'protected-target',
  );
  assert.equal(reference.text, before);
});
test('REV-heranca-14: control_name de operação é nome de irmão, não dependência', () => {
  const { owner, registry, scene } = pack(
    inserted('menu/lista', [
      { array_name: 'controls', operation: 'remove', control_name: 'segundo' },
      { array_name: 'controls', operation: 'insert_after', control_name: 'primeiro', value: [entry('novo', { type: 'panel' })] },
    ]),
  );
  scene('menu');
  const issues = auditNativeDocument(owner, registry, { files: [] }).issues.map(row => row.message);
  assert.deepEqual(issues.filter(message => message.includes('Dependência')), []);
  // Referência de verdade continua sendo conferida: factory aponta para uma definição.
  const missing = pack('{ "namespace": "tela", "fabrica": { "type": "panel", "factory": { "name": "f", "control_name": "tela.nao_existe" } } }');
  missing.scene('fabrica');
  assert.deepEqual(
    auditNativeDocument(missing.owner, missing.registry, { files: [] }).issues.map(row => row.message).filter(message => message.includes('Dependência')),
    ['Dependência JSON UI ausente: tela.nao_existe'],
  );
});
test('REV-heranca-14: colar controle com operações em outro namespace mantém o nome do irmão', () => {
  const source = new Document({
      text: JSON.stringify({
        namespace: 'origem',
        base: { type: 'panel', size: [50, 50], controls: [entry('a', { type: 'label', text: 'a' })] },
        main: {
          type: 'panel',
          size: [200, 200],
          controls: [
            {
              'caixa@origem.base': {
                modifications: [
                  { array_name: 'controls', operation: 'insert_after', control_name: 'a', value: [entry('b', { type: 'image' })] },
                ],
              },
            },
          ],
        },
      }),
    }),
    target = new Document({
      text: JSON.stringify({ namespace: 'destino', main: { type: 'panel', size: [200, 200], controls: [] } }),
    }),
    registry = new Registry();
  registry.set([source.data, target.data]);
  const from = layout(source.data, 'main', registry, 300, 200),
    payload = captureControls(source, [named(from, 'caixa')], registry),
    into = layout(target.data, 'main', registry, 300, 200),
    result = pasteControls(target, named(into, 'main'), payload, registry, { mode: 'reference' });
  target.editMany(result.patches);
  const pasted = Object.values(target.data.main.controls[0])[0];
  assert.equal(pasted.modifications[0].control_name, 'a');
});
