import assert from 'node:assert/strict';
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
  await page.route(web.url + 'mobile-keyboard-test', route =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="stylesheet" href="/mobile-layout.css">
    <style>body{margin:0}#app,.work,#views{display:flex;flex-direction:column;gap:0} .views{flex:1} #editor textarea{width:100%}</style>
    <body class="studio-workspace"><div id="app"><header>Bedrock</header><div id="tabs">screen.json</div>
      <main><aside class="left"><div class="project"><label>Busca <input type="text"></label></div></aside>
      <div class="work"><div class="toolbar">Dividido</div><div class="studio-canvas-workspace"><div class="studio-tool-rail">Ferramentas</div>
      <div id="views" class="views split"><div id="viewport">Prévia</div><div id="editor"><textarea aria-label="JSON"></textarea></div></div>
      </div></div></main></div>
      <script>window.studio = {platform: 'android'};</script><script src="/mobile-shell.js" type="module"></script></body></html>`,
    }),
  );
  await page.addInitScript(() => {
    const visual = new EventTarget();
    Object.assign(visual, { height: 740, width: 360, offsetTop: 0, scale: 1 });
    Object.defineProperty(window, 'visualViewport', { value: visual });
    window.imeHeight = height => {
      visual.height = height;
      visual.dispatchEvent(new Event('resize'));
    };
  });
  await page.goto(web.url + 'mobile-keyboard-test');
  const editor = page.getByRole('textbox', { name: 'JSON' });
  await editor.focus();
  await page.evaluate(() => window.imeHeight(390));
  const actions = page.locator('#mobile-json-editing');
  await actions.waitFor({ timeout: 3500 });
  assert.equal(await page.locator('#viewport').isVisible(), false);
  assert.equal(await page.locator('#mobile-panel-selector').isVisible(), false);
  const box = await editor.boundingBox();
  assert.ok(box.y + box.height <= 390);
  await editor.fill('{"namespace":"test"}');
  await actions.getByRole('button', { name: 'Concluir edição' }).click();
  await page.evaluate(() => window.imeHeight(740));
  await actions.waitFor({ state: 'hidden' });
  assert.equal(await editor.inputValue(), '{"namespace":"test"}');
  assert.equal(await page.locator('#viewport').isVisible(), true);
  assert.ok(await page.locator('#views').evaluate(element => element.classList.contains('split')));

  const opener = page.locator('[data-panel="project"]');
  await opener.click();
  const panel = page.locator('#mobile-panel-overlay');
  await panel.getByRole('textbox', { name: 'Busca' }).focus();
  await page.evaluate(() => window.imeHeight(390));
  await page.waitForFunction(() => document.body.classList.contains('studio-mobile-keyboard'));
  const close = panel.getByRole('button', { name: 'Fechar painel' });
  assert.ok((await close.boundingBox()).y + (await close.boundingBox()).height <= 390);
  await page.evaluate(() => {
    window.imeHeight(740);
    history.back();
  });
  await panel.waitFor({ state: 'hidden' });
  await page.waitForFunction(() => document.activeElement?.matches('[data-panel="project"]'));
  console.log(
    'PASS: split with soft keyboard, preserved text, returning to split, visible panel exit and Android Back',
  );
} finally {
  await browser.close();
  await web.close();
}
