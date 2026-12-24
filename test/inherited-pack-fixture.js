// Pack parcial aberto no app real. A referência fica numa fonte protegida e o pack só tem
// o que mudou, como um pack bem feito. Os botões têm o formato do vanilla: quatro estados,
// o mesmo label em cada um e os parâmetros no template.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright';

const label = {
  type: 'label',
  text: '$button_text',
  color: '$text_color',
  font_size: '$button_font_size',
  '$button_font_size|default': 'normal',
  '$text_alignment|default': 'center',
  text_alignment: '$text_alignment',
  layer: 2,
};
const button = {
  type: 'button',
  size: [120, 24],
  '$button_text|default': '',
  '$button_font_size|default': 'normal',
  '$default_text_color|default': [1, 1, 1],
  '$hover_text_color|default': [0.9, 0.9, 0.9],
  '$pressed_text_color|default': [0.8, 0.8, 0.8],
  '$locked_text_color|default': [0.5, 0.5, 0.5],
  default_control: 'default',
  hover_control: 'hover',
  pressed_control: 'pressed',
  locked_control: 'locked',
  controls: ['default', 'hover', 'pressed', 'locked'].map(state => ({
    [state + '@tela.estado']: { '$text_color': '$' + state + '_text_color' },
  })),
};
export const vanilla = {
  namespace: 'tela',
  rotulo: label,
  estado: { type: 'panel', size: ['100%', '100%'], controls: [{ 'rotulo@tela.rotulo': {} }] },
  botao: button,
  menu: {
    type: 'panel',
    size: [320, 180],
    controls: [
      { titulo: { type: 'label', text: 'Título', size: [100, 12], offset: [0, -60] } },
      {
        lista: {
          type: 'stack_panel',
          size: [140, 80],
          offset: [0, 10],
          controls: [
            { 'primeiro@tela.botao': { '$button_text': 'Um' } },
            { 'segundo@tela.botao': { '$button_text': 'Dois' } },
          ],
        },
      },
    ],
  },
};
export const partial = `{
  // Minha marca entra na frente sem mexer nos irmãos
  "namespace": "tela",
  "menu": {
    "modifications": [
      { "array_name": "controls", "operation": "insert_front",
        "value": [ { "marca": { "type": "image", "texture": "textures/ui/Black", "size": [ 16, 16 ], "offset": [ 0, 60 ] } } ] }
    ]
  }
}
`;
// `reference` troca a tela.json protegida, e `pack` a do pack; a referência precisa manter menu e titulo.
export async function openPartialPack({ reference: screen = vanilla, pack: packText = partial } = {}) {
  const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'bui-herdado-'))),
    profile = path.join(temp, 'perfil'),
    reference = path.join(temp, 'referencia'),
    pack = path.join(temp, 'pack'),
    env = { ...process.env, STUDIO_TEST: '1' };
  delete env.ELECTRON_RUN_AS_NODE;
  await fs.mkdir(path.join(reference, 'ui'), { recursive: true });
  await fs.mkdir(path.join(pack, 'ui'), { recursive: true });
  await fs.mkdir(profile, { recursive: true });
  await fs.writeFile(path.join(reference, 'ui/tela.json'), JSON.stringify(screen, null, 2));
  await fs.writeFile(
    path.join(reference, 'ui/alheia.json'),
    JSON.stringify({
      namespace: 'alheia',
      caixa: {
        type: 'panel',
        size: [200, 100],
        controls: [{ dentro: { type: 'label', text: 'x', size: [50, 10], offset: [0, 0] } }],
      },
    }),
  );
  await fs.writeFile(path.join(pack, 'ui/tela.json'), packText);
  await fs.writeFile(
    path.join(pack, 'manifest.json'),
    JSON.stringify({
      format_version: 2,
      header: {
        name: 'Pack parcial',
        description: 'teste',
        uuid: '3f3d4f1a-6d31-4ba4-9e0b-5c5f0a3b8a11',
        version: [1, 0, 0],
        min_engine_version: [1, 21, 0],
      },
      modules: [{ type: 'resources', uuid: '9c1f2a55-0a1e-4c55-8f1f-1f7a2f3b6c22', version: [1, 0, 0] }],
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
  await app.evaluate(({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0];
    window.show();
    window.webContents.setBackgroundThrottling(false);
  });
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  const session = {
    app,
    p,
    errors,
    pack,
    text: () => p.evaluate(() => window.studioTest.getDocument().text),
    data: () => p.evaluate(() => window.studioTest.getDocument().data),
    dirty: () => p.evaluate(() => window.studioTest.getDocument().dirty),
    names: () => p.evaluate(() => window.studioTest.getScene().items.map(n => n.runtimeName)),
    select: name =>
      p.evaluate(name => {
        const t = window.studioTest,
          item = t.getScene().items.find(n => n.runtimeName === name);
        if (!item) throw Error('controle não encontrado: ' + name);
        t.selectItem(item);
      }, name),
    value: (name, property) =>
      p.evaluate(
        ({ name, property }) =>
          window.studioTest.getScene().items.find(n => n.runtimeName === name)?.value[property],
        { name, property },
      ),
    labels: owner =>
      p.evaluate(
        owner =>
          window.studioTest
            .getScene()
            .items.filter(n => n.value.type === 'label' && n.path.join('/').includes(owner + '@'))
            .map(n => n.value.font_size),
        owner,
      ),
    async undo() {
      await p.locator('#canvas').focus();
      await p.keyboard.press('Control+z');
      await p.waitForTimeout(250);
    },
    async key(name) {
      await p.locator('#canvas').focus();
      await p.keyboard.press(name);
      await p.waitForTimeout(900);
    },
    async protectedClean() {
      const tabs = await p.evaluate(() =>
        [...document.querySelectorAll('#tabs .tab')]
          .map(tab => tab.textContent)
          .filter(name => name.includes('◇')),
      );
      for (const tab of tabs)
        assert(!tab.startsWith('●'), 'a referência protegida ficou com alteração: ' + tab);
    },
    async close() {
      await app
        .evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(window => window.destroy()))
        .catch(() => {});
      await app.close().catch(() => {});
      await fs.rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
    },
  };
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] });
  }, pack);
  await p.waitForFunction(() => window.studioTest.assets.documents.some(d => d.namespace === 'tela'), null, {
    timeout: 60000,
  });
  await p.locator('#folder').click({ force: true });
  await p.waitForFunction(root => window.studioTest.assets.root?.toLowerCase() === root.toLowerCase(), pack, {
    timeout: 60000,
  });
  await p
    .locator('.left')
    .getByRole('button', { name: /tela\.json/ })
    .first()
    .click();
  await p.waitForFunction(() => window.studioTest.getScene().items.some(n => n.runtimeName === 'titulo'));
  await p.evaluate(() => {
    const zoom = document.querySelector('#zoom');
    zoom.value = '1';
    zoom.dispatchEvent(new Event('change', { bubbles: true }));
    window.studioTest.render();
  });
  return session;
}
