import assert from 'node:assert/strict';
import test from 'node:test';
import {
  controlsFrom,
  keyStroke,
  shortcutAction,
  panButton,
  shortcutConflict,
} from '../src/editor-controls.js';

test('default controls preserve middle-button pan and both redo shortcuts', () => {
  const controls = controlsFrom();
  assert.equal(panButton(controls, 'preview', 1), true);
  assert.equal(panButton(controls, 'preview', 2), false);
  assert.equal(shortcutAction({ key: 'y', ctrlKey: true }, controls), 'redo');
  assert.equal(shortcutAction({ key: 'Z', metaKey: true, shiftKey: true }, controls), 'redo');
});

test('remaps controls and prevents conflicts with defaults and platform navigation', () => {
  const controls = controlsFrom({ preview: 'right', keys: { save: 'Ctrl+F8', undo: null } });
  assert.equal(panButton(controls, 'preview', 1), false);
  assert.equal(panButton(controls, 'preview', 2), true);
  assert.equal(shortcutAction({ key: 's', ctrlKey: true }, controls), null);
  assert.equal(shortcutAction({ key: 'F8', ctrlKey: true }, controls), 'save');
  assert.equal(shortcutAction({ key: 'z', ctrlKey: true }, controls), null);
  assert.equal(shortcutConflict(controls, 'open', 'Ctrl+F8'), 'Salvar');
  assert.equal(keyStroke({ key: 'Tab', ctrlKey: true }), null);
  assert.equal(keyStroke({ key: 'x', ctrlKey: true, isComposing: true }), null);
});
