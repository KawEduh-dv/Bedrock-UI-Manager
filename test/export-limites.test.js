// O limite do editor diz até onde a prévia acompanha um arquivo, não que o JSON esteja errado. Um arquivo
// grande ou fundo continua sendo do pack: não aparece como quebrado nem barra a exportação.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { packJsonIssue, parseUI } from '../src/model.js';
import { projectExportPlan } from '../src/folder-export-plan.js';
import { finishExportEntries } from '../export-entries.mjs';
import { maxDocumentChars, maxDocumentObjects, maxNestingDepth } from '../src/document-limits.js';

const { exportEntries } = createRequire(import.meta.url)('../folder-export.cjs');

const manifest = JSON.stringify({
  format_version: 2,
  header: { name: 'Pack', uuid: '1140b38c-2796-470e-8f42-3e5b32f273ce', version: [1, 0, 0] },
  modules: [{ type: 'resources', uuid: '1fd6dd71-35a8-458d-916d-4a7e35bef8be', version: [1, 0, 0] }],
});
const nested = depth =>
  '{"namespace":"fundo","main":{"type":"panel","x":' + '['.repeat(depth) + ']'.repeat(depth) + '}}';
const extremes = () => ({
  'ui/muitos.json':
    '{"namespace":"muitos","main":{"type":"panel","x":[' +
    '{},'.repeat(maxDocumentObjects) +
    '{}]}}',
  'ui/grande.json':
    '{"namespace":"grande","main":{"type":"panel","x":"' + 'a'.repeat(maxDocumentChars) + '"}}',
  'ui/fundo.json': nested(maxNestingDepth + 1),
});

test('JSON acima do limite do editor não conta como arquivo quebrado do pack', () => {
  for (const [relative, text] of Object.entries(extremes())) {
    const parsed = parseUI(text);
    assert.equal(parsed.unread, true, relative);
    assert.equal(packJsonIssue(relative, parsed), undefined, relative);
  }
  assert.equal(packJsonIssue('ui/quebrado.json', parseUI('{"namespace":')).code !== undefined, true);
});

test('pack com JSON acima do limite do editor exporta, com o arquivo inteiro', async t => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-export-limites-')));
  t.after(() => fs.rm(root, { recursive: true, force: true, maxRetries: 5 }));
  await fs.mkdir(path.join(root, 'ui'));
  await fs.writeFile(path.join(root, 'manifest.json'), manifest);
  const texts = [{ path: path.join(root, 'manifest.json'), text: manifest }],
    files = [{ path: texts[0].path, relative: 'manifest.json', source: root, role: 'project' }];
  for (const [relative, text] of Object.entries(extremes())) {
    const file = path.join(root, ...relative.split('/'));
    await fs.writeFile(file, text);
    files.push({ path: file, relative, source: root, role: 'project' });
    texts.push({ path: file, text });
  }
  const project = { id: root, root, role: 'project', files, texts };
  const plan = projectExportPlan({ project: root, sources: new Map([[root, project]]) }, []);
  const { entries, registered } = await exportEntries({ sourceRoot: root, ...plan });
  for (const [relative, text] of Object.entries(extremes()))
    assert.equal(Buffer.from(entries.get(relative).data).length, text.length, relative);
  assert.deepEqual(registered, ['ui/fundo.json', 'ui/grande.json', 'ui/muitos.json']);
});

test('JSON fundo demais até para o leitor da exportação recusa com o nome do arquivo', () => {
  const entries = new Map([
    ['manifest.json', { relative: 'manifest.json', data: new TextEncoder().encode(manifest) }],
    ['ui/fundo.json', { relative: 'ui/fundo.json', data: new TextEncoder().encode(nested(300000)) }],
  ]);
  assert.throws(
    () => finishExportEntries(entries),
    error => error.message === 'JSON inválido. Corrija antes de exportar: ui/fundo.json',
  );
});
