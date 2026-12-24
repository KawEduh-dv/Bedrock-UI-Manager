import test from 'node:test';
import assert from 'node:assert/strict';
import { planOverflow } from '../src/toolbar-overflow.js';

// ANIM-30: a barra da timeline fica numa linha; o que não cabe vai para o botão Mais.
test('tudo cabe: nada sai da barra', () => {
  assert.deepEqual(planOverflow([{ width: 50, order: 2 }, { width: 50, order: 1 }], 200, { gap: 6 }), []);
});

test('sai primeiro a menor prioridade, contando o botão Mais e os espaços', () => {
  const items = [{ width: 32 }, { width: 120, order: 3 }, { width: 32, order: 1 }, { width: 66, order: 2 }, { width: 32 }];
  // 32+120+32+66+32 + 4*6 = 306. Com o Mais (32+6), tirar 32 (order 1) dá 274+38 = 312 > 280; tirar 66 dá 202+38 = 240.
  assert.deepEqual(planOverflow(items, 280, { gap: 6, moreWidth: 32 }), [2, 3]);
});

test('itens fixos nunca saem, e itens ocultos não contam', () => {
  const items = [{ width: 200 }, { width: 0, order: 1 }, { width: 100, order: 2 }, { width: 200 }];
  assert.deepEqual(planOverflow(items, 300, { gap: 0, moreWidth: 30 }), [2]);
});

test('largura da barra de 1024x640: os controles principais ficam', () => {
  // Larguras medidas na barra real (ANIM-30): Reproduzir, Parar, quadros, tempo, unidade, FPS, zoom,
  // Snap, Loop, modo, Ajustar tempo, Adicionar keyframe, Recolher, Maximizar, Auto-key.
  const items = [
    { width: 32 },
    { width: 32 },
    { width: 32, order: 10 },
    { width: 32, order: 9 },
    { width: 65, order: 13 },
    { width: 85, order: 6 },
    { width: 89, order: 5 },
    { width: 86, order: 4 },
    { width: 50, order: 7 },
    { width: 49, order: 8 },
    { width: 123, order: 12 },
    { width: 32, order: 3 },
    { width: 32 },
    { width: 32, order: 2 },
    { width: 32, order: 1 },
    { width: 66, order: 11 },
  ];
  const moved = planOverflow(items, 454, { gap: 6, moreWidth: 32 });
  for (const index of [0, 1, 12]) assert.ok(!moved.includes(index), 'item fixo saiu: ' + index);
  assert.ok(!moved.includes(4) && !moved.includes(10) && !moved.includes(15), 'tempo, modo ou Auto-key saiu: ' + moved);
  const kept = items.filter((_, i) => !moved.includes(i));
  assert.ok(kept.reduce((s, i) => s + i.width, 0) + 6 * kept.length + 32 <= 454);
});
