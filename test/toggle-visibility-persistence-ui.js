import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-toggle-persistence-'));
const app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const page=await app.firstWindow(),errors=[];page.on('pageerror',error=>errors.push(error.message));await page.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});
 await page.evaluate(()=>{const t=window.studioTest;t.addDocument({name:'toggle-persistence.json',text:JSON.stringify({namespace:'toggle_persist',main:{type:'panel',size:[320,180],controls:[{toggle_menu:{type:'toggle',size:[90,28],toggle_name:'toggle_menu'}},{painel_menu:{type:'panel',size:[120,70],offset:[40,0]}}]}})});t.selectItem(t.getScene().items.find(n=>n.runtimeName==='toggle_menu'));});
 const inspector=page.locator('.live-actions-inspector');if(!await inspector.evaluate(node=>node.open))await inspector.locator(':scope > summary').click();await inspector.getByRole('button',{name:'Adicionar ação',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Adicionar ação',exact:true});await dialog.getByRole('combobox',{name:'O que este controle deve fazer?',exact:true}).selectOption('toggle_visible');const target=await page.evaluate(()=>window.studioTest.getScene().items.find(n=>n.runtimeName==='painel_menu').key);await dialog.getByRole('combobox',{name:'Elemento que será afetado',exact:true}).selectOption(target);await dialog.getByRole('button',{name:'Aplicar ação',exact:true}).click();
 const before=await page.evaluate(()=>{const d=window.studioTest.getDocument();return{text:d.text,data:structuredClone(d.data)};});const panelBinding=before.data.main.controls[1].painel_menu.bindings?.find(binding=>binding.binding_type==='view'&&binding.source_control_name==='toggle_menu'&&binding.source_property_name==='#toggle_state'&&binding.target_property_name==='#visible');assert(panelBinding,JSON.stringify(before.data));
 await page.locator('#undo').click();assert.equal(await page.evaluate(()=>window.studioTest.getDocument().data.main.controls[1].painel_menu.bindings),undefined);await page.locator('#redo').click();assert.equal(await page.evaluate(()=>window.studioTest.getDocument().text),before.text);
 const output=path.join(temp,'toggle-persistence.json');await app.app.evaluate(({dialog},file)=>dialog.showSaveDialog=async()=>({canceled:false,filePath:file}),output);await page.evaluate(()=>window.studioTest.save());assert.deepEqual(JSON.parse(await fs.readFile(output,'utf8')),before.data);
 await page.evaluate(async file=>{const t=window.studioTest;await t.prepareOpen(async()=>t.addDocument(await window.studio.read(file)));},output);const reopened=await page.evaluate(()=>window.studioTest.getDocument().data);assert.deepEqual(reopened,before.data);const reopenedBinding=reopened.main.controls[1].painel_menu.bindings?.find(binding=>binding.binding_type==='view'&&binding.source_control_name==='toggle_menu'&&binding.source_property_name==='#toggle_state'&&binding.target_property_name==='#visible');assert(reopenedBinding);assert.deepEqual(errors,[]);
 console.log('PASS toggle visibility binding survives JSON save/reopen byte-equivalent; Undo/Redo pass. On/off preview is covered by action-tutorial-ui.js; export package and Minecraft runtime are not claimed.');
}finally{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
