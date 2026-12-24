const assert = require('node:assert/strict');
const path = require('node:path');

module.exports = async (page, output) => {
  await page.setViewportSize({width:1280,height:720});
  await page.locator('#settings').click();
  const dialog = page.getByRole('dialog', {name:'Configurações', exact:true});
  const search = dialog.getByRole('searchbox', {name:'Buscar configurações'});
  const nav = dialog.getByRole('navigation', {name:'Categorias de configurações'});
  await search.waitFor();
  assert(await search.evaluate(node => node === document.activeElement), 'a busca recebe o foco inicial');
  assert(await nav.getByRole('button').count() >= 8, 'as categorias preexistentes estão disponíveis');
  assert.equal(await dialog.locator('fieldset:visible').count(), 1);

  await search.fill('tamanho fonte');
  assert(await dialog.getByLabel('Tamanho da fonte do código', {exact:true}).isVisible());
  assert.equal(await dialog.locator('fieldset:visible').count(), 1);
  await search.fill('recuperacao');
  assert(await dialog.getByLabel('Recuperação automática de rascunhos', {exact:true}).isVisible());
  await page.screenshot({path:path.join(output,'settings-search-1280.png')});
  await search.fill('zz-config-inexistente');
  assert(await dialog.getByText('Nenhuma configuração encontrada.').isVisible());

  const maintenance = nav.getByRole('button', {name:'Manutenção', exact:true});
  await maintenance.focus();
  await page.keyboard.press('Enter');
  assert.equal(await maintenance.getAttribute('aria-current'), 'true');
  assert.equal(await search.inputValue(), '');
  const categoryButtons = nav.getByRole('button');
  const categoryCount = await categoryButtons.count();
  const categoryShots = [];
  for (let index = 0; index < categoryCount; index++) {
    const button = categoryButtons.nth(index);
    const name = (await button.innerText()).trim();
    await button.click();
    assert.equal(await button.getAttribute('aria-current'), 'true', `categoria ativa: ${name}`);
    assert.equal(await dialog.locator('fieldset:visible').count(), 1, `conteúdo visível: ${name}`);
    const bounds = await dialog.evaluate(node => {
      const rect = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      const layout = node.querySelector('.settings-navigation-layout');
      return {width:rect.width,height:rect.height,cssHeight:style.height,cssMinHeight:style.minHeight,cssMaxHeight:style.maxHeight,layoutHeight:layout?.getBoundingClientRect().height,layoutFlex:layout && getComputedStyle(layout).flex};
    });
    if (index === 0) assert(bounds.height <= 560, `categoria curta sem altura excessiva: ${JSON.stringify(bounds)}`);
    const controls = await dialog.locator('fieldset:visible').evaluate(fieldset =>
      [...fieldset.querySelectorAll('button,input,select,textarea')].map(element => {
        const label = element.getAttribute('aria-label') || element.labels?.[0]?.innerText?.trim() || element.title || element.innerText?.trim() || element.getAttribute('placeholder') || '';
        return {tag:element.tagName.toLowerCase(),label};
      })
    );
    assert(controls.every(control => control.label), `todos os controles da categoria têm nome acessível: ${name}`);
    const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `categoria-${index + 1}`;
    const filename = `settings-category-${String(index + 1).padStart(2, '0')}-${slug}.png`;
    await page.screenshot({path:path.join(output,filename)});
    categoryShots.push({index:index + 1,name,filename,...bounds,controls});
  }
  require('node:fs').writeFileSync(path.join(output,'settings-categories.json'),JSON.stringify(categoryShots,null,2));
  await maintenance.click();
  assert.equal(await maintenance.getAttribute('aria-current'), 'true');
  const restore = dialog.getByRole('button', {name:'Restaurar preferências e layout',exact:true});
  await restore.click();
  await dialog.getByRole('button', {name:'Cancelar',exact:true}).click();
  assert.equal(await dialog.locator('.settings-maintenance-confirm').count(), 0);
  for (const [width,height] of [[1024,768],[1280,720],[640,640]]) {
    await page.setViewportSize({width,height});
    const fits = await dialog.evaluate(node => {
      const nav = node.querySelector('nav');
      const maximize = node.querySelector('.dialog-maximize');
      const navigationFits = nav.scrollWidth <= nav.clientWidth+1 ||
        (innerWidth <= 680 && getComputedStyle(nav).overflowX === 'auto' && nav.getBoundingClientRect().right <= node.getBoundingClientRect().right);
      return node.scrollWidth <= node.clientWidth+1 && navigationFits &&
        node.getBoundingClientRect().bottom <= innerHeight &&
        (!maximize || maximize.getBoundingClientRect().width <= 40);
    });
    assert(fits, `configurações sem overflow horizontal em ${width}x${height}`);
    await page.screenshot({path:path.join(output,`settings-viewport-${width}x${height}.png`)});
  }
  await search.focus();
  await page.keyboard.press('Tab');
  assert(await nav.getByRole('button').first().evaluate(node =>
    node === document.activeElement && node.matches(':focus-visible')), 'Tab revela o foco na primeira categoria');
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  await page.setViewportSize({width:1280,height:720});
  await page.locator('#settings').click();
  assert.equal(await nav.getByRole('button', {name:'Manutenção', exact:true}).last().getAttribute('aria-current'), 'true');
  const activeDialog = page.locator('dialog.studio-settings-navigation[open]');
  await activeDialog.getByRole('button', {name:'Fechar',exact:true}).click();
  await activeDialog.waitFor({state:'detached'});
};
