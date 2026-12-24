// Apoio das baterias de queda: a árvore inteira de processos morre com taskkill, sem aviso.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { focusCode, launch, openFile, screen, temp, uiFile } from './unsaved-work-helpers.js';

// app.process() é o cmd.exe que abriu o Electron: quem precisa morrer é o processo principal.
export async function crash(app) {
  const pid = await app.evaluate(() => process.pid);
  const result = spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { encoding: 'latin1' });
  assert.equal(result.status, 0, 'taskkill falhou: ' + result.stderr);
  await new Promise(resolve => setTimeout(resolve, 800));
}
export const dialog = p => p.locator('dialog.recovery-dialog');
export const restoreAll = async p => {
  await dialog(p).getByRole('button', { name: 'Restaurar todos', exact: true }).click();
  await dialog(p).waitFor({ state: 'detached', timeout: 30000 });
  await p.waitForTimeout(250);
};
export const tabs = p =>
  p.evaluate(() => [...document.querySelectorAll('#tabs .tab')].map(tab => tab.textContent));
export const status = p => p.locator('#status').textContent();
export const pressSave = async p => {
  await p.locator('#canvas').focus();
  await p.keyboard.press('Control+s');
  await p.waitForTimeout(500);
};
export const typeThenCrash = async (app, p, wait = 400) => {
  await focusCode(p, '"Antes');
  await p.waitForTimeout(350);
  await p.keyboard.type('x');
  await p.waitForTimeout(wait);
  await crash(app);
};
export async function editedFile(profile, name) {
  const file = await uiFile(name, screen);
  const { app, p } = await launch(profile);
  await openFile(app, p, file);
  return { file, app, p };
}
export async function packWithLang(name) {
  const root = path.join(temp, name);
  await fs.mkdir(path.join(root, 'ui'), { recursive: true });
  await fs.mkdir(path.join(root, 'texts'), { recursive: true });
  await fs.writeFile(
    path.join(root, 'manifest.json'),
    JSON.stringify({
      format_version: 2,
      header: { name, uuid: '1140b38c-2796-470e-8f42-3e5b32f273ce', version: [1, 0, 0] },
      modules: [{ type: 'resources', uuid: '1fd6dd71-35a8-458d-916d-4a7e35bef8be', version: [1, 0, 0] }],
    }),
  );
  const file = path.join(root, 'ui', 'tela.json'),
    lang = path.join(root, 'texts', 'pt_BR.lang');
  await fs.writeFile(lang, 'chave=valor\n');
  await fs.writeFile(file, JSON.stringify(screen, null, 2));
  return { root, file, lang };
}
