import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, scope, expressionLexicalIssue } from '../src/expression.js';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';

// FID-10: palavras sem aspas são operandos de texto nas expressões nativas.
// Casos tirados de storage_management.json, storage_management_popup.json,
// non_xbl_user_management_screen.json e thanks_for_testing_screen.json.
test('palavra sem aspas é texto na comparação', () => {
  assert.equal(evaluate('($button_state = hover)', { $button_state: 'hover' }), true);
  assert.equal(evaluate('($button_state = default)', { $button_state: 'hover' }), false);
  assert.equal(evaluate('(not $checked_state and $button_state = default)', { $checked_state: false, $button_state: 'default' }), true);
  assert.equal(evaluate('($modal_dialog_popup_size = small)', { $modal_dialog_popup_size: 'large' }), false);
  assert.equal(
    evaluate('(($tab_state = checked_hover) or ($tab_state = checked))', { $tab_state: 'checked' }),
    true,
  );
});

test('palavra sem aspas é texto na concatenação', () => {
  assert.equal(evaluate('($panel_prefix + _panel)', { $panel_prefix: 'world' }), 'world_panel');
  assert.equal(evaluate("('#' + $panel_prefix + _size)", { $panel_prefix: 'world' }), '#world_size');
  assert.equal(
    evaluate("('#sub_' + $panel_prefix + _ + $binding_name)", { $panel_prefix: 'pack', $binding_name: 'name' }),
    '#sub_pack_name',
  );
  assert.equal(evaluate('(button. + $filter_prefix + _dropdown_exit)', { $filter_prefix: 'sort' }), 'button.sort_dropdown_exit');
});

test('o diagnóstico deixa de recusar palavras sem aspas', () => {
  assert.equal(expressionLexicalIssue('($button_state = hover)'), null);
  assert.equal(expressionLexicalIssue("('#' + $panel_prefix + _checkVisible)"), null);
  // and/or continuam operadores, não palavras.
  assert.equal(evaluate('(true and false)'), false);
  assert.equal(evaluate('(and)'), '(and)');
});

test('variables em objeto vale como lista de um item (exemplo da wiki)', () => {
  const on = scope({ $var_condition: true }, {
    '$el_size|default': ['100%', 20],
    variables: { requires: '$var_condition', $el_size: ['100%', 30] },
  });
  assert.deepEqual(on.$el_size, ['100%', 30]);
  const off = scope({ $var_condition: false }, {
    '$el_size|default': ['100%', 20],
    variables: { requires: '$var_condition', $el_size: ['100%', 30] },
  });
  assert.deepEqual(off.$el_size, ['100%', 20]);
});

test('layout: visible com palavra sem aspas oculta o controle', () => {
  const data = {
    namespace: 'fid10',
    main: {
      type: 'panel',
      size: [100, 100],
      $state: 'hover',
      controls: [
        { shown: { type: 'image', size: [10, 10], visible: '($state = hover)' } },
        { hidden: { type: 'image', size: [10, 10], visible: '($state = default)' } },
        {
          sized: {
            type: 'image',
            size: '$el_size',
            '$el_size|default': [5, 5],
            variables: { requires: '($state = hover)', $el_size: [40, 20] },
          },
        },
      ],
    },
  };
  const scene = layout(data, 'main', new Registry([data]), 100, 100, {}, { retainStates: true });
  const byName = (name) => scene.items.find((n) => n.runtimeName === name);
  assert.notEqual(byName('shown')?.visible, false);
  assert.ok(!byName('hidden') || byName('hidden').visible === false);
  assert.equal(byName('sized').w, 40);
  assert.equal(byName('sized').h, 20);
});
