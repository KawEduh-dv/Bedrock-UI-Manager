// TEX-18: chegar ao editor externo não tem barreira. Imagem acima do limite do editor interno avisa
// e abre pelo Inspector, o programa fica lembrado, dá para trocá-lo, e sumir com ele só pede outro.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fakeEditor } from './fake-image-editor-fixture.js';
import {
  BLUE,
  GREEN,
  RED,
  clickControl,
  createPack,
  image,
  launch,
  openFromExplorer,
  openPack,
  png,
  showsColor,
  tempDir,
  until,
} from './resource-watch-fixture.js';

const root = await tempDir('acesso'),
  tools = await tempDir('acesso-programas'),
  first = await fakeEditor(path.join(tools, 'um'), 'Primeiro.exe'),
  second = await fakeEditor(path.join(tools, 'dois'), 'Segundo.exe'),
  verde = path.join(tools, 'verde.png'),
  azul = path.join(tools, 'azul.png');
await fs.writeFile(verde, png(GREEN, 1100, 1000));
await fs.writeFile(azul, png(BLUE, 1100, 1000));
await createPack(
  root,
  'acesso',
  {
    'main.json': {
      namespace: 'acesso',
      main: {
        type: 'panel',
        size: [320, 200],
        controls: [
          image('alvo', 'textures/ui/grande', 10, 10),
          {
            botao: {
              type: 'button',
              size: [60, 50],
              offset: [80, 10],
              anchor_from: 'top_left',
              anchor_to: 'top_left',
              default_control: 'normal',
              controls: [{ normal: { type: 'image', texture: 'textures/ui/estado', size: [40, 40] } }],
            },
          },
        ],
      },
    },
  },
  { 'textures/ui/grande.png': png(RED, 1100, 1000), 'textures/ui/estado.png': png(RED) },
);
const target = path.join(root, 'textures', 'ui', 'grande.png');
const session = await launch('acesso'),
  { p, app } = session;
const chooser = exe =>
  app.evaluate(({ dialog }, exe) => {
    globalThis.editorChoices ??= 0;
    dialog.showOpenDialog = async () => {
      globalThis.editorChoices++;
      return exe ? { canceled: false, filePaths: [exe] } : { canceled: true, filePaths: [] };
    };
  }, exe);
const choices = () => app.evaluate(() => globalThis.editorChoices);
const inspectorStatus = () =>
  p.evaluate(() => document.querySelector('.texture-inspector [role=status]')?.textContent || '');
const external = p
  .locator('.texture-image-actions')
  .getByRole('button', { name: 'Abrir no editor externo', exact: true });
try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await showsColor(p, 'alvo', RED, 8000), 'textura inicial não apareceu');
  await clickControl(p, 'alvo');

  // O editor interno recusa e diz o que fazer, e a ação segue à mão no Inspector.
  await p.locator('.texture-edit-thumbnail').first().click();
  assert.ok(
    await until(async () => /1100 × 1000.*editor externo/s.test(await inspectorStatus()), 3000),
    'a imagem grande não trouxe um aviso com o caminho a seguir: ' + (await inspectorStatus()),
  );
  assert.equal(await p.locator('dialog.texture-editor[open]').count(), 0);

  // Cancelar a escolha do programa não muda nada nem mostra erro.
  await chooser(null);
  await external.click();
  assert.ok(
    await until(async () => (await choices()) === 1, 3000),
    'a primeira abertura não pediu o programa',
  );
  assert.deepEqual(await first.launches(), []);

  // A imagem grande abre e volta atualizada.
  await chooser(first.exe);
  await first.configure({ mode: 'atomic', image: verde, delay: 300 });
  await external.click();
  assert.ok(
    await until(async () => (await first.saves()).length === 1, 10000),
    'a imagem grande não abriu: ' + JSON.stringify([await inspectorStatus(), await first.events()]),
  );
  assert.equal((await first.launches())[0][2], await fs.realpath(target));
  assert.ok(await showsColor(p, 'alvo', GREEN, 6000), 'a imagem grande não atualizou na prévia');
  assert.equal(await choices(), 2);
  assert.match(await inspectorStatus(), /Primeiro\.exe/);

  // Trocar pelas Configurações.
  await chooser(second.exe);
  await second.configure({ mode: 'direct', image: azul, delay: 300 });
  await p.locator('#settings').click();
  const settings = p.locator('.settings-dialog');
  await settings.getByText('Primeiro.exe').waitFor();
  await settings.getByRole('button', { name: 'Trocar editor externo', exact: true }).click();
  await settings.getByText('Segundo.exe').waitFor();
  assert.equal(await choices(), 3);
  await settings.locator('button').last().click();
  await external.click();
  assert.ok(await until(async () => (await second.saves()).length === 1, 5000), 'o programa novo não abriu');
  assert.equal((await first.launches()).length, 1, 'o programa antigo abriu de novo');
  assert.equal(await choices(), 3);
  assert.ok(await showsColor(p, 'alvo', BLUE, 6000), 'a edição do programa novo não apareceu');

  // Programa apagado: pede outro, sem erro cru.
  await fs.rm(second.exe);
  await chooser(first.exe);
  await first.configure({ mode: 'direct', image: verde, delay: 200 });
  await external.click();
  assert.ok(
    await until(async () => (await first.saves()).length === 2, 5000),
    'sumiu o programa lembrado e o app não pediu outro: ' + (await inspectorStatus()),
  );
  assert.equal(await choices(), 4);
  assert.ok(await showsColor(p, 'alvo', GREEN, 6000));

  // A ação também está no seletor visual e nos cartões de textura por estado.
  await first.configure({ mode: 'direct', image: azul, delay: 100 });
  await p.locator('#studio-menu-resources>summary').click();
  await p.locator('[data-command-for=texture-library]').click();
  const browser = p.getByRole('dialog', { name: 'Seletor visual de texturas', exact: true });
  await browser.waitFor();
  await browser
    .getByRole('combobox', { name: 'Referência da textura', exact: true })
    .fill('textures/ui/grande');
  await browser.getByRole('button', { name: 'Abrir no editor externo', exact: true }).click();
  assert.ok(
    await until(async () => (await first.saves()).length === 3, 5000),
    'o seletor não abriu a imagem',
  );
  assert.equal((await first.launches()).at(-1)[2], await fs.realpath(target));
  await browser.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(item => item.name === 'botao'));
  });
  await p
    .locator('.state-texture-tools')
    .getByRole('button', { name: /^Abrir no editor externo · / })
    .first()
    .click();
  assert.ok(
    await until(async () => (await first.saves()).length === 4, 5000),
    'o cartão de estado não abriu a imagem',
  );
  assert.equal(
    (await first.launches()).at(-1)[2],
    await fs.realpath(path.join(root, 'textures', 'ui', 'estado.png')),
  );

  assert.deepEqual(session.errors, []);
  console.log('PASS imagem grande com aviso, programa lembrado, trocado e pedido de novo quando some');
} finally {
  await session.close();
  await fs.rm(root, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
  await fs.rm(tools, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
