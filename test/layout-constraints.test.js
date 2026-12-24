// Quem decide a posição de um filho de stack ou grid, e quando uma âncora não muda nada (INS-013).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  anchorEditWarning,
  constraintLines,
  layoutConstraints,
  propertyConstraint,
} from '../src/layout-constraints.js';

const child = parent => ({ key: 'c', value: { type: 'panel' }, parent: { key: 'p', name: 'box', value: parent } });

test('stack vertical sem use_child_anchors decide os dois eixos e a âncora não tem efeito', () => {
  const node = child({ type: 'stack_panel', orientation: 'vertical' }),
    constraints = layoutConstraints(node);
  assert.deepEqual(constraints.managed, [true, true]);
  assert.equal(constraints.name, 'box');
  assert(constraintLines(constraints).some(line => /use_child_anchors/.test(line)));
  assert(constraintLines(constraints).includes('Mudar a altura empurra os irmãos seguintes.'));
  assert.match(anchorEditWarning(node, undefined, 'top_right'), /sem efeito/);
  assert.match(propertyConstraint(node, 'anchor_from'), /Sem efeito/);
});

test('stack vertical com use_child_anchors: a âncora vale na horizontal', () => {
  const node = child({ type: 'stack_panel', orientation: 'vertical', use_child_anchors: true }),
    constraints = layoutConstraints(node);
  assert.deepEqual(constraints.managed, [false, true]);
  assert(constraintLines(constraints).includes('Com use_child_anchors, as âncoras valem só na horizontal.'));
  assert.equal(anchorEditWarning(node, 'center', 'top_right'), '');
  assert.match(anchorEditWarning(node, 'top_right', 'bottom_right'), /sem efeito/);
  assert.match(propertyConstraint(node, 'anchor_to'), /horizontal/);
});

test('grid decide os dois eixos; fora de stack e grid não há restrição', () => {
  assert.deepEqual(layoutConstraints(child({ type: 'grid' })).managed, [true, true]);
  assert.match(anchorEditWarning(child({ type: 'grid' }), 'center', 'bottom_left'), /sem efeito/);
  assert.equal(layoutConstraints(child({ type: 'panel' })), null);
  assert.equal(anchorEditWarning(child({ type: 'panel' }), 'center', 'top_left'), '');
  assert.equal(propertyConstraint(child({ type: 'grid' }), 'offset'), '');
});
