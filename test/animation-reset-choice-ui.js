import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';

const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-reset-choice-'));
const app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const page=await app.firstWindow(),errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 for(const clear of [false,true]){
  await page.evaluate(()=>{
   const t=window.studioTest;t.animationTools.close();t.addDocument({name:'reset_choice.json',text:JSON.stringify({namespace:'reset_choice',motion:{anim_type:'offset',from:[-40,0],to:[0,0],duration:.4,play_event:'button.old',reset_event:'custom.imported_reset'},main:{type:'panel',size:[320,180],animation_reset_name:'custom.composition_reset',controls:[{open:{type:'button',size:[70,24],offset:[-90,-50],button_mappings:[{from_button_id:'button.menu_select',to_button_id:'button.open',mapping_type:'pressed'}]}},{target:{type:'label',text:'Panel',size:[80,20],offset:'@reset_choice.motion'}}]}})});
   const target=t.getScene().items.find(n=>n.runtimeName==='target');t.selectItem(target);t.animationTools.open(target);
  });
  const before=await page.evaluate(()=>window.studioTest.getDocument().text);
  await page.getByRole('button',{name:'Reproduzir por evento',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Reproduzir por evento',exact:true}),reset=dialog.getByRole('combobox',{name:'Evento de fechamento ou reset',exact:true});
  assert.equal(await reset.inputValue(),'custom.imported_reset');
  if(clear){await reset.selectOption('');assert.equal(await reset.inputValue(),'');await page.screenshot({path:'artifacts/v08-r60-reset-choice.png',animations:'disabled'});}
  await dialog.getByRole('button',{name:'Conectar botão à animação',exact:true}).click();await dialog.waitFor({state:'detached'});
  const result=await page.evaluate(()=>{const t=window.studioTest;return{text:t.getDocument().text,data:t.getDocument().data,reference:t.animationTools.track.reference};});
  const definition=result.data[result.reference.split('.').at(-1)];assert.equal(definition.play_event,'button.open');assert.equal(result.data.motion.reset_event,'custom.imported_reset');
  if(clear)assert.equal(Object.hasOwn(definition,'reset_event'),false);else assert.equal(definition.reset_event,'custom.imported_reset');
  await page.locator('#undo').click();assert.equal(await page.evaluate(()=>window.studioTest.getDocument().text),before);
  await page.locator('#redo').click();assert.equal(await page.evaluate(()=>window.studioTest.getDocument().text),result.text);
  await page.evaluate(()=>window.studioTest.animationTools.close());
  const saved=path.join(temp,clear?'without-reset.json':'preserved-reset.json');
  await app.app.evaluate(({dialog},file)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:file});},saved);
  const saving=page.evaluate(()=>window.studioTest.save(true));
  const review=page.getByRole('dialog',{name:'Compatibilidade da exportação',exact:true});
  await Promise.race([saving,page.waitForFunction(()=>[...document.querySelectorAll('dialog[open]')].some(d=>d.getAttribute('aria-label')==='Compatibilidade da exportação'))]);
  if(await review.isVisible())await review.getByRole('button',{name:'Continuar exportação',exact:true}).click();await saving;
  assert.deepEqual(JSON.parse(await fs.readFile(saved,'utf8')),result.data);
  await page.evaluate(async file=>{const t=window.studioTest;await t.prepareOpen(async()=>t.addDocument(await window.studio.read(file)));},saved);
  assert.deepEqual(await page.evaluate(()=>window.studioTest.getDocument().data),result.data);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS imported reset preserved by default; explicit no-reset choice removes only the cloned entry event without ancestor fallback; source definition intact, exact Undo/Redo and save/reopen. Minecraft lifecycle remains unverified.');
}finally{
 await app.close();if(path.dirname(path.resolve(temp))!==path.resolve(os.tmpdir())||!path.basename(temp).startsWith('studio-reset-choice-'))throw Error('Invalid test profile path');
 await fs.rm(temp,{recursive:true,force:true,maxRetries:5});
}
