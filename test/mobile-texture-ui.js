import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { launchWebBrowser, serveBuild } from './environment.js';

const web = await serveBuild(path.resolve('rust-app/frontend'));
const browser = await launchWebBrowser();
try {
  const page = await browser.newPage({
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
  });
  const scripts = [
    'editor-gesture.js',
    'ingame-drag.js',
    'editor-structure.js',
    'code-structure.js',
    'settings-navigation.js',
    'color-palette.js',
    'texture-document-workflow.js',
    'bridge.js',
  ];
  await page.addInitScript(() => {
    localStorage.setItem(
      'bedrock-onboarding-v1',
      JSON.stringify({ never: true, completed: true, show: false }),
    );
    localStorage.setItem('bedrock-settings-v2', JSON.stringify({ language: 'pt-BR' }));
    const root = '/mobile-fixture/resources';
    const screen = {
      path: `${root}/ui/example.json`,
      relative: 'ui/example.json',
      role: 'archive',
      text: JSON.stringify({ namespace: 'fixture', main: { type: 'image', size: [80, 60] } }),
    };
    const folder = { id: root, root, role: 'archive', label: 'Fixture', files: [screen], links: [] };
    const reference = 'textures/ui/importada_banner';
    const imagePath = `${root}/${reference}.png`;
    let saved;
    window.mobileTextureFixture = {
      screen,
      folder,
      reference,
      get saved() {
        return saved;
      },
    };
    window.__TAURI__ = {
      core: {
        invoke: async (_command, { name, args }) => {
          const [arg] = args;
          switch (name) {
            case 'defaults':
              return { loaded: [folder], errors: [] };
            case 'read':
              return screen;
            case 'index':
            case 'diskState':
              return arg.filter(file => file === screen.path).map(() => screen);
            case 'derivedTexture':
              if (arg.root !== root || !arg.png.startsWith('data:image/png;base64,'))
                throw Error('Invalid texture request');
              saved = arg;
              return {
                texture: reference,
                metadata: arg.metadata,
                folder: {
                  ...folder,
                  files: [
                    ...folder.files,
                    { path: imagePath, relative: `${reference}.png`, role: 'archive', source: root, image: true },
                  ],
                },
              };
            case 'textureDocument':
              return { writable: true, sha256: 'fixture', metadata: {} };
            case 'image':
              return saved?.png;
            case 'imageHash':
              return 'fixture';
            case 'imageSnapshot':
              return { data: saved?.png, hash: 'fixture' };
            case 'vanillaLibrary':
              return { phase: 'idle' };
            case 'gameFonts':
              return { available: false, fonts: [], ignored: [] };
            case 'library':
              return { presets: [], templates: [] };
            case 'recovery':
              return { drafts: [], damaged: 0 };
            default:
              return [];
          }
        },
      },
    };
  });
  const commands = await readFile('rust-app/commands.json', 'utf8');
  const bridge = (await Promise.all(scripts.map(file => readFile(path.join('rust-app', file), 'utf8')))).join(
    '\n',
  );
  await page.addInitScript({
    content: `window.__studioPlatform='android';\n${bridge.replace('__COMMANDS__', commands).replace('__TEST_MODE__', 'true')}`,
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(web.url);
  await page.waitForFunction(() => window.studioTest?.ready);
  await page.evaluate(() => {
    const app = window.studioTest;
    app.addDocument({ ...window.mobileTextureFixture.screen, name: 'example.json' });
    app.workspaceHome.close();
    app.render();
  });
  await page.waitForFunction(() => window.studioTest.getScene().items.some(item => item.name === 'main'));
  await page.evaluate(() => {
    const app = window.studioTest;
    app.selectItem(app.getScene().items.find(item => item.name === 'main'));
  });
  await page.locator('[data-panel="inspector"]').click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Importar imagem no controle' }).click();
  await (
    await chooser
  ).setFiles({
    name: 'banner.png',
    mimeType: 'image/png',
    buffer: await readFile('public/branding/icon-64.png'),
  });
  const dialog = page.locator('.texture-editor-mobile[open]');
  await dialog.getByRole('heading', { name: 'Editor de texturas' }).waitFor();
  const apply = dialog.getByRole('button', { name: 'Salvar e aplicar ao controle' });
  await apply.waitFor();
  assert.equal(await apply.isEnabled(), true);
  const canvas = await dialog.locator('.texture-editor-viewport').boundingBox();
  const footer = await apply.boundingBox();
  assert.ok(canvas.width >= 330 && footer.y + footer.height <= 740);
  assert.equal(await dialog.locator('.texture-editor-inspector').isVisible(), false);
  const options = dialog.getByRole('button', { name: 'Opções de textura' });
  await options.click();
  await dialog.locator('.texture-editor-inspector').waitFor();
  await options.click();
  const capture = process.env.BUI_MOBILE_TEXTURE_SCREENSHOT;
  if (capture) await page.screenshot({ path: capture });
  await apply.click();
  await dialog.waitFor({ state: 'hidden' });
  await page.waitForFunction(() => {
    const app = window.studioTest;
    return (
      app.getDocument().data.main.texture === window.mobileTextureFixture.reference &&
      app.assets.images.has(window.mobileTextureFixture.reference)
    );
  });
  assert.equal(await page.locator('#mobile-panel-overlay').isVisible(), false);
  assert.deepEqual(errors, []);
  console.log(
    'PASS: mobile control import, enabled Apply, full-width canvas, options and reloaded texture reference',
  );
} finally {
  await browser.close();
  await web.close();
}
