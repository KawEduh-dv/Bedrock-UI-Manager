import test from 'node:test';
import assert from 'node:assert/strict';
import { Document, Registry } from '../src/model.js';
import { layout } from '../src/layout.js';
import { planControlEdit } from '../src/referenced-editing.js';
import { typographyChanges, typographyRows, typographyTarget } from '../src/control-typography.js';

// Botão no formato do vanilla: quatro estados, o mesmo label em cada um e parâmetros no template.
const buttons = {
  namespace: 'botoes',
  rotulo: {
    type: 'label',
    text: '$button_text',
    color: '$text_color',
    font_size: '$button_font_size',
    '$button_font_size|default': 'normal',
    font_scale_factor: '$button_font_scale_factor',
    '$button_font_scale_factor|default': 1,
    '$font_type|default': 'default',
    font_type: '$font_type',
    '$text_alignment|default': 'center',
    text_alignment: '$text_alignment',
  },
  estado: { type: 'panel', size: ['100%', '100%'], controls: [{ 'rotulo@botoes.rotulo': {} }] },
  botao: {
    type: 'button',
    size: [120, 30],
    '$button_text|default': '',
    '$button_font_size|default': 'normal',
    '$button_font_scale_factor|default': 1,
    '$default_text_color|default': [1, 1, 1],
    '$hover_text_color|default': [0.9, 0.9, 0.9],
    '$pressed_text_color|default': [0.8, 0.8, 0.8],
    '$locked_text_color|default': [0.5, 0.5, 0.5],
    default_control: 'default',
    hover_control: 'hover',
    pressed_control: 'pressed',
    locked_control: 'locked',
    controls: [
      { 'default@botoes.estado': { '$text_color': '$default_text_color' } },
      { 'hover@botoes.estado': { '$text_color': '$hover_text_color' } },
      { 'pressed@botoes.estado': { '$text_color': '$pressed_text_color' } },
      { 'locked@botoes.estado': { '$text_color': '$locked_text_color' } },
    ],
  },
};
function fixture(controls, namespace = 'jogo') {
  const owner = new Document({
      text: JSON.stringify({ namespace, main: { type: 'panel', size: [320, 180], controls } }),
    }),
    registry = new Registry(),
    scene = () => {
      registry.set([owner.data, buttons]);
      return layout(owner.data, 'main', registry, 480, 270, {}, { retainStates: true });
    };
  return { owner, scene };
}
const named = (scene, name) => scene.items.find(n => n.runtimeName === name);
const labels = scene => scene.items.filter(n => n.value.type === 'label');
test('INS-010: botão mostra o label de verdade e grava o parâmetro valendo nos quatro estados', () => {
  const { owner, scene } = fixture([{ 'um@botoes.botao': { '$button_text': 'Jogar', size: [100, 20] } }]),
    node = named(scene(), 'um'),
    target = typographyTarget(node),
    rows = typographyRows(target),
    row = name => rows.find(item => item.property === name);
  assert.equal(target.labels.length, 4);
  assert.equal(target.owner.key, node.key);
  assert.equal(row('text').value, 'Jogar');
  assert.deepEqual(row('text').parameters, ['$button_text']);
  assert.equal(row('font_size').value, 'normal');
  assert.deepEqual(row('font_size').parameters, ['$button_font_size']);
  assert.deepEqual(row('font_type').parameters, ['$font_type']);
  assert.deepEqual(row('text_alignment').parameters, ['$text_alignment']);
  assert.deepEqual(row('color').parameters, [
    '$default_text_color',
    '$hover_text_color',
    '$pressed_text_color',
    '$locked_text_color',
  ]);
  const before = owner.text.length,
    [change] = typographyChanges(row('font_size'), 'large');
  owner.editMany(planControlEdit(owner, change.node, change.properties, {}).patches);
  assert.deepEqual(
    labels(scene()).map(n => n.value.font_size),
    ['large', 'large', 'large', 'large'],
  );
  assert.equal(owner.data.main.controls[0]['um@botoes.botao'].controls, undefined);
  assert.ok(owner.text.length - before < 40);
});
test('selecionar o label de um estado edita o botão inteiro, não só aquele estado', () => {
  const { scene } = fixture([{ 'um@botoes.botao': {} }]),
    current = scene(),
    hover = labels(current).find(n => n.path.join('/').includes('hover@')),
    target = typographyTarget(hover);
  assert.equal(target.owner.runtimeName, 'um');
  assert.equal(target.labels.length, 4);
});
test('cor em todos os estados vai para cada parâmetro de estado', () => {
  const { owner, scene } = fixture([{ 'um@botoes.botao': {} }]),
    row = typographyRows(typographyTarget(named(scene(), 'um'))).find(item => item.property === 'color'),
    [change] = typographyChanges(row, [1, 0, 0]);
  owner.editMany(planControlEdit(owner, change.node, change.properties, {}).patches);
  assert.deepEqual(
    labels(scene()).map(n => n.value.color),
    Array(4).fill([1, 0, 0]),
  );
});
test('texto literal em botão próprio grava no label, sem trocar por parâmetro', () => {
  const { scene } = fixture([
      {
        meu: {
          type: 'button',
          size: [100, 20],
          default_control: 'a',
          hover_control: 'b',
          controls: [
            { a: { type: 'image' } },
            { b: { type: 'image' } },
            { nome: { type: 'label', text: 'Salvar', font_size: 'large' } },
          ],
        },
      },
    ]),
    target = typographyTarget(named(scene(), 'meu')),
    row = typographyRows(target).find(item => item.property === 'font_size');
  assert.equal(target.labels.length, 1);
  assert.deepEqual(row.parameters, []);
  assert.deepEqual(
    typographyChanges(row, 'small').map(change => change.properties),
    [{ font_size: 'small' }],
  );
});
test('botão feito à mão: pelo botão vale nos estados, pelo label vale só naquele label', () => {
  const state = (name, size) => ({
      [name]: {
        type: 'panel',
        size: ['100%', '100%'],
        controls: [{ nome: { type: 'label', text: 'Salvar', font_size: size } }],
      },
    }),
    { scene } = fixture([
      {
        meu: {
          type: 'button',
          size: [100, 20],
          default_control: 'a',
          hover_control: 'b',
          controls: [state('a', 'normal'), state('b', 'large')],
        },
      },
    ]),
    current = scene(),
    target = typographyTarget(named(current, 'meu')),
    row = typographyRows(target).find(item => item.property === 'font_size');
  assert.equal(target.labels.length, 2);
  assert.equal(typographyChanges(row, 'small').length, 2);
  assert.equal(typographyTarget(labels(current)[0]).labels.length, 1);
});
test('valor que vem de binding fica travado com explicação', () => {
  const { scene } = fixture([
      {
        t: {
          type: 'label',
          text: '#titulo',
          bindings: [{ binding_name: '#titulo', binding_name_override: '#text' }],
        },
      },
    ]),
    row = typographyRows(typographyTarget(named(scene(), 't'))).find(item => item.property === 'text');
  assert.match(row.locked, /jogo/);
  assert.throws(() => typographyChanges(row, 'x'), /jogo/);
});
test('painel sem texto não abre a seção de tipografia', () => {
  const { scene } = fixture([{ p: { type: 'panel', size: [10, 10] } }]);
  assert.equal(typographyTarget(named(scene(), 'p')), null);
});
