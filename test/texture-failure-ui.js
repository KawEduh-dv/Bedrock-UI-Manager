// TEX-16: imagem que não abre aparece para a pessoa, em português e com o que fazer. Vale para
// Diagnósticos, Inspector e prévia do Explorador, sem rejeição não tratada e sem texto técnico.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  GREEN,
  RED,
  clickControl,
  createPack,
  expandExplorer,
  image,
  imagePixel,
  launch,
  lockFile,
  near,
  openFromExplorer,
  openPack,
  png,
  sleep,
  tempDir,
  tga,
  until,
  writeAtomic,
} from './resource-watch-fixture.js';

const root = await tempDir('falha'),
  textures = path.join(root, 'textures', 'ui'),
  garbage = Buffer.from('isto não é uma imagem');
const names = ['boa', 'lixo', 'lixo_tga', 'nove', 'some', 'trava', 'ambos'];
await createPack(
  root,
  'falha',
  {
    'main.json': {
      namespace: 'falha',
      main: {
        type: 'panel',
        size: [320, 200],
        controls: names.map((name, index) => image(name, 'textures/ui/' + name, 10 + 42 * index, 10)),
      },
    },
  },
  {
    'textures/ui/boa.png': png(GREEN),
    'textures/ui/lixo.png': garbage,
    'textures/ui/lixo_tga.tga': Buffer.concat([garbage, garbage]),
    'textures/ui/nove.png': png(RED),
    'textures/ui/nove.json': '{ "nineslice_size": 4, ',
    'textures/ui/some.png': png(GREEN),
    'textures/ui/trava.png': png(GREEN),
    'textures/ui/ambos.png': png(RED),
    'textures/ui/ambos.tga': tga(GREEN),
    'ui/sumida.json': '{ "namespace": "sumida" }',
  },
);

const session = await launch('falha'),
  { p } = session;
const issues = () =>
  p.evaluate(() => [...document.querySelectorAll('#issues button')].map(row => row.textContent));
const hasIssue = async (pattern, ms = 6000) =>
  until(async () => (await issues()).find(text => pattern.test(text)), ms);
const lacksIssue = async (pattern, ms = 6000) =>
  until(async () => !(await issues()).some(text => pattern.test(text)), ms);
const technical = /cannot be decoded|ENOENT|EEXIST|EBUSY|no such file|file already exists|TGA truncad|Pixels TGA/;
const panel = () =>
  p.evaluate(() => {
    const target = document.getElementById('asset-preview'),
      image = target.querySelector(':scope > img');
    return { text: target.innerText, broken: !!image && !image.naturalWidth, image: !!image };
  });
const clickFile = async name => {
  await expandExplorer(p);
  await p.locator('#files .addon-file-row.is-file').filter({ hasText: name }).first().click();
  await sleep(350);
  return panel();
};
await p.evaluate(() => {
  window.rejected = [];
  window.addEventListener('unhandledrejection', event =>
    window.rejected.push(String(event.reason?.message || event.reason)),
  );
});

try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');

  // Diagnósticos: tudo aparece sem nenhum clique, com linha e com o que fazer.
  const png_ = await hasIssue(/textures\/ui\/lixo não abre/);
  assert.ok(png_, 'PNG corrompido sem diagnóstico: ' + (await issues()).join(' | '));
  assert.match(png_, /corrompido ou não é uma imagem/);
  assert.match(png_, /salve de novo em PNG ou TGA/);
  assert.match(png_, /^● \d+:\d+/, 'o erro aponta o lugar no JSON');
  const tga_ = await hasIssue(/textures\/ui\/lixo_tga não abre/);
  assert.ok(tga_, 'TGA corrompido sem diagnóstico');
  const sidecar = await hasIssue(/metadados da imagem textures\/ui\/nove/);
  assert.ok(sidecar, 'sidecar inválido sem diagnóstico: ' + (await issues()).join(' | '));
  assert.match(sidecar, /erro de JSON/);
  assert.match(sidecar, /nove\.json/);
  const twins = await hasIssue(/textura textures\/ui\/ambos tem mais de um arquivo/);
  assert.ok(twins, 'nome com duas extensões sem aviso');
  assert.match(twins, /ambos\.png, ambos\.tga/);
  assert.match(twins, /confira no Minecraft/);

  // Inspector: o mesmo motivo, em português.
  await clickControl(p, 'boa');
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(n => n.name === 'lixo'));
  });
  await sleep(300);
  const inspector = await p.evaluate(() => document.getElementById('inspector').innerText);
  assert.match(inspector, /corrompido ou não é uma imagem/, 'Inspector sem o motivo');
  assert.doesNotMatch(inspector, technical);

  // Explorador: PNG e TGA inválidos explicam o problema, e o painel não mostra imagem quebrada.
  let shown = await clickFile('lixo.png');
  assert.equal(shown.image, false, 'imagem quebrada no painel');
  assert.match(shown.text, /corrompido ou não é uma imagem/);
  assert.doesNotMatch(shown.text, /arraste na imagem/);
  shown = await clickFile('lixo_tga.tga');
  assert.equal(shown.image, false);
  assert.match(shown.text, /corrompido ou usa um formato/);
  assert.doesNotMatch(shown.text, technical);
  shown = await clickFile('nove.png');
  assert.match(shown.text, /Metadados com erro de JSON, ignorados/);

  // Arquivo apagado que ainda está na lista: a linha do Explorador continua clicável por um instante.
  await expandExplorer(p);
  await p.evaluate(() => {
    window.goneRow = [...document.querySelectorAll('#files .addon-file-row.is-file')].find(row =>
      row.textContent.includes('some.png'),
    );
  });
  await fs.rm(path.join(textures, 'some.png'));
  await p.evaluate(() => window.goneRow.click());
  await sleep(300);
  shown = await panel();
  assert.match(shown.text, /não encontrado no disco|não existe mais no disco/, 'clique em arquivo apagado: ' + shown.text);
  assert.doesNotMatch(shown.text, technical);
  const gone = await hasIssue(/Textura não encontrada nas fontes de recursos: textures\/ui\/some/);
  assert.ok(gone, 'arquivo apagado sem diagnóstico: ' + (await issues()).join(' | '));
  // O arquivo volta com o painel à vista: ele aparece sozinho, sem novo clique.
  await fs.writeFile(path.join(textures, 'some.png'), png(RED));
  assert.ok(
    await until(async () => near(await imagePixel(p, '#asset-preview > img'), RED), 6000),
    'o painel não voltou com o arquivo: ' + (await panel()).text,
  );
  assert.ok(await lacksIssue(/textures\/ui\/some/), 'o aviso do arquivo apagado não saiu');

  // O mesmo com um JSON: a ação falha e diz o motivo, sem texto do sistema.
  await p.evaluate(() => {
    window.goneRow = [...document.querySelectorAll('#files .addon-file-row.is-file')].find(row =>
      row.textContent.includes('sumida.json'),
    );
  });
  await fs.rm(path.join(root, 'ui', 'sumida.json'));
  await p.evaluate(() => window.goneRow.click());
  // Depois da fusão com fix/arquivos, a leitura recusada pelo processo principal chega com a frase
  // de DADOS-22, que já diz a ação, o motivo e o arquivo.
  const goneToast = () => p.locator('#toast').textContent();
  assert.ok(
    await until(async () => /não está mais neste caminho.*sumida\.json/.test(await goneToast()), 4000),
    'clique em JSON apagado: ' + (await goneToast()),
  );
  assert.doesNotMatch(await goneToast(), technical);
  await p.waitForFunction(() => !document.querySelector('dialog.operation-preview[open]'));

  // Editor interno com a imagem apagada: nada de texto do sistema.
  await fs.rm(path.join(textures, 'boa.png'));
  const editor = await p.evaluate(() =>
    window.studioTest.textureEditor.open({ reference: 'textures/ui/boa' }).then(
      () => 'abriu',
      error => error.message,
    ),
  );
  assert.match(editor, /não encontrado no disco|Textura não resolvida/, editor);
  assert.doesNotMatch(editor, technical);
  await fs.writeFile(path.join(textures, 'boa.png'), png(GREEN));
  assert.ok(await lacksIssue(/textures\/ui\/boa/), 'o aviso da imagem restaurada não saiu');

  // Arquivo travado além da paciência: a prévia segue com a imagem boa e avisa.
  await clickFile('trava.png');
  const hold = lockFile(path.join(textures, 'trava.png'), { holdMs: 7000 });
  await hold.locked;
  await p.evaluate(() => window.studioTest.assets.refreshImage('textures/ui/trava'));
  const locked = await hasIssue(/textures\/ui\/trava não pôde ser relida/, 6500);
  assert.ok(locked, 'arquivo travado sem aviso: ' + (await issues()).join(' | '));
  assert.match(locked, /em uso por outro programa/);
  await hold.released;
  assert.ok(await lacksIssue(/textures\/ui\/trava não pôde/, 8000), 'o aviso de trava não saiu');

  // Consertou o arquivo: o aviso sai e o painel volta sozinho.
  await clickFile('lixo.png');
  await writeAtomic(path.join(textures, 'lixo.png'), png(GREEN));
  assert.ok(await lacksIssue(/textures\/ui\/lixo não abre/), 'o erro não saiu depois do conserto');
  assert.ok(
    await until(async () => near(await imagePixel(p, '#asset-preview > img'), GREEN), 5000),
    'o painel não voltou sozinho: ' + (await panel()).text,
  );
  // Estragou um arquivo que estava à vista: o painel explica, em vez de mostrar imagem quebrada.
  await writeAtomic(path.join(textures, 'lixo.png'), garbage);
  assert.ok(
    await until(async () => /corrompido ou não é uma imagem/.test((await panel()).text), 5000),
    'o painel não acompanhou o arquivo estragado: ' + (await panel()).text,
  );
  assert.ok(await hasIssue(/textures\/ui\/lixo não abre/), 'o erro não voltou');

  // Sidecar consertado: o aviso sai.
  await writeAtomic(path.join(textures, 'nove.json'), '{ "nineslice_size": 4 }');
  assert.ok(await lacksIssue(/metadados da imagem textures\/ui\/nove/), 'o aviso do sidecar não saiu');

  // Importar por cima de um arquivo existente não mostra EEXIST.
  const source = await tempDir('falha-origem'),
    chosen = path.join(source, 'nova.png');
  await fs.writeFile(chosen, png(RED));
  await session.app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
  }, chosen);
  const refused = await p.evaluate(project =>
    window.studio
      .importImage({ project, relative: 'textures/ui/boa.png' })
      .then(() => 'importou', error => error.message),
    await p.evaluate(() => window.studioTest.assets.project),
  );
  assert.match(refused, /Já existe um arquivo em textures\/ui\/boa\.png/, refused);
  assert.match(refused, /Escolha outro nome/);
  assert.doesNotMatch(refused, technical);
  assert.deepEqual(await fs.readFile(path.join(textures, 'boa.png')), png(GREEN), 'o arquivo foi substituído');
  await fs.rm(source, { recursive: true, force: true });

  // Em inglês as mensagens também são traduzidas.
  await p.evaluate(() => window.studioTest.settings.set('language', 'en'));
  assert.ok(
    await until(async () => (await issues()).some(text => /The image textures\/ui\/lixo does not open/.test(text)), 4000),
    'mensagem sem tradução: ' + (await issues()).join(' | '),
  );

  assert.deepEqual(await p.evaluate(() => window.rejected), [], 'rejeição não tratada');
  assert.deepEqual(session.errors, [], 'erro de página');
  assert.doesNotMatch((await issues()).join('\n'), technical);
  console.log('ok: imagem que não abre aparece em linguagem clara, e o aviso sai quando o arquivo volta');
} finally {
  await session.close();
  await fs.rm(root, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
