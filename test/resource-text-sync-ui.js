// Texto alterado fora do app: dependência e documento aberto seguem o disco, edição local nunca é
// sobrescrita, o conflito fica registrado e a gravação do próprio app não vira conflito.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createPack, launch, openFromExplorer, openPack, tempDir, until } from './resource-watch-fixture.js';

const root = await tempDir('texto');
const documents = {
  'main.json': { namespace: 'main', 'root@shared.base': {} },
  'shared.json': {
    namespace: 'shared',
    base: { type: 'panel', size: [200, 100], controls: [{ 'caption@third.label': {} }] },
  },
  'third.json': { namespace: 'third', label: { type: 'label', text: 'Texto compartilhado', size: [120, 20] } },
};
await createPack(root, 'texto', documents);
const ui = name => path.join(root, 'ui', name);
const writeDocument = name => fs.writeFile(ui(name), JSON.stringify(documents[name]));

const session = await launch('texto'),
  { p } = session;
const width = () =>
  p.evaluate(() => window.studioTest.getScene().items.find(n => n.runtimeName === 'root')?.w);
const text = () => p.evaluate(() => window.studioTest.getDocument().text);
const conflicts = () =>
  p.evaluate(() => window.studioTest.preparation.external.filter(row => row.reason.includes('Conflito')).length);
const misses = () => p.evaluate(() => window.studioTest.resourceParseStats.misses);
try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  await p.waitForFunction(() => window.studioTest.preparation.phase === 'ready', null, { timeout: 60000 });
  assert.equal(await width(), 200);

  // Dependência que nem está aberta: a prévia segue o disco, lendo só esse arquivo.
  const before = await misses();
  documents['shared.json'].base.size = [240, 100];
  await writeDocument('shared.json');
  assert.ok(await until(async () => (await width()) === 240, 6000), 'a dependência não chegou à prévia');
  assert.equal(await misses(), before + 1, 'leu mais do que o arquivo alterado');

  // Edição local continua intacta quando a dependência muda.
  const local = await p.evaluate(() => {
    const t = window.studioTest;
    t.getDocument().edit(['root@shared.base', 'offset'], [3, 0]);
    t.render();
    return t.getDocument().text;
  });
  documents['shared.json'].base.size = [260, 100];
  await writeDocument('shared.json');
  assert.ok(await until(async () => (await width()) === 260, 6000), 'a dependência parou de chegar à prévia');
  assert.equal(await text(), local, 'a edição local mudou com a dependência');

  // O próprio documento muda fora do app: o texto local fica e o conflito é registrado.
  await fs.writeFile(ui('main.json'), JSON.stringify({ ...documents['main.json'], external: true }));
  assert.ok(await until(async () => (await conflicts()) > 0, 6000), 'o conflito não foi registrado');
  assert.equal(await text(), local, 'o disco sobrescreveu a edição local');

  // Sem edição pendente, o documento aberto segue o disco e fica limpo.
  await openFromExplorer(session, 'third.json');
  documents['third.json'].label.text = 'Texto novo';
  await writeDocument('third.json');
  const disk = JSON.stringify(documents['third.json']);
  assert.ok(await until(async () => (await text()) === disk, 6000), 'o documento aberto não seguiu o disco');
  assert.equal(await p.evaluate(() => window.studioTest.getDocument().dirty), false);

  // A gravação do próprio app volta como evento e não pode virar conflito nem mudar o texto.
  const conflictsBefore = await conflicts(),
    events = await p.evaluate(() => window.studioTest.preparation.externalEvents);
  const saved = await p.evaluate(() => {
    const t = window.studioTest;
    t.getDocument().edit(['label', 'size'], [130, 20]);
    t.render();
    document.getElementById('save').click();
    return t.getDocument().text;
  });
  assert.ok(
    await until(async () => (await fs.readFile(ui('third.json'), 'utf8')) === saved, 6000),
    'o app não gravou',
  );
  assert.ok(
    await until(
      () => p.evaluate(events => window.studioTest.preparation.externalEvents > events, events),
      6000,
    ),
    'a gravação do app não voltou como evento',
  );
  assert.ok(await until(() => p.evaluate(() => !window.studioTest.getDocument().dirty), 4000));
  assert.equal(await text(), saved);
  assert.equal(await conflicts(), conflictsBefore, 'a gravação do próprio app virou conflito');

  // Documento novo salvo fora das fontes passa a ser vigiado a partir da primeira gravação.
  const outside = await tempDir('texto-fora'),
    target = path.join(outside, 'novo_salvo.json');
  await session.app.evaluate(({ dialog }, target) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: target });
  }, target);
  await p.evaluate(() => {
    window.studioTest.addDocument({
      text: JSON.stringify({ namespace: 'novo', main: { type: 'panel', size: [21, 21] } }),
      name: 'novo.json',
    });
  });
  await p.locator('#save').click();
  await p.waitForFunction(() => !!window.studioTest.getDocument().path, null, { timeout: 6000 });
  const outsideFile = await p.evaluate(() => window.studioTest.getDocument().path);
  assert.ok(
    await until(
      () =>
        p.evaluate(file => window.studioTest.assets.watchedDocuments.includes(file), outsideFile),
      3000,
    ),
    'o documento salvo pela primeira vez ficou sem vigilância',
  );
  const rewritten = JSON.stringify({ namespace: 'novo', main: { type: 'panel', size: [22, 22] } });
  await fs.writeFile(target, rewritten);
  assert.ok(await until(async () => (await text()) === rewritten, 4000), 'o documento salvo não seguiu o disco');
  await fs.rm(outside, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
  assert.deepEqual(session.errors, []);
  console.log('PASS dependência e documento seguem o disco, edição local fica e salvar não gera conflito');
} finally {
  await session.close();
  await fs.rm(root, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
