const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict'),os=require('node:os'),crypto=require('node:crypto');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts/rust-migration');
(async()=>{
 const executable=process.argv[2]==='--release'?path.join(process.env.LOCALAPPDATA,'CodexDev/rust/target-bedrock-ui/release/bedrock-ui-manager-rust.exe'):process.argv[2]||path.join(process.env.LOCALAPPDATA,'CodexDev/rust/target-bedrock-ui/debug/bedrock-ui-manager-rust.exe');
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bui-rust-ui-'));
 const pack=path.join(profile,'pack');fs.mkdirSync(path.join(pack,'ui'),{recursive:true});
 fs.writeFileSync(path.join(pack,'manifest.json'),JSON.stringify({format_version:2,header:{name:'Teste de regressão Rust',uuid:'9384c60b-7133-4100-9d5f-540dd934ba75',version:[1,0,0],min_engine_version:[1,21,0]},modules:[{type:'resources',uuid:'2156b20e-c2ac-4c5e-a70a-c919dbff97f9',version:[1,0,0]}]}));
 const file=path.join(pack,'ui/regressao_rust.json');
 const original=JSON.stringify({namespace:'regressao_rust',main:{type:'panel',size:[320,200],controls:[{title:{type:'label',text:'Teste real do backend Rust',size:[200,20]}},{icon:{type:'image',texture:'textures/ui/used',size:[16,16]}}]},unused_template:{type:'panel',unknown_field:42}},null,2);
 fs.writeFileSync(file,original);
 const catalogFile=path.join(pack,'ui/_ui_defs.json'),catalogText='// keep catalog comments\r\n{"custom":"unchanged", "ui_defs":[\r\n    // registered on export\r\n  ], "note":"preserve",}\r\n',encodeCatalog=text=>Buffer.concat([Buffer.from([0xff,0xfe]),Buffer.from(text,'utf16le')]),catalogBytes=encodeCatalog(catalogText);
 fs.writeFileSync(catalogFile,catalogBytes);
 const pixel=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64');
 for(const relative of ['textures/ui/used.png','textures/ui/unused.png','textures/items/unrelated.png']){const target=path.join(pack,relative);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,pixel);}
 fs.writeFileSync(path.join(pack,'textures/ui/used.json'),JSON.stringify({nineslice_size:1,base_size:[1,1]}));
 const testPort=await new Promise((resolve,reject)=>{const server=require('node:net').createServer();server.once('error',reject);server.listen(0,'127.0.0.1',()=>{const port=server.address().port;server.close(()=>resolve(port));});});
 const started=performance.now(),child=cp.spawn(executable,[file],{env:{...process.env,BUI_RUST_DATA:path.join(profile,'data'),BUI_RUST_TEST:'1',BUI_RUST_TEST_PORT:String(testPort),BUI_RUST_TEST_ROOT:pack},stdio:'ignore',windowsHide:true});
 const failures=[],requests=[],calls=[];let page,browser;
 try{
  let endpoint;
  for(let i=0;i<150;i++){try{const response=await fetch('http://127.0.0.1:'+testPort+'/json/version');endpoint=(await response.json()).webSocketDebuggerUrl;if(endpoint)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  if(!endpoint)throw Error('WebView2 não disponibilizou CDP em 30 s.');
  browser=await chromium.connectOverCDP(endpoint);page=browser.contexts()[0].pages()[0];
  page.on('pageerror',e=>failures.push(e.message));page.on('requestfailed',r=>requests.push({url:r.url(),failure:r.failure()}));
  await page.waitForSelector('#canvas',{state:'visible',timeout:30000});
  await page.waitForFunction(()=>document.querySelector('#tabs')?.textContent.includes('regressao_rust.json'),{timeout:30000});
  const dismissMissingVanilla=page.getByRole('button',{name:'Agora não',exact:true});if(await dismissMissingVanilla.count())await dismissMissingVanilla.click();
  const readyMs=Math.round(performance.now()-started);
  const info=await page.evaluate(()=>({title:document.title,api:Object.keys(window.studio),startupFailures:window.__studioStartupFailures||[],canvas:[...document.querySelectorAll('canvas')].map(c=>({width:c.width,height:c.height})),text:document.body.innerText.slice(0,1800)}));
  assert(info.canvas.some(c=>c.width>0&&c.height>0),'prévia renderizada');assert.deepEqual(info.startupFailures,[]);
  // Compare at the same explicit preview scale; automatic fit varies with display DPI.
  await page.evaluate(()=>{const zoom=document.querySelector('#zoom');if(!zoom)throw Error('controle de zoom ausente');zoom.value='1.5';zoom.dispatchEvent(new Event('input',{bubbles:true}));zoom.dispatchEvent(new Event('change',{bubbles:true}));});
  await page.waitForFunction(()=>document.querySelector('#zoom')?.value==='1.5');
  const zoomControl = await page.locator('#zoom').evaluate(select => ({
    scale: select.selectedOptions[0]?.textContent.trim(),
    color: getComputedStyle(select).color, background: getComputedStyle(select).backgroundColor,
    appearance: getComputedStyle(select).appearance,
  }));
  assert.equal(zoomControl.scale, '150%');
  assert.notEqual(zoomControl.color, zoomControl.background, 'Preview scale remains legible on its themed surface');
  assert.equal(zoomControl.appearance, 'none');
  calls.push('preview-zoom-visible-scale-and-themed-control');
  const previewDefaults=await page.evaluate(()=>({zoom:document.querySelector('#zoom')?.value,footer:document.querySelector('footer')?.innerText||''}));
  assert.equal(previewDefaults.zoom,'1.5','prévia abre na escala 150% da referência Electron 0.7.14-beta.3');
  assert(previewDefaults.footer.includes(JSON.parse(fs.readFileSync(path.join(root,'rust-app/tauri.conf.json'),'utf8')).version),'versão exibida no rodapé corresponde à build do manifesto');
  calls.push('preview-matches-electron-0.7.14-reference-scale-and-build-version');
  const inventoryLayout=await page.evaluate(()=>{
   const panel=document.createElement('aside');panel.className='inventory-library';Object.assign(panel.style,{position:'fixed',right:'8px',top:'8px',height:'300px',width:'250px'});
   const gallery=document.createElement('div');gallery.className='inventory-item-gallery';
   for(const label of ['Diamond Sword','A Very Long Custom Addon Item Name']){const button=document.createElement('button'),image=document.createElement('img'),name=document.createElement('span');image.alt='';name.textContent=label;button.title=label+' · example:long_item';button.append(image,name);gallery.append(button)}
   panel.append(gallery);document.body.append(panel);
   const measure=()=>({columns:getComputedStyle(gallery).gridTemplateColumns.trim().split(/\s+/).length,iconWidth:getComputedStyle(gallery.querySelector('img')).width,labelClamp:getComputedStyle(gallery.querySelector('span')).webkitLineClamp,scrollsHorizontally:gallery.scrollWidth>gallery.clientWidth+1});
   const narrow=measure();panel.style.width='360px';const wide=measure();panel.remove();return{narrow,wide};
  });
  assert.equal(inventoryLayout.narrow.columns,1,'painel estreito usa uma coluna para manter os nomes legíveis');assert.equal(inventoryLayout.narrow.iconWidth,'34px');assert.equal(inventoryLayout.narrow.labelClamp,'2');assert.equal(inventoryLayout.narrow.scrollsHorizontally,false);assert(inventoryLayout.wide.columns>=2,'duas colunas só aparecem com espaço suficiente');calls.push('inventory-library-responsive-cards-and-readable-names');
  const menuAtlas=path.join(out,'menu-atlas-beta44');fs.mkdirSync(menuAtlas,{recursive:true});
  const topMenus=page.locator('.studio-menubar>.studio-command-menu');assert.equal(await topMenus.count(),6,'seis menus principais');
  await page.waitForFunction(()=>document.querySelectorAll('#studio-menu-file .studio-menu-group').length===3);
  assert.equal(await page.locator('#studio-menu-file .studio-menu-group button[role="menuitem"]').count(),12,'organização preserva as doze ações nos três grupos de Arquivo');
  const viewMenu=page.locator('#studio-menu-view');
  await viewMenu.locator(':scope>summary').click();await viewMenu.locator('.studio-menu-panel').waitFor({state:'visible'});
  const viewSections=viewMenu.locator('.studio-menu-panel > details.studio-menu-promoted');
  assert(await viewSections.count()>0,'Exibir mantém suas seções navegáveis');
  assert.notEqual((await viewSections.first().locator(':scope>summary').textContent()).trim(),'Exibir','seções internas não repetem o título do menu');
  assert.equal(await viewSections.evaluateAll(rows=>rows.filter(row=>row.open).length),0,'Exibir inicia com seções recolhidas para reduzir a lista visível');
  const firstViewSection=viewSections.first(),viewSummary=firstViewSection.locator(':scope>summary');
  await viewSummary.click();await page.waitForFunction(element=>element.open,await firstViewSection.elementHandle());
  assert(await firstViewSection.locator(':scope>button').count()>0,'Exibir mostra seus comandos ao expandir a seção');
  await viewSummary.click();await page.waitForFunction(element=>!element.open,await firstViewSection.elementHandle());
  const toolsGroups=page.locator('#studio-menu-tools .studio-menu-panel > .studio-menu-group');
  const resourceGroups=page.locator('#studio-menu-resources .studio-menu-panel > .studio-menu-group');
  await page.waitForFunction(()=>document.querySelectorAll('#studio-menu-tools .studio-menu-group').length===1&&document.querySelectorAll('#studio-menu-resources .studio-menu-group').length===1);
  assert.equal(await toolsGroups.count(),1,'Ferramentas reúne as ações de inspeção em um grupo');
  assert.equal(await toolsGroups.locator('button[role="menuitem"]').count(),7,'as sete ações de inspeção continuam disponíveis');
  assert.equal(await resourceGroups.count(),1,'Recursos reúne os dados de suporte num grupo');
  assert.equal(await resourceGroups.locator('button[role="menuitem"]').count(),4,'as quatro ações de dados continuam disponíveis');
  assert.equal(await page.locator('#studio-menu-tools .studio-menu-panel button[role="menuitem"]').count(),11,'Ferramentas preserva as onze ações');
  assert.equal(await page.locator('#studio-menu-resources .studio-menu-panel button[role="menuitem"]').count(),7,'Recursos preserva as sete ações');
  const menuReport=[];
  for(let index=0;index<await topMenus.count();index++){
    const menu=topMenus.nth(index),summary=menu.locator(':scope>summary'),name=(await summary.innerText()).trim();
    await summary.click();await menu.locator('.studio-menu-panel').waitFor({state:'visible'});
    if(menu.id==='studio-menu-help')assert(!((await menu.locator('.studio-menu-promoted > summary').allTextContents()).map(text=>text.trim()).includes('Ajuda')),'a seção interna de Ajuda não repete o título do menu');
    const actions=await menu.locator('.studio-menu-panel button[role="menuitem"]').evaluateAll(buttons=>buttons.map(button=>({label:button.textContent.trim(),command:button.dataset.commandFor||''})));
    const groups=await menu.locator(':scope > .studio-menu-panel > .studio-menu-group').evaluateAll(rows=>rows.map(row=>({title:row.querySelector(':scope>summary')?.textContent||'',actions:[...row.querySelectorAll(':scope>button[role="menuitem"]')].map(button=>button.dataset.commandFor||button.textContent.trim())})));
    const slug=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
    await page.screenshot({path:path.join(menuAtlas,`${String(index+1).padStart(2,'0')}-${slug}.png`)});
    menuReport.push({name,actions:actions.filter(row=>row.label),groups});
    await summary.click();
  }
  fs.writeFileSync(path.join(menuAtlas,'menus.json'),JSON.stringify(menuReport,null,2));calls.push('six-main-menus-screenshot-atlas-and-file-action-groups');
  const helpMenu = page.locator('#studio-menu-help > summary');
  const appInfo = page.getByRole('menuitem', { name: 'Informações do aplicativo', exact: true });
  await helpMenu.focus();
  await page.keyboard.press('Enter');
  await appInfo.waitFor();
  // Reach the command from the Help menu with the keyboard alone.
  for (let i = 0; i < 20 && !await appInfo.evaluate(button => button === document.activeElement); i++) {
    await page.keyboard.press('Tab');
  }
  assert(await appInfo.evaluate(button => button === document.activeElement), 'Help exposes the information command in keyboard order');
  await page.keyboard.press('Enter');
  const appInfoDialog = page.locator('#studio-distribution-dialog');
  await appInfoDialog.getByRole('heading', { name: 'Licença e termos de uso' }).waitFor();
  const language = appInfoDialog.locator('#distribution-language');
  assert.equal(await appInfoDialog.getByLabel('Idioma dos documentos').count(), 1);
  assert(await language.evaluate(input => input === document.activeElement), 'Dialog focuses the language selector');
  await page.keyboard.press('Tab');
  const policy = appInfoDialog.getByLabel('Documento', { exact: true });
  assert(await policy.evaluate(input => input === document.activeElement));
  await page.keyboard.press('ArrowDown');
  await appInfoDialog.getByRole('heading', { name: 'Aviso de privacidade e retenção' }).waitFor();
  await page.keyboard.press('Tab');
  const policyText = appInfoDialog.getByRole('region', { name: 'Aviso de privacidade e retenção' });
  assert(await policyText.evaluate(region => region === document.activeElement), 'Document can receive focus for keyboard scrolling');
  await page.keyboard.press('Tab');
  const closeInfo = appInfoDialog.getByRole('button', { name: 'Fechar' });
  assert(await closeInfo.evaluate(button => button === document.activeElement));
  await page.keyboard.press('Shift+Tab');
  assert(await policyText.evaluate(region => region === document.activeElement));
  await language.selectOption('en');
  await appInfoDialog.getByRole('heading', { name: 'Privacy and retention notice' }).waitFor();
  await language.selectOption('es');
  await appInfoDialog.getByRole('heading', { name: 'Aviso de privacidad y conservación' }).waitFor();
  assert.equal(await appInfoDialog.getAttribute('lang'), 'es');
  await appInfoDialog.getByLabel('Documento', { exact: true }).selectOption('ACCESSIBILITY');
  assert((await appInfoDialog.getByRole('region', { name: 'Accesibilidad del editor' }).innerText()).includes('kawaeduardo22@gmail.com'));
  const discordContact = appInfoDialog.getByRole('link', { name: 'perfil de Discord' });
  assert.equal(await discordContact.getAttribute('href'), 'https://discord.com/users/1470777757406466092');
  await discordContact.focus();
  assert(await discordContact.evaluate(link => document.activeElement === link));
  await appInfoDialog.getByLabel('Documento', { exact: true }).selectOption('SECURITY');
  assert.equal(await discordContact.count(), 1);
  await appInfoDialog.getByLabel('Documento', { exact: true }).selectOption('ACCESSIBILITY');
  await page.screenshot({path:path.join(out,'distribution-accessibility.png')});
  await page.keyboard.press('Escape');
  await appInfoDialog.waitFor({state:'detached'});
  await page.waitForFunction(() => document.activeElement === document.querySelector('#studio-menu-help > summary') ||
    document.activeElement === document.getElementById('studio-distribution-info'));
  if (await helpMenu.evaluate(summary => summary.parentNode.open)) await page.keyboard.press('Escape');
  calls.push('distribution-notices-offline-three-languages-and-keyboard-focus');
  const palette=page.getByRole('dialog',{name:'Paleta de comandos'});
  await page.keyboard.press('Control+Shift+P');await palette.waitFor();
  const paletteSearch=palette.getByRole('searchbox',{name:'Pesquisar comandos'});
  const paletteRows=palette.getByRole('option'),paletteCount=await paletteRows.count();assert(paletteCount>10,'paleta reúne ações já registradas nos menus');
  assert((await paletteRows.locator('small').allTextContents()).every(text=>text.trim()),'paleta não mistura botões de outras áreas com itens dos menus');
  await paletteSearch.fill('Salvar');assert((await palette.getByRole('option').allTextContents()).some(text=>text.includes('Salvar')),'busca localiza ações de salvamento');
  await page.screenshot({path:'artifacts/beta43-command-palette.png'});
  await page.keyboard.press('Escape');await palette.waitFor({state:'hidden'});calls.push('command-palette-shortcut-search-and-dismiss');
  const fontInfo=await page.evaluate(async()=>{const info=await window.studio.gameFonts({action:'list'});return {automatic:info.automatic,families:info.fonts.map(f=>f.family),loaded:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family)};});
  for(const family of ['MinecraftSeven','MinecraftFive','MinecraftTen'])assert(fontInfo.loaded.includes(family),'fonte real carregada: '+family);
  assert(fontInfo.automatic.count>=3);calls.push('automatic-game-fonts');
  const watches=await page.evaluate(async()=>{const t=window.studioTest,request={sources:[...t.assets.sources.keys()],documents:[t.getDocument().path]},first=await window.studio.watchResources(request),start=performance.now(),second=await window.studio.watchResources(request);return{first,second,repeatMs:performance.now()-start};});assert.equal(watches.second.reusedSnapshot,true);calls.push('unchanged-resource-watches-reuse-snapshot');
  await page.evaluate(()=>window.studioTest.textureBrowser.open({reference:'textures/ui/used',apply:async()=>{}}));const textures=page.getByRole('dialog',{name:'Seletor visual de texturas',exact:true});await textures.waitFor();assert.equal(await textures.getByRole('navigation',{name:'Coleções de texturas',exact:true}).count(),1);await page.waitForFunction(()=>document.querySelector('.studio-texture-summary')?.textContent.includes('1 × 1'));assert.equal(await textures.locator('.texture-detail details').getAttribute('open'),null);assert((await textures.getByRole('button',{name:'Nova textura',exact:true}).textContent()).includes('Nova textura'));const importCaption=textures.locator('summary').getByText('Importar pasta',{exact:true}),importPrefix=textures.getByLabel('Prefixo da pasta importada',{exact:true});assert(!(await importPrefix.isVisible()));await importCaption.click();await importPrefix.waitFor({state:'visible'});await importCaption.click();await importPrefix.waitFor({state:'hidden'});calls.push(await require("./test-texture-picker-canvas.cjs")(page,textures,out));await page.screenshot({path:path.join(out,'native-texture-collections.png')});await textures.getByRole('button',{name:'Cancelar',exact:true}).click();await textures.waitFor({state:'detached'});calls.push('texture-collections-and-readable-details');
  assert(await page.locator('#tree .studio-hierarchy-guides').count()>0,'hierarchy shows parent/child guide lines');calls.push('hierarchy-parent-child-guides');
  await page.getByRole('button',{name:'Estrutura do arquivo',exact:true}).click();
  const structure=page.getByRole('dialog',{name:'Estrutura completa do arquivo',exact:true});await structure.waitFor();
  await page.evaluate(()=>{window.sawStructureInsertion=false;document.addEventListener('dragover',()=>{const row=document.querySelector('[data-drop-position]');if(row&&getComputedStyle(row).boxShadow!=='none')window.sawStructureInsertion=true;});});
  const dragTarget=structure.locator('[data-code-path]').filter({has:page.locator('[aria-label="Arrastar namespace"]')});
  await structure.locator('[aria-label="Arrastar unused_template"]').dragTo(dragTarget,{targetPosition:{x:80,y:3}});
  assert(await page.evaluate(()=>window.sawStructureInsertion),'native structure drag shows insertion line');
  assert.deepEqual(await page.evaluate(()=>Object.keys(window.studioTest.getDocument().data)),['unused_template','namespace','main']);
  assert.equal(await page.evaluate(()=>window.studioTest.getDocument().undoStack.length),1);
  await structure.getByRole('button',{name:'Desfazer',exact:true}).click();assert.equal(await page.evaluate(()=>window.studioTest.getDocument().text),original);calls.push('code-structure-real-pointer-drag-and-single-undo');
  await structure.getByRole('button',{name:'Subir unused_template',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>Object.keys(window.studioTest.getDocument().data)),['namespace','unused_template','main']);
  assert.equal(await page.evaluate(()=>window.studioTest.getDocument().data.unused_template.unknown_field),42);
  await structure.getByRole('button',{name:'Desfazer',exact:true}).click();assert.equal(await page.evaluate(()=>window.studioTest.getDocument().text),original);
  await page.screenshot({path:path.join(out,'native-code-structure.png')});
  await structure.getByRole('button',{name:'Fechar',exact:true}).click();await structure.waitFor({state:'detached'});calls.push('complete-code-structure-and-exact-undo');
  const uiPlan=await page.evaluate(()=>window.studioTest.planUiExport()),uiExport=await page.evaluate(request=>window.studio.exportPreview(request),uiPlan),uiPaths=uiExport.entries.map(row=>row.relative);assert(uiPaths.includes('textures/ui/used.png'));assert(uiPaths.includes('textures/ui/used.json'),'used texture metadata stays in UI export');assert(!uiPaths.includes('textures/ui/unused.png'));assert(!uiPaths.includes('textures/items/unrelated.png'));assert(await page.locator('#export-ui-zip').count()===1);calls.push('ui-zip-plan-excludes-unreferenced-textures');
  const identity=await page.evaluate(file=>window.studio.inspectFile(file),file);assert.equal(identity.text,original);assert.equal(identity.lossless,true);calls.push('inspectFile');
  const changed=original.replace('Teste real do backend Rust','Alteração salva em Rust');
  const saved=await page.evaluate(({file,text,expected})=>window.studio.save({file,text,expected}),{file,text:changed,expected:original});assert.equal(saved.text,changed);assert.equal(fs.readFileSync(file,'utf8'),changed);assert.equal(JSON.parse(fs.readFileSync(file+'.bak','utf8')).$bedrock_ui_history,1);assert((await page.evaluate(file=>window.studio.read(file),file)).undoHistory.includes(original));calls.push('save');
  fs.writeFileSync(file,changed+'\n');
  const conflict=await page.evaluate(({file,text,expected})=>window.studio.save({file,text,expected}),{file,text:original,expected:changed});assert.equal(conflict.conflict,true);assert.equal(fs.readFileSync(file,'utf8'),changed+'\n');calls.push('external-conflict');
  const library=await page.evaluate(()=>window.studio.library({presets:[{name:'Teste'}],templates:[]}));assert.equal(library.presets[0].name,'Teste');calls.push('library');
  await page.evaluate(()=>window.studio.recovery({action:'write',drafts:[{id:'rust-regression',kind:'document',name:'rascunho.json',text:'{"namespace":"teste"}',path:null}],remove:[]}));
  const drafts=await page.evaluate(()=>window.studio.recovery({action:'list'}));assert(drafts.drafts.some(d=>d.id==='rust-regression'));calls.push('recovery');
  await page.getByRole('button',{name:'JSON',exact:true}).click();await page.waitForSelector('.monaco-editor',{state:'visible',timeout:30000});calls.push('monaco-loaded');
  await page.getByRole('button',{name:'Visual',exact:true}).click();
  const preview=await page.evaluate(project=>window.studio.exportPreview({project}),pack),exportedCatalog=preview.entries.find(e=>e.relative==='ui/_ui_defs.json'),expectedCatalog=encodeCatalog(catalogText.replace('  ], "note"','    "ui/regressao_rust.json"\r\n  ], "note"'));
  assert(preview.entries.some(entry=>entry.relative==='textures/ui/unused.png'),'full-pack mode preserves unrelated assets');
  assert(exportedCatalog,'catalog present in native export preview');assert.equal(exportedCatalog.sha256,crypto.createHash('sha256').update(expectedCatalog).digest('hex'),'native export preserves catalog comments and UTF-16');assert.deepEqual(fs.readFileSync(catalogFile),catalogBytes);calls.push('export-catalog-comments-and-encoding');
  const labelLayout=await page.evaluate(async()=>{
    const t=window.studioTest;
    const text=JSON.stringify({namespace:'label_alignment',main:{type:'panel',size:[480,230],controls:['left','center','right'].map((align,i)=>({['caption_'+align]:{type:'label',text:'First'+i+'\nLast'+i,size:[145,90],offset:[(i-1)*155,0],text_alignment:align}}))}});
    t.addDocument({name:'label-alignment.json',text});await document.fonts.ready;t.render();
    const ctx=t.getPreview().canvas.getContext('2d'),originalFill=ctx.fillText,calls=[];
    ctx.fillText=function(text,x,y,...args){if(/^(First|Last)\d$/.test(text)){const m=this.measureText('Mg');calls.push({text,x,y,baselineOffset:(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2});}return originalFill.call(this,text,x,y,...args);};
    try{t.draw();}finally{ctx.fillText=originalFill;}
    const rows=['left','center','right'].map((align,i)=>{const node=t.getScene().items.find(n=>n.name==='caption_'+align),first=calls.find(c=>c.text==='First'+i),last=calls.find(c=>c.text==='Last'+i);return{align,expectedFirstLineCenter:node.y+6,actualFirstLineCenter:first.y-first.baselineOffset,lineAdvance:last.y-first.y,firstX:first.x,nodeX:node.x};});
    return{rows,unchanged:t.getDocument().text===text};
  });
  for(const row of labelLayout.rows){assert(Math.abs(row.actualFirstLineCenter-row.expectedFirstLineCenter)<=1,'multiline label starts at the top: '+JSON.stringify(row));assert.equal(row.lineAdvance,12);if(row.align==='left')assert.equal(row.firstX,row.nodeX);}
  assert(labelLayout.unchanged,'rendering labels does not modify JSON');calls.push('multiline-label-top-and-horizontal-alignment');
  await page.screenshot({path:path.join(out,'native-label-alignment.png')});
  const openFileActivity=await page.evaluate(()=>{
    const t=window.studioTest;
    t.addDocument({name:'open-dirty.json',text:JSON.stringify({namespace:'open_dirty',main:{type:'panel',size:[120,80]}})});
    t.getDocument().edit(['namespace'],'open_dirty_changed');
    t.addDocument({name:'open-saved.json',text:JSON.stringify({namespace:'open_saved',main:{type:'panel',size:[120,80]}})});
    document.querySelector('.studio-activity-button[data-activity="changes"]').click();
    const dialog=document.querySelector('dialog[aria-label="Arquivos abertos e alterações"]');
    return {summary:dialog?.querySelector('p')?.textContent,heading:dialog?.querySelector('h3')?.textContent,rows:[...(dialog?.querySelectorAll('button')||[])].map(button=>button.textContent)};
  });
  await page.screenshot({path:path.join(out,'open-files-activity-beta38.png')});
  assert(openFileActivity.summary?.includes('abas abertas'),'Changes activity reports open tabs');
  assert(openFileActivity.summary?.includes('com alterações não salvas'),'Changes activity reports dirty tab count');
  assert.equal(openFileActivity.heading,'Abas abertas');
  assert(openFileActivity.rows.some(row=>row.includes('open-dirty.json')&&row.includes('Alterações não salvas')));
  assert(openFileActivity.rows.some(row=>row.includes('open-saved.json')&&row.includes('Salvo')));
  await page.getByRole('dialog',{name:'Arquivos abertos e alterações'}).getByRole('button',{name:'Fechar',exact:true}).click();
  calls.push('open-files-activity-lists-saved-and-dirty-tabs');
  calls.push(...await require('./test-texture-document-ui.cjs')(page,pack,out));
  await require('./test-settings-navigation.cjs')(page,out);
  calls.push('settings-categories-keyboard-search-and-maintenance');
  if(process.env.BUI_MENU_AUDIT)await require('./audit-app-menus.cjs')(page,process.env.BUI_MENU_AUDIT);
  await page.screenshot({path:path.join(out,'rust-runtime.png')});
  const report={profile,executable,testPort,processId:child.pid,testedAt:new Date().toISOString(),executableSha256:crypto.createHash('sha256').update(fs.readFileSync(executable)).digest('hex'),readyMs,watchRegistration:watches,labelLayout,info,fontInfo,calls,failures,requests};fs.writeFileSync(path.join(out,'rust-ui-result.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({readyMs,calls,failures,requests}));
  assert.equal(failures.length,0);assert.equal(requests.filter(r=>!r.url.startsWith('http://ipc.localhost')).length,0);
  await browser.close();
 }catch(e){if(page){await page.screenshot({path:path.join(out,'rust-ui-failure.png')}).catch(()=>{});fs.writeFileSync(path.join(out,'rust-ui-failure.json'),JSON.stringify({error:e.message,failures,requests,body:await page.locator('body').innerText(),api:await page.evaluate(()=>Object.keys(window.studio||{}))},null,2));}throw e;}finally{cp.spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true});}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
