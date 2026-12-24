import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const read = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const bridge = read('rust-app/bridge.js').replace('__COMMANDS__', '[]');
const preparation = read('scripts/prepare-rust-frontend.cjs');

function loadBridge(platform, testMode) {
  const installed = [];
  const window = { __studioPlatform: platform, __installFormCapture: host => installed.push(host) };
  vm.runInNewContext(bridge.replace('__TEST_MODE__', String(testMode)), {
    window,
    document: { addEventListener() {} },
    addEventListener() {},
  });
  window.studio.installFormCapture('test host');
  return { studio: window.studio, installed };
}

test('only desktop test mode mounts the in-game importer', () => {
  for (const [platform, testMode, enabled] of [
    ['desktop', false, false],
    ['android', false, false],
    ['android', true, false],
    ['desktop', true, true],
  ]) {
    const { studio, installed } = loadBridge(platform, testMode);
    assert.equal(studio.liveUiImportEnabled, enabled);
    assert.deepEqual(installed, enabled ? ['test host'] : []);
  }
});

test('the packaged home action follows the same switch', () => {
  const start = preparation.indexOf('const homeActions=');
  const end = preparation.indexOf('// Check for a newer official library', start);
  assert.ok(start >= 0 && end > start);
  for (const enabled of [false, true]) {
    const context = {
      code: 'this.button("Action Form por título","button",()=>this.action("new-action-form")),this.button("Abrir arquivo","open",()=>{})',
      window: { studio: { liveUiImportEnabled: enabled } },
    };
    vm.runInNewContext(preparation.slice(start, end), context);
    const actions = vm.runInNewContext('function list(){return [' + context.code + ']} list.call({button: label => label})', context);
    assert.deepEqual(Array.from(actions), enabled
      ? ['Action Form por título', 'Importar do jogo', 'Abrir arquivo']
      : ['Action Form por título', 'Abrir arquivo']);
  }
});
