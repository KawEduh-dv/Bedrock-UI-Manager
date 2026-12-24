import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parse } from 'jsonc-parser';

const { exportFolder } = createRequire(import.meta.url)('../folder-export.cjs');

async function exported(t, text, uiFiles) {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-ui-defs-'));
  t.after(() => fs.rm(temp, { recursive: true, force: true }));
  // Desde fix/exportacao, entra no catálogo toda UI exportada com namespace, em ordem alfabética.
  const files = [...new Set([...uiFiles, 'ui/a.json', 'ui/b.json'])].map(relative => ({
    relative,
    text: uiFiles.includes(relative) ? JSON.stringify({ namespace: 'n' + relative.length }) : '{}',
  }));
  if (text !== null) files.push({ relative: 'ui/_ui_defs.json', text });
  const result = await exportFolder({ parent: temp, files, uiFiles });
  return fs.readFile(path.join(result.path, 'ui/_ui_defs.json'), 'utf8');
}

test('exportar acrescenta só o que falta no catálogo e mantém comentários e literais', async t => {
  const source =
    '{\n  // lista\n  "ui_defs": [\n    "ui/a.json", // tela a\n    /* tela b */\n    "ui/b.json"\n  ],\n  "extra": 1.50\n}\n';
  assert.equal(
    await exported(t, source, ['ui/a.json', 'ui/novo.json']),
    source.replace('"ui/b.json"\n', '"ui/b.json",\n    "ui/novo.json"\n'),
  );
});

test('catálogo que já lista tudo sai igual ao original', async t => {
  const source = '{\n  // lista\n  "ui_defs": [ "ui/a.json" ]\n}\n';
  assert.equal(await exported(t, source, ['ui/a.json']), source);
});

test('arquivo novo entra depois dos existentes, em ordem alfabética', async t => {
  const text = await exported(t, '{\n  "ui_defs": [\n    "ui/a.json"\n  ]\n}\n', ['ui/z.json', 'ui/b.json']);
  assert.deepEqual(parse(text).ui_defs, ['ui/a.json', 'ui/b.json', 'ui/z.json']);
});

test('pack sem catálogo ganha um novo', async t => {
  assert.deepEqual(parse(await exported(t, null, ['ui/a.json'])).ui_defs, ['ui/a.json']);
});
