const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');

module.exports=async function textureDocuments(page,pack,out){
 const file=path.join(pack,'textures/ui/used.png'),sidecar=file.replace(/\.png$/,'.json'),originalMeta=fs.readFileSync(sidecar),originalFiles=fs.readdirSync(path.dirname(file));
 await page.evaluate(async()=>{const editor=window.studioTest.textureEditor;await editor.open({reference:'textures/ui/used'});});
 const editor=page.getByRole('dialog',{name:'Editor de texturas',exact:true});await editor.waitFor();
 assert.equal(await editor.getByRole('button',{name:'Salvar · Ctrl+S',exact:true}).count(),1,'new save command exists in packaged editor');
 const paint=()=>page.evaluate(()=>{const e=window.studioTest.textureEditor;e.model.begin();e.model.layer.pixels[0]=0x7fdd3311;e.model.commit();e.model.layerChange('name',e.model.layer.name+' · edição');e.refresh();});
 await paint();
 const source=await page.evaluate(()=>window.studioTest.textureEditor.entry.file);assert.equal(fs.realpathSync.native(source),fs.realpathSync.native(file));
 await editor.locator('.texture-editor-viewport').focus();await page.keyboard.press('Control+s');
 await page.waitForFunction(()=>!window.studioTest.textureEditor.saving&&!window.studioTest.textureEditor.model.dirty);
 assert.deepEqual(fs.readdirSync(path.dirname(file)),originalFiles,'Ctrl+S creates no extra image or backup');
 assert.deepEqual(fs.readFileSync(sidecar),originalMeta,'unchanged metadata retains byte formatting');
 const persisted=await page.evaluate(async()=>{
  const e=window.studioTest.textureEditor,snapshot=await window.studio.textureDocument({action:'read',file:e.entry.file}),image=new Image();image.src=snapshot.png;await image.decode();const c=document.createElement('canvas');c.width=image.width;c.height=image.height;c.getContext('2d').drawImage(image,0,0);return{pixel:[...c.getContext('2d').getImageData(0,0,1,1).data],path:e.entry.file,cachePixel:!!e.host.assets.images.get(e.entry.reference),dirty:e.model.dirty};
 });
 // Canvas alpha premultiplication may round RGB by one unit at this opacity.
 assert(Math.abs(persisted.pixel[0]-17)<=1);assert(Math.abs(persisted.pixel[1]-51)<=1);assert(Math.abs(persisted.pixel[2]-221)<=1);assert.equal(persisted.pixel[3],127);assert.equal(persisted.cachePixel,true);assert.equal(persisted.dirty,false);
 const savedBytes=fs.readFileSync(file);
 await page.screenshot({path:path.join(out,'texture-editor-direct-save.png')});
 // Save As cancellation retains the exact dirty document and its original path.
 await paint();await editor.locator('.texture-editor-viewport').focus();await page.keyboard.press('Control+Shift+s');
 const saveDialog=page.getByRole('dialog',{name:'Salvar textura no pack',exact:true});await saveDialog.waitFor();
 await saveDialog.getByRole('button',{name:'Cancelar',exact:true}).click();assert.equal(await page.evaluate(()=>window.studioTest.textureEditor.model.dirty),true);
 assert.deepEqual(fs.readFileSync(file),savedBytes);
 // A stale sidecar cannot be overwritten; edits remain recoverable in memory.
 fs.writeFileSync(sidecar,'{"external":true}');
 const conflict=await page.evaluate(async()=>{try{await window.studioTest.textureEditor.save(false);return null;}catch(e){return e.message;}});
 assert.match(conflict,/mudaram fora do editor/);assert.equal(await page.evaluate(()=>window.studioTest.textureEditor.model.dirty),true);assert.deepEqual(fs.readFileSync(file),savedBytes);
 fs.writeFileSync(sidecar,originalMeta);
 // Preserve edits made while the async write is still pending.
 const concurrent=await page.evaluate(async()=>{
  const e=window.studioTest.textureEditor,api=window.studio;let release;const gate=new Promise(r=>release=r);
  window.studio={...api,textureDocument:async request=>{if(request.action==='save')await gate;return api.textureDocument(request);}};
  try{const promise=e.save(false);e.model.layerChange('name','Alterado durante a gravação');release();await promise;return e.model.dirty;}finally{window.studio=api;}
 });assert.equal(concurrent,true);
 // A write error cannot clear the dirty state.
 const rejected=await page.evaluate(async()=>{const e=window.studioTest.textureEditor,api=window.studio;window.studio={...api,textureDocument:async()=>{throw Error('fixture: write refused');}};try{await e.save(false);return false;}catch(error){return {dirty:e.model.dirty,message:error.message};}finally{window.studio=api;}});assert.deepEqual(rejected,{dirty:true,message:'fixture: write refused'});
 await editor.locator('.texture-editor-viewport').focus();await page.keyboard.press('Control+Shift+s');await saveDialog.waitFor();
 await saveDialog.getByLabel('Caminho de destino da textura',{exact:true}).fill('textures/ui/saved_as.png');await saveDialog.getByRole('button',{name:'Confirmar caminho e salvar',exact:true}).click();
 await page.waitForFunction(()=>!window.studioTest.textureEditor.saving&&window.studioTest.textureEditor.entry.reference==='textures/ui/saved_as');
 assert(fs.existsSync(path.join(pack,'textures/ui/saved_as.png')));
 const newState=await page.evaluate(()=>({dirty:window.studioTest.textureEditor.model.dirty,path:window.studioTest.textureEditor.entry.file}));assert.equal(newState.dirty,false);assert.equal(fs.realpathSync.native(newState.path),fs.realpathSync.native(path.join(pack,'textures/ui/saved_as.png')));
 for(const [width,height] of [[1024,768],[1280,720],[1366,768],[1920,1080]]){
  await page.setViewportSize({width,height});
  const layout=await editor.evaluate(dialog=>{const d=dialog.getBoundingClientRect(),footer=dialog.querySelector(':scope>footer').getBoundingClientRect(),buttons=[...dialog.querySelector(':scope>footer').querySelectorAll('button')].map(b=>b.getBoundingClientRect());return{visible:footer.bottom<=d.bottom+1,overflow:dialog.scrollWidth>dialog.clientWidth+1,buttonsFit:buttons.every(b=>b.left>=d.left&&b.right<=d.right+1&&b.bottom<=d.bottom+1)};});
  assert(layout.visible&&layout.buttonsFit&&!layout.overflow,'texture footer fits '+width+'x'+height+': '+JSON.stringify(layout));
  if(width===1280)await page.screenshot({path:path.join(out,'texture-editor-direct-save-1280.png')});
 }
 await page.evaluate(()=>window.studioTest.textureEditor.close());
 return ['texture-save-original-png-alpha-metadata-preview','texture-save-as-shortcut-cancel-and-new-document','texture-save-external-conflict-write-error-and-concurrent-edits'];
};
