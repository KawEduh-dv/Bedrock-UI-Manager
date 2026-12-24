import assert from 'node:assert/strict';
import { launchWebBrowser, serveBuild } from './environment.js';
import { leaveHome } from './ui-commands.js';

const web = await serveBuild();
const browser = await launchWebBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript(() => {
    localStorage.setItem(
      'bedrock-onboarding-v1',
      JSON.stringify({ never: true, completed: true, show: false }),
    );
    localStorage.setItem('bedrock-settings-v2', JSON.stringify({ language: 'pt-BR' }));
  });
  await page.goto(web.url);
  await page.waitForFunction(() => window.studioTest?.ready);
  await leaveHome(page);
  const settings = page.locator('dialog.settings-dialog');
  const controls = settings.locator('#editor-control-settings');
  await page.locator('#settings').click();
  await controls.getByLabel('Mover câmera da prévia').selectOption('right');
  await controls.locator('#editor-control-key-panels').click();
  await page.keyboard.press('Control+S');
  assert.match(await controls.getByRole('status').textContent(), /Atalho já usado por: Salvar/);
  await page.keyboard.press('Control+F8');
  assert.equal(await controls.locator('#editor-control-key-panels').textContent(), 'Ctrl+F8');
  await settings.getByRole('button', { name: 'Fechar', exact: true }).click();

  await page.locator('#canvas').focus();
  const sidebar = page.locator('aside.right');
  const initialVisibility = await sidebar.isVisible();
  await page.keyboard.press('Control+B');
  assert.equal(await sidebar.isVisible(), initialVisibility);
  await page.keyboard.press('Control+F8');
  await sidebar.waitFor({ state: initialVisibility ? 'hidden' : 'visible' });
  await page.keyboard.press('Control+F8');
  await sidebar.waitFor({ state: initialVisibility ? 'visible' : 'hidden' });

  const canvas = page.locator('#canvas');
  const box = await canvas.boundingBox();
  const pan = async button => {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down({ button });
    await page.mouse.move(box.x + box.width / 2 + 65, box.y + box.height / 2 + 28, { steps: 5 });
    const moved = await page.locator('#viewport').evaluate(node => node.classList.contains('panning'));
    await page.mouse.up({ button });
    return moved;
  };
  assert.equal(await pan('middle'), false);
  assert.equal(await pan('right'), true);
  assert.equal(await page.locator('.canvas-context').count(), 0);
  await canvas.click({ button: 'right' });
  await page.locator('.canvas-context').waitFor();
  await page.keyboard.press('Escape');

  await page.reload();
  await page.waitForFunction(() => window.studioTest?.ready);
  await leaveHome(page);
  await page.locator('#settings').click();
  assert.equal(await controls.getByLabel('Mover câmera da prévia').inputValue(), 'right');
  assert.equal(await controls.locator('#editor-control-key-panels').textContent(), 'Ctrl+F8');
  await controls.getByRole('button', { name: 'Restaurar atalhos e controles' }).click();
  assert.equal(await controls.getByLabel('Mover câmera da prévia').inputValue(), 'middle');
  assert.equal(await controls.locator('#editor-control-key-panels').textContent(), 'Ctrl+B');
  console.log(
    'PASS: remapping, duplicate shortcut, right-click drag and menu, preferences after reload, reset',
  );
} finally {
  await browser.close();
  await web.close();
}
