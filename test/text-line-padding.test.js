import test from 'node:test';
import assert from 'node:assert/strict';
import { textStyle, DEFAULT_LINE_PADDING } from '../src/text.js';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';

// FID-05: line_padding 0 é valor explícito, não ausência.
test('line_padding 0 dá linha menor que line_padding 1 e que o padrão', () => {
  const zero = textStyle({ line_padding: 0 }).lineHeight,
    one = textStyle({ line_padding: 1 }).lineHeight,
    omitted = textStyle({}).lineHeight;
  assert.equal(zero, 10);
  assert.equal(one, 11);
  assert.equal(omitted, 10 + DEFAULT_LINE_PADDING);
  assert.ok(zero < one);
  assert.equal(textStyle({ line_padding: '$x' }).lineHeight, omitted);
});

test('label de duas linhas com line_padding 0 é mais baixo que sem line_padding', () => {
  const height = extra => {
    const data = {
      namespace: 'fid05',
      main: {
        type: 'panel',
        size: [200, 100],
        controls: [{ leaf: { type: 'label', text: 'a\nb', size: [100, 'default'], ...extra } }],
      },
    };
    return layout(data, 'main', new Registry([data]), 200, 100, {}, { retainStates: true }).items.find(
      n => n.runtimeName === 'leaf',
    ).h;
  };
  assert.equal(height({ line_padding: 0 }), 20);
  assert.ok(height({ line_padding: 0 }) < height({}));
});
