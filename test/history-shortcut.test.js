// UX-25: Ctrl+Shift+Z refaz, em vez de desfazer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { historyShortcut } from '../src/history-shortcut.js';

test('Ctrl+Z desfaz; Ctrl+Y e Ctrl+Shift+Z refazem', () => {
  assert.equal(historyShortcut({ ctrlKey: true, key: 'z' }), 'undo');
  assert.equal(historyShortcut({ ctrlKey: true, shiftKey: true, key: 'Z' }), 'redo');
  assert.equal(historyShortcut({ ctrlKey: true, shiftKey: true, key: 'z' }), 'redo');
  assert.equal(historyShortcut({ ctrlKey: true, key: 'y' }), 'redo');
  assert.equal(historyShortcut({ metaKey: true, shiftKey: true, key: 'Z' }), 'redo');
});

test('sem Ctrl ou com outra tecla não é atalho de histórico', () => {
  assert.equal(historyShortcut({ key: 'z' }), null);
  assert.equal(historyShortcut({ shiftKey: true, key: 'Z' }), null);
  assert.equal(historyShortcut({ ctrlKey: true, key: 's' }), null);
  assert.equal(historyShortcut({ ctrlKey: true, key: undefined }), null);
});
