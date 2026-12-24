import test from 'node:test';
import assert from 'node:assert/strict';
import { unreferencedDefinitions } from '../src/animation-chain.js';
import { animationRemoval } from '../src/animation-removal.js';

// REV2-animacoes-1: um segmento da cadeia que outra definição herda (chave `filho@ns.segmento`)
// continua em uso e não pode sair do arquivo ao excluir ou regravar a cadeia.
const inheritedData = () => ({
  namespace: 'm',
  head: { anim_type: 'alpha', from: 0, to: 1, duration: 1, next: '@m.seg' },
  seg: { anim_type: 'alpha', from: 1, to: 0, duration: 1 },
  'child@m.seg': { duration: 2 },
  panel: { type: 'panel', alpha: '@m.head', controls: [{ x: { type: 'image', alpha: '@m.child' } }] },
});

test('excluir a cadeia mantém o segmento que outra definição do arquivo herda', () => {
  const data = inheritedData(),
    removal = animationRemoval({ data, path: 'a.json' }, '@m.head', { documents: [data] }),
    removed = removal.patches.filter(patch => patch.value === undefined).map(patch => patch.path.join('.'));
  assert.ok(removed.includes('head'));
  assert.ok(!removed.includes('seg'), 'seg é base de child@m.seg e foi apagado');
});

test('segmento herdado por outro arquivo ou por controle aninhado não é abandonado', () => {
  const data = inheritedData();
  delete data['child@m.seg'];
  const other = { namespace: 'o', 'z@m.seg': { duration: 3 } };
  assert.deepEqual(
    unreferencedDefinitions({ data, candidates: ['seg'], replaced: { head: undefined }, documents: [data, other] }),
    [],
  );
  const nested = inheritedData();
  delete nested['child@m.seg'];
  nested.panel.controls.push({ 'y@seg': {} });
  assert.deepEqual(
    unreferencedDefinitions({ data: nested, candidates: ['seg'], replaced: { head: undefined } }),
    [],
  );
});

test('segmento que só os outros segmentos da cadeia herdam continua saindo', () => {
  const data = {
    namespace: 'm',
    head: { anim_type: 'alpha', from: 0, to: 1, duration: 1, next: '@m.seg' },
    seg: { anim_type: 'alpha', from: 1, to: 0, duration: 1, next: '@m.tail' },
    'tail@m.seg': { from: 0, to: 1 },
  };
  assert.deepEqual(
    unreferencedDefinitions({ data, candidates: ['seg', 'tail'], replaced: { head: undefined } }).sort(),
    ['seg', 'tail@m.seg'],
  );
});
