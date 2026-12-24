import test from 'node:test';
import assert from 'node:assert/strict';
import { Document, Registry } from '../src/model.js';
import { layout } from '../src/layout.js';
import { parameterDefinition, planControlEdit } from '../src/referenced-editing.js';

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
test('INS-009: a instância ganha do $x|default do template', () => {
  const { scene } = fixture([{ 'um@botoes.botao': { '$button_text': 'Jogar' } }]),
    node = named(scene(), 'um'),
    origin = parameterDefinition(node, '$button_text');
  assert.equal(origin.property, '$button_text');
  assert.equal(origin.exact, true);
  assert.equal(origin.node.key, node.key);
  assert.deepEqual(origin.path, ['main', 'controls', 0, 'um@botoes.botao']);
});
test('default fica no dono mais externo, porque default interno só vale sem valor de fora', () => {
  const { scene } = fixture([{ 'um@botoes.botao': {} }]),
    current = scene(),
    origin = parameterDefinition(labels(current)[0], '$button_font_size');
  assert.equal(origin.node.runtimeName, 'um');
  assert.equal(origin.property, '$button_font_size|default');
  assert.equal(origin.exact, false);
});
test('repassar "$x": "$x" não declara nada', () => {
  const reference = {
      namespace: 'r',
      filho: { type: 'label', text: '$titulo', '$titulo': '$titulo' },
    },
    doc = new Document({
      text: JSON.stringify({
        namespace: 'r2',
        main: { type: 'panel', size: [10, 10], '$titulo': 'Oi', controls: [{ 'a@r.filho': {} }] },
      }),
    }),
    registry = new Registry();
  registry.set([doc.data, reference]);
  const scene = layout(doc.data, 'main', registry, 100, 100),
    origin = parameterDefinition(named(scene, 'a'), '$titulo');
  assert.equal(origin.node.runtimeName, 'main');
});
test('INS-009: parâmetro em instância herdada vira chave pai/filho só daquele botão', () => {
  const reference = {
      namespace: 'tela',
      painel: {
        type: 'panel',
        size: [300, 100],
        controls: [{ 'a@botoes.botao': { size: [100, 20] } }, { 'b@botoes.botao': { size: [100, 20] } }],
      },
    },
    owner = new Document({ text: '{ "namespace": "tela", "painel": { "alpha": 1 } }' }),
    registry = new Registry(),
    scene = () => {
      registry.set([owner.data, reference, buttons]);
      return layout(owner.data, 'painel', registry, 480, 270, {}, { retainStates: true });
    },
    protectedText = JSON.stringify([reference, buttons]),
    origin = parameterDefinition(named(scene(), 'a'), '$button_font_size');
  const plan = planControlEdit(owner, origin.node, { '$button_font_size': 'large' }, {});
  assert.equal(plan.key, 'painel/a');
  owner.editMany(plan.patches);
  const after = scene(),
    sizes = name =>
      [...new Set(labels(after).filter(n => n.path.join('/').includes(name + '@')).map(n => n.value.font_size))];
  assert.deepEqual(sizes('a'), ['large']);
  assert.deepEqual(sizes('b'), ['normal']);
  assert.equal(JSON.stringify([reference, buttons]), protectedText);
});
test('valor escrito mais perto ganha de um default escrito mais para fora', () => {
  const { scene } = fixture([
      { 'caixa': { type: 'panel', '$button_text|default': 'Fora', controls: [{ 'um@botoes.botao': { '$button_text': 'Dentro' } }] } },
    ]),
    label = labels(scene()).at(0),
    origin = parameterDefinition(label, '$button_text');
  assert.equal(origin.property, '$button_text');
  assert.equal(origin.node.runtimeName, 'um');
});
