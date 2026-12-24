// Ciclo do pedido original, seção 11: Importar, Editar, Salvar, Reabrir, Exportar, Reimportar, Comparar.
// O pack vem de um MCPACK: a extração é a cópia de trabalho (decisão D6) e o arquivo original nunca muda.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { strToU8, zipSync } from 'fflate';
import { catalogText, manifestText, pngBytes, screenText, withApp } from './export-flow-helpers.js';

const original = zipSync({
  'manifest.json': strToU8(manifestText),
  'ui/_ui_defs.json': strToU8(catalogText),
  'ui/tela.json': strToU8(screenText),
  'textures/ui/foo.png': new Uint8Array(pngBytes),
});
const edited = screenText.replace('comentario da tela', 'comentario da tela editado');

await withApp('studio-export-ciclo-', async t => {
  const { p, temp } = t,
    mcpack = path.join(temp, 'original.mcpack');
  await fs.writeFile(mcpack, original);

  // Importar.
  const imported = await t.importArchive(mcpack);
  assert.equal(imported.role, 'archive');
  await t.openFile('ui/tela.json');
  assert.equal(await p.evaluate(() => window.studioTest.getDocument().readOnly), false);

  // Editar e salvar: Ctrl+S grava na cópia de trabalho, sem perguntar onde.
  await t.typeAfter('comentario da tela', ' editado');
  await t.stubSave(null);
  await t.ctrlS();
  await t.waitSaved('tela.json');
  assert.deepEqual(await t.saveDialogs(), [], 'Ctrl+S em pack importado não abre o diálogo de salvar');
  assert.equal(await fs.readFile(path.join(imported.root, 'ui', 'tela.json'), 'utf8'), edited);
  assert.deepEqual(new Uint8Array(await fs.readFile(mcpack)), original, 'o MCPACK original não muda');

  // Reabrir: o texto vem do disco, não da aba antiga.
  await p.locator('#tabs button', { hasText: 'tela.json' }).locator('.tab-close').click();
  await p.locator('#tabs button', { hasText: 'tela.json' }).waitFor({ state: 'detached' });
  await t.openFile('ui/tela.json');
  assert.equal(await p.evaluate(() => window.studioTest.getDocument().text), edited);

  // Exportar nos dois formatos.
  const zip = path.join(temp, 'saida.zip'),
    pack = path.join(temp, 'saida.mcpack');
  for (const file of [zip, pack]) {
    const result = await t.exportZip(file);
    assert.equal(result.blocked, false, result.text);
    assert.match(result.toast, /^ZIP exportado:/);
    const entries = await t.zipEntries(file);
    assert.deepEqual(Object.keys(entries).sort(), [
      'manifest.json',
      'textures/ui/foo.png',
      'ui/_ui_defs.json',
      'ui/tela.json',
    ]);
    assert.equal(Buffer.from(entries['ui/tela.json']).toString('utf8'), edited);
  }

  // Reimportar e comparar byte a byte com o que foi salvo.
  const second = await t.importArchive(pack);
  assert.notEqual(second.root, imported.root);
  const read = file => fs.readFile(path.join(second.root, file));
  assert.equal((await read('ui/tela.json')).toString('utf8'), edited);
  assert.equal((await read('manifest.json')).toString('utf8'), manifestText);
  assert.equal((await read('ui/_ui_defs.json')).toString('utf8'), catalogText);
  assert.deepEqual(await read('textures/ui/foo.png'), pngBytes);
  await t.openFile('ui/tela.json');
  assert.equal(await p.evaluate(() => window.studioTest.getDocument().data.main.prop_desconhecida.a[1]), 'b');

  // Edição ainda não salva também sai na exportação de um pack importado.
  await t.typeAfter('comentario da tela', ' sem salvar');
  const dirty = path.join(temp, 'suja.mcpack'),
    result = await t.exportZip(dirty);
  assert.equal(result.blocked, false, result.text);
  const output = Buffer.from((await t.zipEntries(dirty))['ui/tela.json']).toString('utf8');
  assert(output.includes('comentario da tela sem salvar editado'), output);
  assert.equal(await fs.readFile(path.join(second.root, 'ui', 'tela.json'), 'utf8'), edited);
  await p.evaluate(() => window.studioTest.getDocument().setText(window.studioTest.getDocument().saved));

  // UI nova num pack importado: o diálogo sugere a cópia de trabalho e a exportação registra o arquivo.
  await p.locator('#new').click();
  await t.stubSave('sugerido');
  await t.ctrlS();
  await p.waitForFunction(() => !window.studioTest.getDocument().dirty, null, { timeout: 30000 });
  const [suggested] = await t.saveDialogs();
  assert.equal(path.dirname(suggested), path.join(second.root, 'ui'));
  const created = 'ui/' + path.basename(suggested),
    last = path.join(temp, 'com_nova.mcpack'),
    withNew = await t.exportZip(last);
  assert.equal(withNew.blocked, false, withNew.text);
  const entries = await t.zipEntries(last);
  assert(entries[created], Object.keys(entries).join(', '));
  assert(
    Buffer.from(entries['ui/_ui_defs.json']).toString('utf8').includes(created),
    'a UI nova entra no catálogo do pack exportado',
  );
  assert(
    Buffer.from(entries['ui/_ui_defs.json']).toString('utf8').includes('// lista do pack'),
    'o catálogo mantém os comentários',
  );
  assert.deepEqual(new Uint8Array(await fs.readFile(mcpack)), original);
});
console.log(
  'PASS MCPACK importado: Ctrl+S grava na cópia de trabalho, reabrir lê o disco, ZIP e MCPACK saem dela, reimportar confere byte a byte e o arquivo original não muda.',
);
