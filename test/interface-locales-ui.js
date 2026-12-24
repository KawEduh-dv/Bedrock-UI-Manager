import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { launchWebBrowser, serveBuild } from './environment.js';
import { leaveHome, runCommand } from './ui-commands.js';

const languageLabels = {
  es: 'Idioma de la aplicación',
  fr: 'Langue de l’application',
  de: 'App-Sprache',
  it: 'Lingua dell’app',
  ja: 'アプリの言語',
  pl: 'Język aplikacji',
  'pt-BR': 'Idioma do aplicativo',
};

const web = await serveBuild();
const browser = await launchWebBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 850 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(web.url);
  await page.waitForFunction(() => window.studioTest?.ready);
  const welcome = page.locator('dialog.symbol-browser:has(select option[value="pl"])');
  if (await welcome.isVisible()) {
    const welcomeLanguage = welcome.locator('select:has(option[value="pl"])');
    assert.equal(await welcomeLanguage.locator('option').count(), 8);
    await welcomeLanguage.selectOption('pt-BR');
    await welcome.getByRole('button', { name: 'Explorar sozinho', exact: true }).click();
  }
  await leaveHome(page);
  await page.locator('#settings').click();
  const settings = page.locator('dialog.settings-dialog');
  const language = settings.locator('select:has(option[value="pl"])');
  for (const [locale, label] of Object.entries(languageLabels)) {
    await language.selectOption(locale);
    await page.waitForFunction(locale => document.documentElement.lang === locale, locale);
    await settings.getByText(label, { exact: true }).waitFor();
  }
  await settings.getByRole('button', { name: 'Fechar', exact: true }).click();

  await runCommand(page, 'resources');
  const fileChooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Abrir imagem no editor de texturas' }).click();
  const buffer = await readFile(new URL('../public/branding/icon-64.png', import.meta.url));
  await (await fileChooser).setFiles({ name: 'single.png', mimeType: 'image/png', buffer });
  await page.waitForFunction(() => {
    const editor = window.studioTest.textureEditor;
    return editor.dialog?.open && editor.model?.name === 'single' && editor.model.dirty;
  });
  await page.evaluate(
    bytes => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File([new Uint8Array(bytes)], 'dropped.png', { type: 'image/png' }));
      window.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true }));
    },
    [...buffer],
  );
  await page.waitForFunction(() => {
    const editor = window.studioTest.textureEditor;
    return editor.dialog?.open && editor.model?.name === 'dropped' && editor.model.dirty;
  });
  assert.deepEqual(errors, []);
  console.log(
    'PASS: six additional locales, switching back to Portuguese, single-image picker and file drop',
  );
} finally {
  await browser.close();
  await web.close();
}
