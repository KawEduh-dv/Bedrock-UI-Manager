// UX-12: a barra da Hierarquia cabe no painel em 1050, 1280 e 1920 px de largura. Nenhum botão
// corta o próprio conteúdo, sai do painel ou fica por cima de outro.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-tree-tools-')),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + temp], env, timeout: 120000 }),
  errors = [];
try {
  const p = await app.firstWindow();
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  for (const [width, height] of [
    [1050, 720],
    [1280, 800],
    [1920, 1040],
  ]) {
    await app.evaluate(
      ({ BrowserWindow }, [width, height]) => BrowserWindow.getAllWindows()[0].setContentSize(width, height),
      [width, height],
    );
    await p.waitForFunction(width => Math.abs(innerWidth - width) < 2, width);
    await p.waitForTimeout(300);
    const found = await p.evaluate(() => {
      const section = document.querySelector('.hierarchy').getBoundingClientRect(),
        buttons = [...document.querySelectorAll('.tree-tools button')].filter(b => b.getClientRects().length),
        rects = buttons.map(b => ({ b, r: b.getBoundingClientRect() })),
        problems = [];
      for (const { b, r } of rects) {
        const name = b.getAttribute('aria-label') || b.textContent.trim();
        if (b.scrollWidth > b.clientWidth + 1) problems.push(name + ' corta o conteúdo');
        if (r.left < section.left - 0.5 || r.right > section.right + 0.5) problems.push(name + ' sai do painel');
        // O centro do botão precisa receber o clique.
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!b.contains(hit)) problems.push(name + ' coberto no centro');
        if (!b.getAttribute('aria-label') && !b.title) problems.push(name + ' sem nome acessível');
      }
      for (let i = 0; i < rects.length; i++)
        for (let j = i + 1; j < rects.length; j++) {
          const [a, c] = [rects[i].r, rects[j].r];
          if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 0.5 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 0.5)
            problems.push('sobrepostos: ' + rects[i].b.id + ' e ' + rects[j].b.id);
        }
      return { count: buttons.length, problems };
    });
    assert.equal(found.count, 6, `${width}px: botões visíveis da barra`);
    assert.deepEqual(found.problems, [], `${width}px`);
  }
  // Os botões continuam com o nome que o leitor de tela e os testes usam.
  for (const name of ['Duplicar', 'Excluir'])
    assert.equal(await p.locator('.tree-tools').getByRole('button', { name, exact: true }).count(), 1, name);
  assert.deepEqual(errors, []);
  console.log('tree-tools-ui ok');
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
