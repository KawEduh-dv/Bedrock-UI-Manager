// D15 e D16: pai do controle novo e contêiner sob o ponteiro, sobre uma cena montada
// pelo layout real.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';
import { insertionContainer, smallestContainerAt, containerOf } from '../src/insertion-parent.js';

function scene() {
  const data = {
      namespace: 'pai',
      main: {
        type: 'panel',
        size: [400, 300],
        controls: [
          {
            painel: {
              type: 'panel',
              size: [200, 150],
              anchor_from: 'top_left',
              anchor_to: 'top_left',
              offset: [10, 10],
              controls: [
                { imagem: { type: 'image', size: [50, 50], anchor_from: 'top_left', anchor_to: 'top_left' } },
                { texto: { type: 'label', text: 'a', size: [60, 10], anchor_from: 'top_left', anchor_to: 'top_left', offset: [60, 0] } },
                { botao: { type: 'button', size: [60, 20], anchor_from: 'top_left', anchor_to: 'top_left', offset: [0, 60] } },
              ],
            },
          },
          { pilha: { type: 'stack_panel', size: [100, 100], anchor_from: 'top_left', anchor_to: 'top_left', offset: [250, 10], controls: [{ item: { type: 'image', size: [100, 20] } }] } },
          { grade: { type: 'grid', size: [100, 100], grid_dimensions: [2, 2], anchor_from: 'top_left', anchor_to: 'top_left', offset: [250, 150], controls: [{ cel: { type: 'label', text: 'x', size: [50, 50], grid_position: [0, 0] } }] } },
        ],
      },
    },
    registry = new Registry();
  registry.set([data]);
  const result = layout(data, 'main', registry, 400, 300),
    by = name => result.items.find(n => n.runtimeName === name);
  return { items: result.items, by };
}

test('imagem, texto e botão selecionados devolvem o painel que os contém', () => {
  const { items, by } = scene();
  for (const name of ['imagem', 'texto', 'botao'])
    assert.equal(insertionContainer(items, by(name)).runtimeName, 'painel', name);
  // Dentro de stack e grid, o filho folha sobe para o layout.
  assert.equal(insertionContainer(items, by('item')).runtimeName, 'pilha');
  assert.equal(insertionContainer(items, by('cel')).runtimeName, 'grade');
  assert.equal(insertionContainer(items, by('painel')).runtimeName, 'painel');
  assert.equal(insertionContainer(items, null).runtimeName, 'main');
  assert.equal(containerOf(by('botao')).runtimeName, 'painel');
});

test('retângulo que começa fora do contêiner escolhido vai para o menor contêiner sob o ponteiro', () => {
  const { items, by } = scene(),
    pilha = by('pilha'),
    painel = by('painel');
  assert.equal(insertionContainer(items, by('imagem'), { x: painel.x + 100, y: painel.y + 100 }).runtimeName, 'painel');
  assert.equal(insertionContainer(items, by('imagem'), { x: pilha.x + 5, y: pilha.y + 5 }).runtimeName, 'pilha');
  assert.equal(insertionContainer(items, painel, { x: 390, y: 290 }).runtimeName, 'main');
});

test('clique sem pintura escolhe o menor contêiner, nunca a raiz quando ela é recusada', () => {
  const { items, by } = scene(),
    painel = by('painel');
  assert.equal(smallestContainerAt(items, { x: painel.x + 150, y: painel.y + 120 }, { root: false }).runtimeName, 'painel');
  assert.equal(smallestContainerAt(items, { x: 390, y: 290 }, { root: false }), null);
  assert.equal(smallestContainerAt(items, { x: 390, y: 290 }).runtimeName, 'main');
  assert.equal(
    smallestContainerAt(items, { x: painel.x + 150, y: painel.y + 120 }, { accept: n => n.runtimeName !== 'painel' }).runtimeName,
    'main',
  );
});

// UX-33: numa tela com screen > panel de 100%, o painel de tela cheia ocupa a raiz inteira e capturava
// o clique em área vazia. Contêiner que cobre a raiz inteira conta como a raiz: o clique sem pintura
// limpa a seleção (D16). O painel menor dentro dele continua respondendo, e o Desenhar continua
// pondo o controle novo no painel de tela cheia.
test('painel de tela cheia filho da raiz não captura o clique em área vazia', () => {
  const data = {
      namespace: 'tela',
      main: {
        type: 'screen',
        controls: [
          {
            cheio: {
              type: 'panel',
              size: ['100%', '100%'],
              controls: [
                {
                  todo: {
                    type: 'panel',
                    size: ['100%', '100%'],
                    controls: [{ menor: { type: 'panel', size: [80, 40], anchor_from: 'top_left', anchor_to: 'top_left', offset: [10, 10] } }],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    registry = new Registry();
  registry.set([data]);
  const { items } = layout(data, 'main', registry, 400, 300),
    by = name => items.find(n => n.runtimeName === name),
    menor = by('menor');
  assert.equal(smallestContainerAt(items, { x: 300, y: 250 }, { root: false }), null);
  assert.equal(smallestContainerAt(items, { x: menor.x + 5, y: menor.y + 5 }, { root: false }).runtimeName, 'menor');
  assert.equal(insertionContainer(items, null, { x: 300, y: 250 }).runtimeName, 'main');
  assert.equal(insertionContainer(items, by('todo'), { x: 300, y: 250 }).runtimeName, 'todo');
});
