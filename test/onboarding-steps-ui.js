// UX-20: o tutorial inicial tem 5 ou 6 passos ligados a tarefas reais. Cada passo destaca um
// alvo visível na janela padrão, com pelo menos 40 px de largura e 24 px de altura, e o tutorial
// termina na Central de Aprendizado em vez de largar a pessoa no documento.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-onboarding-steps-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow(),
    errors = [];
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.onboarding, null, { timeout: 120000 });
  await p.setViewportSize({ width: 1550, height: 980 });
  for (const language of ['pt-BR', 'en']) {
    await p.evaluate(() => window.studioTest.onboarding.welcome());
    await p.getByRole('combobox', { name: 'Idioma / Language', exact: true }).selectOption(language);
    await p.locator('dialog[open]').getByRole('button').first().click();
    const tour = p.locator('.onboarding-tour');
    await tour.waitFor();
    const total = Number((await tour.locator('small').first().textContent()).split('/')[1]);
    assert.ok(total >= 5 && total <= 6, language + ': ' + total + ' passos');
    for (let step = 1; step <= total; step++) {
      await p.waitForFunction(n => document.querySelector('.onboarding-tour small')?.textContent.startsWith(n + ' '), step);
      const target = await p.evaluate(() => {
        const node = document.querySelector('.onboarding-highlight');
        if (!node) return null;
        const box = node.getBoundingClientRect(),
          style = getComputedStyle(node);
        return {
          w: Math.round(box.width),
          h: Math.round(box.height),
          visible: style.visibility !== 'hidden' && style.display !== 'none' && !!node.offsetParent,
          inside: box.bottom > 0 && box.right > 0 && box.top < innerHeight && box.left < innerWidth,
          title: document.querySelector('.onboarding-tour h2').textContent,
        };
      });
      assert.ok(target, language + ' passo ' + step + ' sem alvo');
      assert.ok(target.visible && target.inside, language + ' passo ' + step + ' com alvo fora da tela: ' + JSON.stringify(target));
      assert.ok(target.w >= 40 && target.h >= 24, language + ' passo ' + step + ' com alvo pequeno: ' + JSON.stringify(target));
      const next = step === total ? (language === 'en' ? 'Finish' : 'Concluir') : language === 'en' ? 'Next' : 'Próximo';
      await tour.getByRole('button', { name: next, exact: true }).click();
    }
    await p.locator('.onboarding-tour').waitFor({ state: 'detached' });
    await p.locator('.learning-center[open]').waitFor({ timeout: 5000 });
    await p.keyboard.press('Escape');
    await p.locator('.learning-center[open]').waitFor({ state: 'detached', timeout: 5000 });
  }
  assert.deepEqual(errors, []);
  console.log('onboarding steps ui ok');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true });
}
