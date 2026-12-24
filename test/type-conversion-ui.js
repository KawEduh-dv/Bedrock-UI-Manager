import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-conversion-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});
 await p.evaluate(()=>{const t=window.studioTest;const binding={binding_type:'view',source_property_name:"(0 + (#hud_title_text_string - 'amount:'))",target_property_name:'#amount'};t.addDocument({name:'conversion.json',text:JSON.stringify({namespace:'conversion_ui',main:{type:'panel',size:[240,120],controls:[{caption:{type:'label',size:[180,20],text:'#text',offset:[0,-20],bindings:[{binding_type:'global',binding_name:'#hud_title_text_string'},binding,{binding_type:'view',source_property_name:"('Amount: ' + #amount)",target_property_name:'#text'}]}},{bar:{type:'image',texture:'textures/ui/white',color:[.2,.8,.3],size:[180,20],offset:[0,20],bindings:[{binding_type:'global',binding_name:'#hud_title_text_string'},binding,{binding_type:'view',source_property_name:'(#amount / 100)',target_property_name:'#clip_ratio'}]}}]}})});});
 const original=await p.evaluate(()=>window.studioTest.getDocument().text);
 for(const value of [75,25,100]){
  const state=await p.evaluate(value=>{const t=window.studioTest;t.simulator.applyValues({'#hud_title_text_string':'amount:'+value});t.draw();return{caption:t.getScene().items.find(n=>n.runtimeName==='caption').value.text,progress:t.getScene().items.find(n=>n.runtimeName==='bar').value.clip_ratio,text:t.getDocument().text};},value);
  assert.equal(state.caption,'Amount: '+value);assert.equal(state.progress,value/100);assert.equal(state.text,original);
 }
 await p.screenshot({path:'artifacts/v08-type-conversion-ui.png'});
 const file=path.join(temp,'conversion_saved.json');await app.app.evaluate(({dialog},file)=>dialog.showSaveDialog=async()=>({canceled:false,filePath:file}),file);const saving=p.evaluate(()=>window.studioTest.save(true));await p.getByRole('dialog',{name:'Compatibilidade da exportação',exact:true}).getByRole('button',{name:'Continuar exportação',exact:true}).click();await saving;
 assert.equal(await fs.readFile(file,'utf8'),original);await p.evaluate(async file=>window.studioTest.addDocument(await window.studio.read(file)),file);
 assert.equal(await p.evaluate(()=>window.studioTest.getDocument().data.main.controls[0].caption.bindings[1].source_property_name),"(0 + (#hud_title_text_string - 'amount:'))");
 console.log('PASS simulated message → prefix removal → numeric conversion → label and progress, three values, source unchanged, actual export/save/reopen');
}catch(error){const p=await app.firstWindow();await p.screenshot({path:'artifacts/v08-type-conversion-failure.png'});throw error;}finally{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
