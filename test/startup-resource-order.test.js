import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

test('an archive selected at startup is indexed after the restored project', async () => {
  const read = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8');
  const source = read('src/app.js');
  const queue = source.match(/let indexing = Promise\.resolve\(\);\s*function inIndexOrder\(run\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(queue);
  assert.match(source, /const defaults = await inIndexOrder\(restoreDefaultSources\)/);
  assert.match(source, /const indexFolder = folder => inIndexOrder\(\(\) => indexNow\(folder\)\)/);
  let completeRestore;
  const restored = new Promise(resolve => { completeRestore = resolve; });
  const applied = [];
  const dispatch = vm.runInNewContext(queue + '\ninIndexOrder');
  const startup = dispatch(async () => { await restored; applied.push('saved pack'); });
  const importPack = dispatch(() => applied.push('newly imported pack'));
  assert.deepEqual(applied, []);
  completeRestore();
  await Promise.all([startup, importPack]);
  assert.deepEqual(applied, ['saved pack', 'newly imported pack']);
});
