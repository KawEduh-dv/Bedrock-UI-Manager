import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { modify, applyEdits, parse } from 'jsonc-parser';
import { Document, get } from '../src/model.js';
import { prepareGroup, prepareUngroup, preparePaste } from '../src/operations.js';
import { patchJsonText } from '../src/json-text-edit.js';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';
import { detachFlowPatch, flowContext, reattachFlowPatch } from '../src/flow-edit.js';
import { vanillaBase } from './environment.js';

const vanillaRoot = await vanillaBase();

const fixture = `{
  // comentário raiz
  "namespace": "t",
  "$var": 1.50,

  "main": {
    "type": "panel", // tipo do painel
    "size": [ "100%", "50%c" ],
    "controls": [
      // comentário a
      { "a": { "type": "label", "text": "A", "offset": [ 1.50, 1e1 ], "custom_unknown": { "x": 1.0 } } },
      /* comentário b */
      { "b@t.base": { "size": [ 10, 10 ], "$p": "x" } }, // nota b
      // comentário c
      {
        "c": {
          // dentro de c
          "type": "panel",
          "size": [ 5.0, 5 ], // tamanho de c
          "controls": [
            // filho d
            { "d": { "type": "image", "uv": [ 0.50, 0.250 ] } }
          ]
        }
      }
    ]
  },

  /* base compartilhada */
  "base": { "type": "image", "texture": "textures/ui/white", "layer": 2 }
}
`;
const comments = text => {
  const found = [];
  // Pula strings para não contar // dentro de caminhos de textura.
  for (const match of text.matchAll(/"(?:[^"\\]|\\.)*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g))
    if (match[0][0] !== '"') found.push(match[0].trim());
  return found;
};
const without = (text, removed) => {
  const left = [...comments(text)];
  for (const comment of removed) {
    const i = left.indexOf(comment);
    assert.notEqual(i, -1, 'comentário ausente no original: ' + comment);
    left.splice(i, 1);
  }
  return left;
};
const lineDifference = (before, after) => {
  const pool = new Map(),
    gone = [];
  for (const line of after.split(/\r\n|\r|\n/)) pool.set(line, (pool.get(line) || 0) + 1);
  for (const line of before.split(/\r\n|\r|\n/)) {
    if (pool.get(line)) pool.set(line, pool.get(line) - 1);
    else gone.push(line);
  }
  return { gone, added: [...pool].flatMap(([line, count]) => Array(count).fill(line)) };
};
const open = text => new Document({ text, name: 'teste.json' });

test('patch de propriedade troca só o eixo pedido e mantém literais, comentários e o array em uma linha', () => {
  const doc = open(fixture);
  doc.editMany([{ path: ['main', 'controls', 0, 'a', 'offset'], value: [3, 10] }]);
  assert.equal(doc.text, fixture.replace('[ 1.50, 1e1 ]', '[ 3, 1e1 ]'));
  doc.undo();
  assert.equal(doc.text, fixture);
});

test('patch de objeto inteiro grava apenas as diferenças', () => {
  const doc = open(fixture),
    value = structuredClone(doc.data.main.controls[2].c);
  value.size = [7, 5];
  doc.edit(['main', 'controls', 2, 'c'], value);
  assert.equal(doc.text, fixture.replace('[ 5.0, 5 ]', '[ 7, 5 ]'));
});

test('valor igual ao atual não altera o texto nem marca o documento como modificado', () => {
  const doc = open(fixture);
  doc.edit(['main'], structuredClone(doc.data.main));
  doc.edit(['$var'], 1.5);
  doc.edit(['main', 'controls', 0, 'a', 'custom_unknown'], { x: 1 });
  assert.equal(doc.text, fixture);
  assert.equal(doc.dirty, false);
});

test('inserir por isArrayInsertion não toca nos vizinhos nem nos comentários deles', () => {
  const doc = open(fixture),
    entry = { novo: { type: 'panel', size: [10, 20], layer: 1 } };
  doc.editMany([{ path: ['main', 'controls', 1], value: entry, isArrayInsertion: true }]);
  assert.deepEqual(comments(doc.text), comments(fixture));
  assert.deepEqual(doc.data.main.controls[1], entry);
  assert.equal(doc.data.main.controls.length, 4);
  assert.deepEqual(lineDifference(fixture, doc.text).gone, []);
  assert.match(doc.text, /\/\/ comentário a\n\s+\{ "a": .*\n\s+\{\n\s+"novo"/);
  assert.match(doc.text, /"layer": 1\n\s+\}\n\s+\},\n\s+\/\* comentário b \*\/\n/);
  assert.match(doc.text, /"size": \[ 10, 20 \]/);
});

test('inserir no início e no fim preserva o comentário colado ao item seguinte e a nota do anterior', () => {
  const first = open(fixture);
  first.edit(['main', 'controls', 0], { n: {} }, { isArrayInsertion: true });
  assert.deepEqual(comments(first.text), comments(fixture));
  assert.match(first.text, /\{\n\s+"n": \{\}\n\s+\},\n\s+\/\/ comentário a/);
  const last = open(fixture);
  last.edit(['main', 'controls', 3], { n: {} }, { isArrayInsertion: true });
  assert.equal(last.data.main.controls.length, 4);
  assert.deepEqual(comments(last.text), comments(fixture));
  assert.deepEqual(lineDifference(fixture, last.text).gone, []);
});

test('array inteiro com um item novo equivale à inserção mínima', () => {
  const doc = open(fixture),
    list = structuredClone(doc.data.main.controls);
  list.push({ novo: { type: 'label' } });
  doc.edit(['main', 'controls'], list);
  assert.deepEqual(comments(doc.text), comments(fixture));
  assert.deepEqual(doc.data.main.controls, list);
});

test('duplicar copia o texto do original, com literais, e mantém os irmãos', () => {
  const doc = open(fixture),
    entry = { a_copy: structuredClone(doc.data.main.controls[0].a) };
  doc.edit(['main', 'controls', 1], entry, { isArrayInsertion: true });
  assert.deepEqual(doc.data.main.controls[1], entry);
  assert.deepEqual(comments(doc.text), comments(fixture));
  assert.equal(doc.text.match(/\[ 1\.50, 1e1 \]/g).length, 2);
  assert.equal(doc.text.match(/"x": 1\.0/g).length, 2);
  assert.deepEqual(lineDifference(fixture, doc.text).gone, []);
});

test('duplicar definição da raiz copia o texto dela para o fim', () => {
  const doc = open(fixture);
  doc.edit(['main_copy'], structuredClone(doc.data.main));
  assert.deepEqual(doc.data.main_copy, doc.data.main);
  assert.equal(doc.text.match(/\[ 1\.50, 1e1 \]/g).length, 2);
  assert.equal(comments(doc.text).length, comments(fixture).length + 8);
});

test('excluir leva o comentário do próprio item e mantém o do vizinho', () => {
  const doc = open(fixture);
  doc.edit(['main', 'controls', 1], undefined);
  assert.deepEqual(comments(doc.text), without(fixture, ['/* comentário b */', '// nota b']));
  assert.deepEqual(lineDifference(fixture, doc.text), {
    gone: ['      /* comentário b */', '      { "b@t.base": { "size": [ 10, 10 ], "$p": "x" } }, // nota b'],
    added: [],
  });
  assert.equal(doc.data.main.controls.length, 2);
  doc.undo();
  assert.equal(doc.text, fixture);
});

test('excluir o primeiro e o último item mantém o array válido e os comentários dos outros', () => {
  const first = open(fixture);
  first.edit(['main', 'controls', 0], undefined);
  assert.deepEqual(comments(first.text), without(fixture, ['// comentário a']));
  const last = open(fixture);
  last.edit(['main', 'controls', 2], undefined);
  assert.deepEqual(
    comments(last.text),
    without(fixture, [
      '// comentário c',
      '// dentro de c',
      '// tamanho de c',
      '// filho d',
    ]),
  );
  assert.match(last.text, /"\$p": "x" \} \} \/\/ nota b\n    \]/);
});

test('excluir o único item deixa a lista vazia, sem linha sobrando', () => {
  const doc = open(fixture);
  doc.edit(['main', 'controls', 2, 'c', 'controls', 0], undefined);
  assert.match(doc.text, /"controls": \[\]\n/);
});

test('excluir propriedade não leva o comentário da propriedade seguinte', () => {
  const doc = open(fixture);
  doc.edit(['namespace'], undefined);
  assert.deepEqual(comments(doc.text), comments(fixture).slice(1));
  const inner = open(fixture);
  inner.edit(['main', 'controls', 2, 'c', 'type'], undefined);
  assert.deepEqual(comments(inner.text), without(fixture, ['// dentro de c']));
});

test('comentário solto, separado por linha em branco, fica no arquivo quando o item some', () => {
  const text = `{
  "lista": [
    1,

    // solto

    2,
    3
  ]
}
`;
  const doc = open(text);
  doc.edit(['lista', 1], undefined);
  assert.deepEqual(comments(doc.text), ['// solto']);
  assert.deepEqual(doc.data.lista, [1, 3]);
});

test('reordenar move o trecho do item com seus comentários', () => {
  const doc = open(fixture),
    list = structuredClone(doc.data.main.controls);
  [list[0], list[1]] = [list[1], list[0]];
  doc.edit(['main', 'controls'], list);
  assert.deepEqual(doc.data.main.controls, list);
  assert.deepEqual(comments(doc.text).toSorted(), comments(fixture).toSorted());
  assert.deepEqual(lineDifference(fixture, doc.text).gone, []);
  assert.match(doc.text, /\/\* comentário b \*\/\n\s+\{ "b@t\.base".*\}, \/\/ nota b\n\s+\/\/ comentário a\n\s+\{ "a":/);
  doc.undo();
  assert.equal(doc.text, fixture);
});

test('reordenar item de várias linhas com nota no fim mantém comentário e vírgula válidos', () => {
  const doc = open(fixture),
    list = structuredClone(doc.data.main.controls);
  list.reverse();
  doc.edit(['main', 'controls'], list);
  assert.deepEqual(doc.data.main.controls, list);
  assert.deepEqual(comments(doc.text).toSorted(), comments(fixture).toSorted());
});

test('colar acrescenta no contêiner sem regravar os irmãos', () => {
  const doc = open(fixture),
    patches = preparePaste(doc, ['main'], { namespace: 'u', name: 'novo', value: { type: 'panel', size: [1, 2] } });
  doc.editMany(patches);
  assert.deepEqual(comments(doc.text), comments(fixture));
  assert.deepEqual(doc.data.main.controls.at(-1), { novo: { type: 'panel', size: [1, 2] } });
  assert.equal(doc.text.includes('[ 1.50, 1e1 ]'), true);
});

const groupNodes = doc => {
  const parent = { value: { type: 'panel' }, x: 0, y: 0, w: 480, h: 270 },
    node = (name, index, x, y, w, h) => ({
      name,
      parent,
      path: ['main', 'controls', index, name],
      x,
      y,
      w,
      h,
      raw: get(doc.data, ['main', 'controls', index, name]),
      value: get(doc.data, ['main', 'controls', index, name]),
    });
  return [node('a', 0, 10, 20, 30, 40), node('b@t.base', 1, 50, 20, 10, 10)];
};

test('agrupar leva o texto dos itens para dentro do grupo, com comentários e literais', () => {
  const doc = open(fixture),
    patches = prepareGroup(doc, groupNodes(doc));
  doc.editMany(patches);
  assert.deepEqual(comments(doc.text).toSorted(), comments(fixture).toSorted());
  assert.equal(doc.text.includes('"x": 1.0'), true);
  const group = doc.data.main.controls[0].grupo;
  assert.deepEqual(Object.keys(group.controls[0]), ['a']);
  assert.deepEqual(group.controls[0].a.offset, [0, 0]);
  assert.deepEqual(group.controls[1]['b@t.base'].size, [10, 10]);
  assert.match(doc.text, /"grupo": \{[\s\S]*\/\/ comentário a\n\s+\{ "a": /);
  doc.undo();
  assert.equal(doc.text, fixture);
});

test('desagrupar devolve o texto dos filhos para o pai', () => {
  const doc = open(fixture),
    parent = { value: { type: 'panel' }, x: 0, y: 0, w: 480, h: 270, path: ['main'] },
    group = {
      parent,
      path: ['main', 'controls', 2, 'c'],
      kids: [{ path: ['main', 'controls', 2, 'c', 'controls', 0, 'd'], x: 7, y: 8, w: 9, h: 10 }],
    };
  doc.editMany(prepareUngroup(doc, group));
  assert.deepEqual(Object.keys(doc.data.main.controls[2]), ['d']);
  assert.deepEqual(doc.data.main.controls[2].d.offset, [7, 8]);
  assert.equal(doc.text.includes('[ 0.50, 0.250 ]'), true);
  assert.equal(comments(doc.text).includes('// filho d'), true);
  assert.equal(comments(doc.text).includes('// nota b'), true);
});

test('finais de linha mistos, CRLF, CR puro e BOM ficam como estão', () => {
  const mixed = '﻿{\r\n  "namespace": "t", // n\n  "main": {\r\n    "type": "panel" // c\n  }\r\n}\n',
    doc = open(mixed);
  doc.edit(['main', 'type'], 'image');
  assert.equal(doc.text, mixed.replace('"panel"', '"image"'));
  const crlf = '{\r\n  "a": [\r\n    1,\r\n    2\r\n  ]\r\n}\r\n',
    list = open(crlf);
  list.edit(['a', 1], 5, { isArrayInsertion: true });
  assert.equal(list.text, '{\r\n  "a": [\r\n    1,\r\n    5,\r\n    2\r\n  ]\r\n}\r\n');
  const cr = '{\r  "a": { "b": 1 }\r}\r',
    bare = open(cr);
  bare.edit(['c'], { d: [1, 2] });
  assert.equal(bare.text.includes('\n'), false);
  assert.deepEqual(bare.data.c, { d: [1, 2] });
});

test('estilos do arquivo: tabulação, array curto novo em uma linha e arquivo minificado', () => {
  const tabs = open('{\n\t"a": {\n\t\t"b": 1\n\t}\n}\n');
  tabs.edit(['a', 'c'], { d: [1, 2] });
  assert.equal(tabs.text, '{\n\t"a": {\n\t\t"b": 1,\n\t\t"c": {\n\t\t\t"d": [ 1, 2 ]\n\t\t}\n\t}\n}\n');
  const tight = open('{\n  "a": [1, 2],\n  "b": {\n    "c": 1\n  }\n}\n');
  tight.edit(['b', 'd'], [3, 4]);
  assert.match(tight.text, /"d": \[3, 4\]/);
  const minified = open('{"a":{"b":1},"c":[{"d":1}]}');
  minified.edit(['a', 'e'], [1, { f: 2 }]);
  minified.edit(['c', 1], { g: 3 }, { isArrayInsertion: true });
  assert.equal(minified.text, '{"a":{"b":1,"e":[1,{"f":2}]},"c":[{"d":1},{"g":3}]}');
});

test('array curto muda de tamanho sem abrir em várias linhas', () => {
  const doc = open('{\n  "uv": [ 1, 2 ],\n  "anims": [ "@a.b" ]\n}\n');
  doc.edit(['uv'], [1, 2, 3]);
  doc.edit(['anims'], ['@a.b', '@a.c']);
  assert.equal(doc.text, '{\n  "uv": [ 1, 2, 3 ],\n  "anims": [ "@a.b", "@a.c" ]\n}\n');
});

test('controle vazio dentro de uma linha continua em uma linha', () => {
  const doc = open('{\n  "c": [\n    { "a@b.c": {} }\n  ],\n  "d": {}\n}\n');
  doc.edit(['c', 0, 'a@b.c', 'size'], [1, 2]);
  assert.match(doc.text, /\{ "a@b\.c": \{ "size": \[ 1, 2 \] \} \}/);
  doc.edit(['d', 'e'], 1);
  assert.match(doc.text, /"d": \{\n    "e": 1\n  \}\n/);
});

test('comentário de linha nunca engole o que vem depois', () => {
  const swapped = open('{ "a": [ 1, // um\n 2 ] }');
  swapped.edit(['a'], [{ x: 2 }, 1]);
  assert.deepEqual(swapped.data.a, [{ x: 2 }, 1]);
  const moved = open('{\n  "a": [\n    { "x": 1 }, // um\n    { "y": 2 } ]\n}\n');
  moved.edit(['a'], [{ y: 2 }, { x: 1 }]);
  assert.deepEqual(moved.data.a, [{ y: 2 }, { x: 1 }]);
  assert.deepEqual(comments(moved.text), ['// um']);
  const added = open('{\n  "a": 1 // fim\n}\n');
  added.edit(['b'], 2);
  assert.equal(added.text, '{\n  "a": 1, // fim\n  "b": 2\n}\n');
});

test('vírgula final e comentários depois dela seguem válidos', () => {
  const doc = open('{\n  "a": [\n    1,\n    2, // dois\n  ],\n}\n');
  doc.edit(['a', 2], 3, { isArrayInsertion: true });
  assert.deepEqual(doc.data.a, [1, 2, 3]);
  assert.deepEqual(comments(doc.text), ['// dois']);
  doc.edit(['a', 2], undefined);
  doc.edit(['b'], true);
  assert.deepEqual(doc.data, { a: [1, 2], b: true });
});

test('chave repetida edita a ocorrência que vale no parse', () => {
  const doc = open('{\n  "a": 1,\n  "a": 2,\n  "b": 3\n}\n');
  doc.edit(['a'], 9);
  assert.equal(doc.text, '{\n  "a": 1,\n  "a": 9,\n  "b": 3\n}\n');
  assert.equal(doc.data.a, 9);
});

test('trocar a referência de herança mantém o texto e os comentários do controle', () => {
  const doc = open('{\n  "c": [\n    {\n      "a@x": {\n        // nota\n        "size": [ 1.0, 2 ]\n      }\n    }\n  ]\n}\n');
  doc.edit(['c'], [{ 'a@ns.x': { size: [1, 2] } }]);
  assert.equal(doc.text.includes('"a@ns.x"'), true);
  assert.deepEqual(comments(doc.text), ['// nota']);
  assert.equal(doc.text.includes('[ 1.0, 2 ]'), true);
});

test('mesmo resultado do modify em caminhos novos, índices e remoções', () => {
  const base = '{\n  "a": { "b": [ 1, 2 ] },\n  "c": 3\n}\n',
    cases = [
      [['a', 'b', 1], 9],
      [['a', 'b', 5], 9],
      [['a', 'z', 'y'], 1],
      [['x', 'y', 'z'], [1]],
      [['x', 0], 1],
      [['c'], undefined],
      [['a', 'b', 0], undefined],
      [['nada'], undefined],
      [[], { novo: true }],
    ];
  for (const [where, value] of cases) {
    const expected = parse(applyEdits(base, modify(base, where, value, {}))),
      actual = parse(patchJsonText(base, where, value));
    assert.deepEqual(actual, expected, JSON.stringify(where));
  }
  assert.throws(() => patchJsonText(base, ['c', 'd'], 1), /não existe/);
});

const moving = `{
  "lista": [
    {
      "a": {
        "controls": [
          // comentário x
          { "x": { "valor": 1.50 } }
        ]
      }
    },
    {
      "b": {
        "controls": [
          // comentário y
          { "y": { "valor": 2.0 } }
        ]
      }
    },
    {
      // comentário c
      "c": { "valor": 3.0 }
    }
  ]
}
`;
const entryOf = (doc, trail) => structuredClone(get(doc.data, trail));

test('item que muda de lista leva o próprio texto, qualquer que seja a ordem dos contêineres', () => {
  const later = open(moving),
    list = entryOf(later, ['lista']),
    x = list[0].a.controls.pop();
  list[1].b.controls.push(x);
  later.edit(['lista'], list);
  assert.deepEqual(later.data.lista, list);
  assert.deepEqual(comments(later.text).toSorted(), comments(moving).toSorted());
  assert.equal(later.text.includes('"valor": 1.50'), true);
  const earlier = open(moving),
    other = entryOf(earlier, ['lista']),
    y = other[1].b.controls.pop();
  other[0].a.controls.unshift(y);
  earlier.edit(['lista'], other);
  assert.deepEqual(earlier.data.lista, other);
  assert.deepEqual(comments(earlier.text).toSorted(), comments(moving).toSorted());
  assert.equal(earlier.text.includes('"valor": 2.0'), true);
});

test('item que sobe para a lista do pai e item que desce para um contêiner levam o texto', () => {
  const up = open(moving),
    list = entryOf(up, ['lista']);
  list.push(list[0].a.controls.pop());
  up.edit(['lista'], list);
  assert.deepEqual(up.data.lista, list);
  assert.deepEqual(comments(up.text).toSorted(), comments(moving).toSorted());
  assert.equal(up.text.includes('"valor": 1.50'), true);
  const down = open(moving),
    other = entryOf(down, ['lista']),
    c = other.pop();
  other[1].b.controls.push(c);
  down.edit(['lista'], other);
  assert.deepEqual(down.data.lista, other);
  assert.deepEqual(comments(down.text).toSorted(), comments(moving).toSorted());
  assert.equal(down.text.includes('"valor": 3.0'), true);
});

const flowFixture = `{
  // raiz
  "namespace": "f",
  "main": {
    "type": "panel",
    "size": [ 300, 200 ],
    "controls": [
      // pilha
      {
        "pilha": {
          "type": "stack_panel",
          "size": [ 200, 100 ],
          "anchor_from": "top_left",
          "anchor_to": "top_left",
          "controls": [
            // primeiro
            { "a": { "type": "panel", "size": [ 50, 20.0 ] } },
            // segundo
            {
              "b": {
                "type": "image", // fundo
                "color": [ 1.0, 0.50, 0.25 ],
                "size": [ 60, 30 ]
              }
            }
          ]
        }
      }
    ]
  }
}
`;
const flowScene = doc => {
  const registry = new Registry();
  registry.set([doc.data]);
  return layout(doc.data, 'main', registry, 300, 200);
};

test('desanexar e reanexar levam o texto do controle entre a pilha e o painel', () => {
  const doc = open(flowFixture),
    item = flowScene(doc).items.find(n => n.runtimeName === 'b');
  doc.editMany(detachFlowPatch(doc, flowContext(item), item).patches);
  assert.deepEqual(comments(doc.text).toSorted(), comments(flowFixture).toSorted());
  assert.equal(doc.text.includes('[ 1.0, 0.50, 0.25 ]'), true);
  assert.equal(doc.text.includes('[ 50, 20.0 ]'), true);
  assert.deepEqual(doc.data.main.controls.map(entry => Object.keys(entry)[0]), ['pilha', 'b']);
  const scene = flowScene(doc),
    pilha = scene.items.find(n => n.runtimeName === 'pilha'),
    loose = scene.items.find(n => n.runtimeName === 'b');
  doc.editMany(reattachFlowPatch(doc, loose, pilha, { x: pilha.x + 10, y: pilha.y + 90 }));
  assert.deepEqual(comments(doc.text).toSorted(), comments(flowFixture).toSorted());
  assert.equal(doc.text.includes('[ 1.0, 0.50, 0.25 ]'), true);
  assert.deepEqual(doc.data.main.controls.map(entry => Object.keys(entry)[0]), ['pilha']);
});

const samplesRoot = vanillaRoot ? path.join(vanillaRoot, 'ui') : '';
const sampleSkip = fs.existsSync(samplesRoot) ? false : 'bloqueado pelo ambiente: defina STUDIO_SAMPLES com a pasta bedrock-samples';
const random = seed => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
function controlLists(value, trail = [], found = []) {
  if (Array.isArray(value)) value.forEach((item, i) => controlLists(item, [...trail, i], found));
  else if (value && typeof value === 'object')
    for (const [key, item] of Object.entries(value)) {
      if (key === 'controls' && Array.isArray(item) && item.length) found.push([...trail, key]);
      controlLists(item, [...trail, key], found);
    }
  return found;
}
function checkSample(name, text) {
  const next = random(name.length * 7919 + text.length);
  let data;
  try {
    data = open(text).data;
  } catch {
    return 0;
  }
  const lists = controlLists(data);
  if (!lists.length) return 0;
  let checks = 0;
  const pick = () => lists[Math.floor(next() * lists.length)];
  for (let round = 0; round < 3; round++) {
    const where = pick(),
      list = get(data, where),
      index = Math.floor(next() * list.length),
      doc = open(text),
      before = comments(text);
    const entry = { studio_novo: { type: 'panel', size: [1, 2] } };
    doc.editMany([{ path: [...where, index], value: entry, isArrayInsertion: true }]);
    const inserted = structuredClone(list);
    inserted.splice(index, 0, entry);
    assert.deepEqual(get(doc.data, where), inserted, name);
    assert.deepEqual(comments(doc.text), before, name + ' inserir');
    assert(lineDifference(text, doc.text).gone.length <= 1, name + ' inserir mudou outras linhas');

    const removedDoc = open(text);
    removedDoc.edit([...where, index], undefined);
    const removed = structuredClone(list);
    removed.splice(index, 1);
    assert.deepEqual(get(removedDoc.data, where), removed, name);
    assert(lineDifference(text, removedDoc.text).added.length <= 1, name + ' excluir mudou outras linhas');
    assert(comments(removedDoc.text).length <= before.length, name);
    for (const comment of comments(removedDoc.text)) assert(before.includes(comment), name);

    if (list.length > 1) {
      const swapped = structuredClone(list),
        other = (index + 1) % list.length;
      [swapped[index], swapped[other]] = [swapped[other], swapped[index]];
      const moved = open(text);
      moved.edit(where, swapped);
      assert.deepEqual(get(moved.data, where), swapped, name);
      assert.deepEqual(comments(moved.text).toSorted(), before.toSorted(), name + ' reordenar');
    }

    const property = open(text),
      target = [...where, index, Object.keys(list[index])[0], 'size'],
      old = get(data, target);
    if (Array.isArray(old) && old.length === 2) {
      property.edit(target, [12345, old[1]]);
      assert.deepEqual(get(property.data, target), [12345, old[1]], name);
      assert.deepEqual(comments(property.text), before, name + ' propriedade');
      const change = lineDifference(text, property.text);
      assert(change.gone.length <= 1 && change.added.length <= 1, name + ' propriedade mudou outras linhas');
    }
    checks++;
  }
  return checks;
}

test('samples oficiais: inserir, excluir, reordenar e mudar eixo preservam o resto do arquivo', { skip: sampleSkip }, () => {
  let checks = 0,
    withComments = 0;
  for (const file of fs.readdirSync(samplesRoot).filter(name => name.endsWith('.json'))) {
    const text = fs.readFileSync(path.join(samplesRoot, file), 'utf8');
    if (comments(text).length) withComments++;
    checks += checkSample(file, text);
  }
  assert(checks > 300, 'poucas operações conferidas: ' + checks);
  assert(withComments > 20, 'poucos arquivos com comentários: ' + withComments);
});

test('samples oficiais: hud_screen mantém os 66 comentários ao inserir, duplicar e reordenar', { skip: sampleSkip }, () => {
  const text = fs.readFileSync(path.join(samplesRoot, 'hud_screen.json'), 'utf8'),
    doc = open(text),
    total = comments(text).length,
    where = controlLists(doc.data).find(row => get(doc.data, row).length > 2),
    list = structuredClone(get(doc.data, where));
  doc.edit([...where, 1], { copia: Object.values(list[0])[0] }, { isArrayInsertion: true });
  assert(comments(doc.text).length >= total);
  doc.edit(where, [...structuredClone(get(doc.data, where))].reverse());
  assert(comments(doc.text).length >= total);
  doc.edit([...where, 0], undefined);
  assert.equal(get(doc.data, where).length, list.length);
});
test('REV-heranca-10: contêiner vazio com comentário de linha recebe o item na linha seguinte', () => {
  const text = '{\n  "a": [ 1, [ // nada\n ] ]\n}\n',
    result = patchJsonText(text, ['a', 1, 0], 7, { isArrayInsertion: true });
  assert.deepEqual(parse(result), { a: [1, [7]] });
  assert.ok(result.includes('// nada'));
});
