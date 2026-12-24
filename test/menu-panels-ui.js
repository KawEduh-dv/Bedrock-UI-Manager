// UX-09: os submenus ficam dentro do painel do menu, sem sobrepor os outros itens; o grupo com o
// mesmo nome do menu não aparece como um nível repetido; escolher um item fecha o menu, também
// quando o item está num submenu.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-menu-panels-')),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + temp], env, timeout: 120000 }),
  errors = [];
try {
  const p = await app.firstWindow();
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1280, 800));
  await p.waitForFunction(() => document.getElementById('help-menu')?.closest('#studio-menu-help'));
  const openMenu = async id => {
    await p.keyboard.press('Escape');
    await p.locator(`#studio-menu-${id}>summary`).click();
    await p.waitForFunction(id => document.getElementById('studio-menu-' + id).open, id);
  };
  // Itens visíveis do painel aberto: nenhum por cima de outro, e todos alcançáveis pela rolagem.
  const layout = id =>
    p.evaluate(id => {
      const menu = document.getElementById('studio-menu-' + id),
        panel = menu.querySelector('.studio-menu-panel'),
        title = menu.querySelector(':scope>summary').textContent.trim(),
        items = [...panel.querySelectorAll('button,summary,label')].filter(el => {
          if (!el.getClientRects().length) return false;
          const details = el.closest('details');
          return details === menu || details.open || el.matches('summary');
        }),
        top = panel.scrollTop,
        rects = items.map(el => {
          const r = el.getBoundingClientRect();
          return {
            text: el.textContent.trim().slice(0, 40),
            top: r.top + top,
            bottom: r.bottom + top,
            left: r.left,
            right: r.right,
            el,
          };
        }),
        overlaps = [];
      for (let i = 0; i < rects.length; i++)
        for (let j = i + 1; j < rects.length; j++) {
          const [a, b] = [rects[i], rects[j]];
          if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
          if (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) overlaps.push(a.text + ' × ' + b.text);
        }
      const box = panel.getBoundingClientRect();
      return {
        title,
        overlaps,
        panelHeight: box.height,
        contentHeight: panel.scrollHeight,
        repeated: [...panel.querySelectorAll('summary,button')]
          .filter(el => el.getClientRects().length)
          .map(el => el.textContent.trim())
          .filter(text => text === title),
        outside: rects.filter(r => r.left < box.left - 1 || r.right > box.right + 1).map(r => r.text),
      };
    }, id);
  for (const id of ['file', 'edit', 'view', 'tools', 'resources', 'help']) {
    await openMenu(id);
    const result = await layout(id);
    assert.deepEqual(result.overlaps, [], `${result.title}: itens sobrepostos`);
    assert.deepEqual(result.repeated, [], `${result.title}: nível com o mesmo nome do menu`);
    assert.deepEqual(result.outside, [], `${result.title}: itens fora do painel`);
    assert.ok(result.panelHeight >= Math.min(result.contentHeight, 300), `${result.title}: painel encolhido`);
  }
  // Ferramentas de prévia abre dentro do painel, empurrando os itens seguintes.
  await openMenu('tools');
  const nested = p.locator('#studio-menu-tools details.preview-tools-menu', {
    has: p.locator(':scope>summary', { hasText: 'Ferramentas de prévia' }),
  });
  await nested.locator(':scope>summary').click();
  await p.waitForFunction(() => [...document.querySelectorAll('#studio-menu-tools details')].some(d => d.open));
  const after = await layout('tools');
  assert.deepEqual(after.overlaps, [], 'Ferramentas de prévia por cima dos outros itens');
  // Item de submenu: o menu fecha ao escolher.
  await nested.getByRole('button', { name: 'Rastrear origem da UI', exact: true }).click();
  await p.waitForFunction(() => !document.getElementById('studio-menu-tools').open, null, { timeout: 5000 });
  await p.keyboard.press('Escape');
  // Item promovido de Exibir: também fecha.
  await openMenu('view');
  await p.locator('#studio-menu-view').getByRole('button', { name: 'Edição JSON', exact: true }).click();
  await p.waitForFunction(() => !document.getElementById('studio-menu-view').open, null, { timeout: 5000 });
  assert.equal(await p.evaluate(() => window.studioTest.workspace.state.preset), 'json');
  // A caixa de Ajuda continua respondendo sem fechar o menu.
  await openMenu('help');
  const box = p.locator('#help-menu input[type=checkbox]');
  const was = await box.isChecked();
  await box.click();
  assert.equal(await box.isChecked(), !was);
  assert.ok(await p.evaluate(() => document.getElementById('studio-menu-help').open), 'marcar a caixa fechou o menu');
  assert.deepEqual(errors, []);
  console.log('menu-panels-ui ok');
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
