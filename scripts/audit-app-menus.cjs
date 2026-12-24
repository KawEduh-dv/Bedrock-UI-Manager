const fs=require('node:fs'),path=require('node:path');
module.exports=async(page,output)=>{
 fs.mkdirSync(output,{recursive:true});const rows=[],skipped=[];
 const captureOne=async(name,scope='body')=>{const file=String(rows.length+1).padStart(3,'0')+'-'+name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').slice(0,90)+'.png';
  const metrics=await page.locator(scope).last().evaluate(el=>{const bounds=el.getBoundingClientRect();return{width:innerWidth,height:innerHeight,horizontalOverflow:el.scrollWidth>el.clientWidth+2,clipped:[...el.querySelectorAll('button,input,select')].filter(n=>{const r=n.getBoundingClientRect();return r.width&&r.height&&(r.right>innerWidth+2||r.left<0||r.bottom>innerHeight+2);}).map(n=>(n.ariaLabel||n.title||n.textContent).trim()).slice(0,30),bounds:{x:bounds.x,y:bounds.y,width:bounds.width,height:bounds.height}};});
  await page.screenshot({path:path.join(output,file)});rows.push({name,file,...metrics});
  if(scope!=='body'){
   const scroll=page.locator(scope).last();
   const height=await scroll.evaluate(el=>el.scrollHeight-el.clientHeight);
   for(let offset=550;offset<height+550;offset+=550){await scroll.evaluate((el,y)=>el.scrollTop=y,offset);const extra=file.replace('.png','-parte-'+Math.ceil(offset/550)+'.png');await page.screenshot({path:path.join(output,extra)});}
   await scroll.evaluate(el=>el.scrollTop=0);
  }
 };
 const capture=async(name,scope='body')=>{const original=page.viewportSize()||{width:1366,height:768},sizes=[original,{width:1024,height:768},{width:640,height:640}],viewports=[...new Map(sizes.map(size=>[size.width+'x'+size.height,size])).values()];try{for(const size of viewports){await page.setViewportSize(size);const suffix=size.width===original.width&&size.height===original.height?'':' — '+size.width+'×'+size.height;await captureOne(name+suffix,scope);}}finally{await page.setViewportSize(original);}};
 await page.setViewportSize({width:1366,height:768});await capture('Workspace');
 const menus=page.locator('.studio-menubar>.studio-command-menu');
 for(let i=0;i<await menus.count();i++){
  const menu=menus.nth(i),summary=menu.locator(':scope>summary'),name=(await summary.innerText()).trim();
  await summary.click();await capture('Menu '+name);
  const groups=menu.locator('.studio-menu-panel details');
  for(let j=0;j<await groups.count();j++){const group=groups.nth(j),label=(await group.locator(':scope>summary').innerText()).trim();await group.locator(':scope>summary').click();if(await group.getAttribute('open')!==null)await capture(name+' - '+label);await group.evaluate(e=>e.open=false);}
  await menu.evaluate(e=>e.open=false);
 }
 const commands=['resources','localization','external-data','variables-definitions','usage-context','elements','symbols','editor-library','screen-contents','addon-scenarios','debug-interactions','reference-learning','tutorial-actions','learning-actions-examples'];
 for(const command of commands){
  await page.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.querySelectorAll('.studio-command-menu[open]').forEach(d=>d.open=false);});
  const selector='[data-command-for="'+command+'"]';
  if(!await page.locator(selector).count()){skipped.push({command,reason:'Comando ausente no DOM'});continue;}
  const name=(await page.locator(selector).first().textContent()).trim()||command;
  await page.locator(selector).first().evaluate(b=>b.click());
  try{await page.locator('dialog[open]').last().waitFor({timeout:2500});await capture(name,'dialog[open]');}
  catch{await capture(name+' - estado do workspace');skipped.push({command,reason:'Não abriu diálogo independente; registrado o workspace resultante'});}
 }
 await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
 await page.evaluate(()=>window.studioTest.textureBrowser.open({reference:'textures/ui/used',apply:async()=>{}}));await capture('Biblioteca de texturas','dialog[open]');
 await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
 await page.evaluate(()=>window.studioTest.textureEditor.open({reference:'textures/ui/used'}));await capture('Editor de imagens','dialog[open]');
 await page.evaluate(()=>window.studioTest.textureEditor.close());
 for(const [label,selector] of [['Configurações','#settings'],['Crafting Preview Studio','#crafting-studio-open'],['Importar do Minecraft','#studio-form-capture'],['Central de Aprendizado','#learning-center']]){
  await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  if(await page.locator(selector).count()){await page.locator(selector).evaluate(b=>b.click());try{await page.locator('dialog[open]').last().waitFor({timeout:5000});await capture(label,'dialog[open]');const tabs=page.locator('dialog[open]').last().locator('[role=tab]');for(let j=0;j<await tabs.count();j++){const tab=tabs.nth(j),title=(await tab.textContent()).trim();await tab.click();await capture(label+' - '+title,'dialog[open]');}}catch(e){skipped.push({command:label,reason:e.message.slice(0,160)});}}
 }
 for(const [label,key] of [['Inventário de teste','inventoryWorkbench'],['Cenários dinâmicos','dynamicScenarios'],['Home','workspaceHome']]){
  await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  try{await page.evaluate(async key=>{const t=window.studioTest;if(typeof t.learningCenter?.stop!=='function')throw Error('Central de Aprendizado sem método stop');t.learningCenter.stop();if(document.querySelector('.learning-callout,.learning-spotlight'))throw Error('Tutorial permaneceu sobre a tela');if(key==='inventoryWorkbench')t.addDocument({name:'auditoria-inventario.json',text:JSON.stringify({namespace:'crafting',main:{type:'panel',size:[320,200]}})});const tool=t[key];if(typeof tool?.open!=='function')throw Error('Sem método open');await tool.open();},key);await capture(label);if(key==='inventoryWorkbench'){const dialog=page.locator('dialog.dynamic-scenarios').last(),items=dialog.locator('select[aria-label="Itens da categoria"]'),empty=dialog.locator('.inventory-workbench-empty');if(!await empty.isVisible()||!await items.isHidden())throw Error('Estado vazio do Inventário não explica os itens de teste.');const available=await dialog.getByLabel("Adicionar item à categoria",{exact:true}).locator("option").evaluateAll(options=>options.slice(0,40).map(option=>option.value));await dialog.getByRole("button",{name:"Preencher categoria (40 amostras)",exact:true}).click();const assigned=await page.evaluate(()=>{const s=window.studioTest.inventoryWorkbench.state();return(s.rows[s.category]||[]).map(item=>item.id);});if(JSON.stringify(assigned)!==JSON.stringify(available)||await items.locator("option").count()!==available.length||await items.isVisible()!==Boolean(available.length)||await empty.isVisible()===Boolean(available.length))throw Error("Preencher categoria não preservou as amostras disponíveis no catálogo ("+available.length+").");await dialog.locator('select[aria-label="Categoria esquerda"]').selectOption('equipment');if(!await empty.isVisible())throw Error('A troca de categoria não restaurou o estado vazio.');}}catch(e){if(key==='inventoryWorkbench')throw e;skipped.push({command:label,reason:e.message.slice(0,160)});}
 }
 await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
 await page.evaluate(()=>window.studioTest.learningCenter.start('action-animation'));
 await page.locator('.learning-callout').waitFor({state:'visible'});
 await page.evaluate(()=>window.studioTest.workspaceHome.open());
 await page.waitForFunction(()=>!document.querySelector('.learning-callout,.learning-spotlight'));
 if(await page.locator('#workspace-home').isHidden())throw Error('A Home não abriu após encerrar o tutorial.');
 await page.keyboard.press('Control+Shift+P');await capture('Paleta de comandos','dialog[open]');await page.keyboard.press('Escape');
 const viewports=[...new Set(rows.map(row=>row.width+'x'+row.height))],screenAreaCount=new Set(rows.map(row=>row.name.replace(/ — \d+×\d+$/,'')).filter(Boolean)).size;
 fs.writeFileSync(path.join(output,'inventario.json'),JSON.stringify({capturedAt:new Date().toISOString(),fixture:true,screenAreaCount,viewports,rows,skipped},null,2));
 return rows.length;
};
