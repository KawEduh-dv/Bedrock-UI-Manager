// Caminhos da interface atual para os testes. Os comandos da antiga barra de botões
// vivem nos menus e as opções da prévia num painel recolhido: o teste abre o menu e
// clica como a pessoa faz, em vez de procurar um botão que não está mais visível.

async function openDetails(details){
 if(!await details.evaluate(node=>node.open))await details.locator(':scope>summary').click();
}
const detailsTitled=(page,scope,title)=>page.locator(scope).filter({has:page.locator(':scope>summary',{hasText:title})});
// O aplicativo web abre na tela Início, que cobre o editor. Com STUDIO_TEST ela não aparece.
export async function leaveHome(page){
 const home=page.locator('#workspace-home');
 if(await home.isVisible())await home.getByRole('button',{name:'Voltar ao editor',exact:true}).click();
}
// Abre o menu que contém o comando e clica no item. id é o id do botão original.
export async function runCommand(page,id){
 const item=page.locator(`[data-command-for="${id}"]`);
 await openDetails(item.locator('xpath=ancestor::details[contains(@class,"studio-command-menu")]'));
 await item.click();
}
export async function openMenu(page,id){await openDetails(page.locator('#studio-menu-'+id));}
// Ferramentas > Ferramentas de prévia, onde ficam inventário, entidades e comparação.
export async function openPreviewTools(page){
 await openMenu(page,'tools');
 await openDetails(detailsTitled(page,'.preview-tools-menu','Ferramentas de prévia'));
}
// Ferramentas > Inserção rápida, com os modelos que antes ficavam na coluna esquerda.
export async function openQuickInsert(page){
 await openMenu(page,'tools');
 await openDetails(detailsTitled(page,'#studio-menu-tools details','Inserção rápida'));
}
// Ajuda > Ajuda, com documentação, tutorial e boas-vindas.
export async function openHelp(page){
 await openMenu(page,'help');
 await openDetails(page.locator('#help-menu'));
}
// O Inspector agrupa o conteúdo em painéis recolhidos, que voltam fechados a cada seleção.
export async function openInspectorGroup(page,selector){await openDetails(page.locator('#inspector '+selector));}
// O Monaco carrega sob demanda: espera o modelo antes de usar seletor, foco ou coordenadas.
export async function waitForCodeEditor(page){await page.waitForFunction(()=>window.studioTest.editor.workspace?.editor.getModel());}
// Clique direito > Opções de desagrupamento. O duplo clique agora entra na edição dos filhos.
export async function openChildLayoutOptions(page,point){
 await page.mouse.click(point.x,point.y,{button:'right'});
 await page.getByRole('button',{name:'Hierarquia  ›',exact:true}).hover();
 await page.getByRole('menuitem',{name:'Opções de desagrupamento',exact:true}).click();
 await page.getByRole('dialog',{name:'Editar filho do layout',exact:true}).waitFor();
}
// Painel de opções da prévia: resolução, zoom, grade, modo de interação e afins.
export async function openPreviewOptions(page){await openDetails(page.locator('.studio-preview-options'));}
// As opções ficam em abas e, algumas, em Seleção avançada: abre até o controle aparecer.
export async function revealPreviewOption(page,selector){
 await openPreviewOptions(page);
 const control=page.locator(selector),tab=await control.evaluate(node=>node.closest('[role=tabpanel]')?.getAttribute('aria-labelledby'));
 if(tab)await page.locator('#'+tab).click();
 const advanced=page.locator('.preview-selection-options');
 if(await advanced.evaluate((node,selector)=>!!node.querySelector(selector),selector))await openDetails(advanced);
 return control;
}
// Muda a opção e fecha o painel, que senão fica por cima da prévia.
export async function setPreviewOption(page,selector,value){
 const control=await revealPreviewOption(page,selector);
 if(typeof value==='boolean')await control.setChecked(value);
 else if(await control.evaluate(node=>node.tagName==='SELECT'))await control.selectOption(String(value));
 else{await control.fill(String(value));await control.press('Tab');}
 await control.press('Escape');
}
export async function setPreviewSize(page,width,height){
 await revealPreviewOption(page,'#width');
 await page.locator('#width').fill(String(width));await page.locator('#width').press('Tab');
 await page.locator('#height').fill(String(height));await page.locator('#height').press('Tab');
 await page.locator('#height').press('Escape');
}
// A árvore do Explorador lista o pack aberto. A busca expande as pastas.
export async function openTreeFile(page,relative){
 await page.locator('#file-search').fill(relative);
 await page.getByRole('button',{name:relative,exact:true}).click();
}
// A árvore não lista a base vanilla: abre o arquivo pelo mesmo caminho do clique na árvore.
export async function openVanillaFile(page,relative){
 await page.evaluate(async relative=>{
  const t=window.studioTest,file=t.assets.files.find(file=>file.relative===relative);
  if(!file)throw Error('Arquivo ausente na base vanilla: '+relative);
  await t.prepareOpen(async()=>t.addDocument(await window.studio.read(file.path)));
 },relative);
}
// Exportar abre o diálogo de compatibilidade antes de gravar. save(true) fica pendente
// até a resposta, então quem chama precisa confirmar em paralelo.
export async function exportCopy(page){
 const saving=page.evaluate(()=>window.studioTest.save(true));
 await confirmExport(page);
 await saving;
}
export async function confirmExport(page){
 const dialog=page.getByRole('dialog',{name:'Compatibilidade da exportação',exact:true});
 await dialog.waitFor();
 await dialog.getByRole('button',{name:'Continuar exportação',exact:true}).click();
}
