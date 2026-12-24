// UX-08 e UX-10: nos dois temas, a aba ativa se distingue das outras e a caixa de seleção marcada
// se distingue da desmarcada, com a caixa quadrada de 18 px. As duas regras perdiam para regras
// genéricas de botão e de campo com especificidade maior.
//
//   node test/workspace-styles-ui.js [abas|caixas]
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright';

const only = process.argv[2] ? new RegExp(process.argv[2]) : /./;
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-workspace-styles-')),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + temp], env, timeout: 120000 }),
  errors = [];
// Diferença perceptível entre duas cores rgb(): soma das diferenças dos canais.
const distance = (a, b) => {
  const [x, y] = [a, b].map(color => (color.match(/[\d.]+/g) || []).slice(0, 3).map(Number));
  return x.reduce((sum, value, i) => sum + Math.abs(value - y[i]), 0);
};
try {
  const p = await app.firstWindow();
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.evaluate(() => {
    const t = window.studioTest;
    t.addDocument({ name: 'segunda.json', text: '{"namespace":"segunda","main":{"type":"panel"}}' });
    t.render();
    // Duas caixas reais da interface, uma marcada e outra não, no painel da Hierarquia.
    const host = document.querySelector('.hierarchy');
    for (const checked of [true, false]) {
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = checked;
      box.dataset.styleProbe = String(checked);
      host.append(box);
    }
  });
  await p.waitForFunction(() => document.querySelectorAll('#tabs .tab').length >= 2);
  for (const theme of ['dark', 'light']) {
    await p.evaluate(theme => window.studioTest.settings.set('theme', theme), theme);
    await p.waitForFunction(theme => document.body.classList.contains('light') === (theme === 'light'), theme);
    await p.mouse.move(1, 1);
    const read = await p.evaluate(() => {
      const style = element => {
        const s = getComputedStyle(element),
          r = element.getBoundingClientRect();
        return {
          background: s.backgroundColor,
          shadow: s.boxShadow,
          color: s.color,
          border: s.borderTopColor,
          width: r.width,
          height: r.height,
          after: getComputedStyle(element, '::after').color,
          content: getComputedStyle(element, '::after').content,
        };
      };
      return {
        active: style(document.querySelector('#tabs .tab.active')),
        inactive: style(document.querySelector('#tabs .tab:not(.active)')),
        checked: style(document.querySelector('[data-style-probe=true]')),
        unchecked: style(document.querySelector('[data-style-probe=false]')),
      };
    });
    if (only.test('abas')) {
      const { active, inactive } = read;
      assert.notEqual(active.shadow, inactive.shadow, `${theme}: aba ativa sem destaque próprio`);
      assert.match(active.shadow, /inset/, `${theme}: aba ativa sem a linha de destaque`);
      assert.ok(
        distance(active.background, inactive.background) > 0 || distance(active.color, inactive.color) > 0,
        `${theme}: aba ativa com a mesma cor das outras`,
      );
    }
    if (only.test('caixas')) {
      const { checked, unchecked } = read;
      for (const [name, box] of Object.entries({ checked, unchecked })) {
        assert.equal(Math.round(box.width), 18, `${theme}: largura da caixa ${name}`);
        assert.equal(Math.round(box.height), 18, `${theme}: altura da caixa ${name}`);
      }
      assert.ok(
        distance(checked.background, unchecked.background) >= 120,
        `${theme}: marcada (${checked.background}) e desmarcada (${unchecked.background}) parecem iguais`,
      );
      // A marca precisa aparecer sobre o fundo da caixa marcada.
      assert.notEqual(checked.content, 'none', `${theme}: caixa marcada sem marca`);
      assert.ok(
        distance(checked.after, checked.background) >= 200,
        `${theme}: marca (${checked.after}) some no fundo (${checked.background})`,
      );
    }
  }
  assert.deepEqual(errors, []);
  console.log('workspace-styles-ui ok');
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
