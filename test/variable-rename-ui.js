// Renomear parâmetro de template no app real: as instâncias acompanham, a prévia lista todos os
// arquivos, um Ctrl+Z desfaz tudo e origem protegida recusa com a explicação à vista.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright';

const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'bui-variavel-'))),
  profile = path.join(temp, 'perfil'),
  reference = path.join(temp, 'referencia'),
  pack = path.join(temp, 'pack'),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
for (const folder of [profile, path.join(reference, 'ui'), path.join(pack, 'ui')])
  await fs.mkdir(folder, { recursive: true });
const title = { type: 'label', size: [100, 12] };
await fs.writeFile(
  path.join(reference, 'ui/alheio.json'),
  JSON.stringify({
    namespace: 'alheio',
    selo: { type: 'panel', '$selo_texto|default': 'Selo', controls: [{ texto: { ...title, text: '$selo_texto' } }] },
  }),
);
await fs.writeFile(
  path.join(pack, 'ui/common.json'),
  JSON.stringify(
    {
      namespace: 'common',
      card: {
        type: 'panel',
        '$card_title|default': 'Sem título',
        size: [120, 40],
        controls: [{ title: { ...title, text: '$card_title' } }],
      },
    },
    null,
    2,
  ),
);
await fs.writeFile(
  path.join(pack, 'ui/screen.json'),
  `{
  // Dois cartões com título próprio e um com o padrão
  "namespace": "screen",
  "main": {
    "type": "panel",
    "size": [ 320, 180 ],
    "controls": [
      { "card_a@common.card": { "$card_title": "Cartão A", "offset": [ -80, -50 ] } },
      { "card_b@common.card": { "$card_title": "Cartão B", "offset": [ 80, -50 ] } },
      { "card_c@common.card": { "offset": [ 0, 50 ] } },
      { "marca@alheio.selo": { "$selo_texto": "Meu selo" } }
    ]
  }
}
`,
);
await fs.writeFile(
  path.join(pack, 'manifest.json'),
  JSON.stringify({
    format_version: 2,
    header: {
      name: 'Variáveis',
      description: 'teste',
      uuid: '1b6a2f40-9d3c-4e27-8c11-52f6c3e0b7a1',
      version: [1, 0, 0],
      min_engine_version: [1, 21, 0],
    },
    modules: [{ type: 'resources', uuid: '7c52e1d0-34bb-4f0a-9e6d-0f1b8a4d2c33', version: [1, 0, 0] }],
  }),
);
await fs.writeFile(
  path.join(profile, 'resource-sources.json'),
  JSON.stringify({ sources: [{ root: reference }] }),
);
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + profile], env }),
  p = await app.firstWindow(),
  errors = [];
p.on('pageerror', error => errors.push(error.message));

const labels = () =>
    p.evaluate(() =>
      window.studioTest
        .getScene()
        .items.filter(n => n.value.type === 'label')
        .map(n => n.value.text),
    ),
  texts = () =>
    p.evaluate(() =>
      window.studioTest.variableSources().filter(row => /common|screen/.test(row.path)).map(row => row.text),
    ),
  center = p.getByRole('region', { name: 'Variáveis e Definições', exact: true }),
  search = center.getByRole('searchbox', { name: 'Pesquisar variáveis, definições ou registros', exact: true }),
  dialog = p.getByRole('dialog', { name: 'Renomear variável com segurança', exact: true });
const pick = async (name, label) => {
  await p.evaluate(name => window.studioTest.variableStudio.open(1, name), name);
  await center.locator('.variable-studio-entry', { hasText: label }).first().click();
};
const preview = async (name, label, next) => {
  await pick(name, label);
  await center.getByRole('button', { name: 'Renomear variável e referências', exact: true }).click();
  await dialog.getByRole('textbox', { name: 'Novo nome da variável', exact: true }).fill(next);
  await dialog.getByRole('button', { name: 'Calcular prévia da renomeação', exact: true }).click();
  await p.waitForTimeout(150);
};

try {
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.setViewportSize({ width: 1600, height: 1000 });
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] });
  }, pack);
  await p.evaluate(async () => {
    const t = window.studioTest;
    t.settings.set('preload', false);
    await t.openFolder(await window.studio.folder());
    const file = t.assets.files.find(row => row.relative === 'ui/screen.json');
    await t.prepareOpen(async () => t.addDocument(await window.studio.read(file.path)));
  });
  await p.waitForFunction(() => window.studioTest.getDocument().name === 'screen.json');
  await p.waitForFunction(() => window.studioTest.getScene().items.some(n => n.value.type === 'label'));
  const before = await labels();
  assert.deepEqual(before, ['Cartão A', 'Cartão B', 'Sem título', 'Meu selo']);

  // A lista mostra a chave da instância em uso, e Diagnósticos não acusa parâmetro legítimo.
  await p.evaluate(() => window.studioTest.variableStudio.open(1, '$card_title'));
  const rows = await center.locator('.variable-studio-entry').allTextContents();
  assert.equal(rows.length, 3);
  for (const row of rows) assert.doesNotMatch(row, / · 0 usos$/);
  await p.evaluate(() => window.studioTest.variableStudio.open(5, 'sem usos'));
  assert.doesNotMatch((await center.innerText()).replaceAll('\n', ' '), /\$card_title/);

  // A prévia lista os dois arquivos, e o resultado não muda o que aparece na tela.
  const originals = await texts();
  await preview('$card_title', 'Sem título', '$card_heading');
  const listed = await dialog.locator('pre').textContent();
  assert.match(listed, /common\.json · 1 declarações · 1 referências/);
  assert.match(listed, /screen\.json · 2 declarações · 0 referências/);
  await dialog.getByRole('button', { name: 'Aplicar renomeação revisada', exact: true }).click();
  await p.waitForTimeout(400);
  assert.deepEqual(await labels(), before);
  const screen = await p.evaluate(() => window.studioTest.getDocument().text);
  assert.match(screen, /"card_a@common\.card": \{ "\$card_heading": "Cartão A", "offset": \[ -80, -50 \] \}/);
  assert(screen.includes('// Dois cartões com título próprio e um com o padrão'));

  // Um Ctrl+Z desfaz os dois arquivos.
  await center.locator('input').first().focus();
  await p.keyboard.press('Control+z');
  await p.waitForTimeout(400);
  assert.deepEqual(await texts(), originals);
  assert.deepEqual(await labels(), before);

  // Parâmetro de definição protegida: a recusa aparece no diálogo e nada muda.
  await preview('$selo_texto', 'Meu selo', '$selo_novo');
  assert.equal(await dialog.locator('pre').textContent(), '');
  assert.match(await dialog.innerText(), /somente leitura.* · alheio\.json/);
  await dialog.getByRole('button', { name: 'Cancelar renomeação', exact: true }).click();
  assert.deepEqual(await texts(), originals);
  assert.deepEqual(await labels(), before);

  assert.deepEqual(errors, []);
  console.log('PASS renomear variável: instâncias acompanham, prévia completa, um Undo e recusa de origem protegida');
} finally {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())).catch(() => {});
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
