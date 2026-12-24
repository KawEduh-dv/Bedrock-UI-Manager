import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'manager-animation-curves-'));
const app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 await p.evaluate(()=>{const t=window.studioTest;t.settings.set('preload',false);t.settings.set('language','pt-BR');t.addDocument({name:'curves.json',text:JSON.stringify({namespace:'curves',main:{type:'image',texture:'textures/ui/white',size:[100,60],alpha:'@curves.fade'},fade:{anim_type:'alpha',duration:1,from:0,to:1,easing:'linear'}})});t.selectItem(t.getScene().items.find(n=>n.runtimeName==='main'));t.animationTools.open();});
 const original=await p.evaluate(()=>window.studioTest.getDocument().text);
 const marker=p.locator('.animation-property-track .animation-keyframe').first();await marker.click({button:'right'});
 await p.getByRole('menuitem',{name:'Curvas de interpolação',exact:true}).click();
 let dialog=p.getByRole('dialog',{name:'Curvas de interpolação',exact:true});await dialog.waitFor();assert.equal(await dialog.getByRole('button',{name:'Curva linear',exact:true}).getAttribute('aria-pressed'),'true');
 await p.waitForFunction(()=>getComputedStyle(document.querySelector('.animation-curve-picker')).opacity==='1');await p.screenshot({path:'artifacts/v08-animation-curves.png'});
 await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text),original);
 await marker.click({button:'right'});await p.getByRole('menuitem',{name:'Curvas de interpolação',exact:true}).click();dialog=p.getByRole('dialog',{name:'Curvas de interpolação',exact:true});await dialog.getByRole('button',{name:'Curva in_quad',exact:true}).click();
 assert.equal(await p.evaluate(()=>window.studioTest.getDocument().data.fade.easing),'in_quad');
 const sampled=await p.evaluate(()=>{const t=window.studioTest;t.animationTools.scrub(.5);return t.getScene().items.find(n=>n.runtimeName==='main').alpha;});assert.equal(sampled,.25);
 await p.locator('#undo').click();assert.equal(await p.evaluate(()=>window.studioTest.getDocument().data.fade.easing),'linear');await p.locator('#redo').click();assert.equal(await p.evaluate(()=>window.studioTest.getDocument().data.fade.easing),'in_quad');
 await p.evaluate(()=>{const a=window.studioTest.animationTools;a.inspectorTab='animation';a.scrub(0);a.renderInspector();});assert.equal(await p.getByRole('combobox',{name:'Easing',exact:true}).inputValue(),'in_quad');
 console.log('PASS visual easing picker: context menu, selected preview, cancel preserves document, first point edits real interval, native in_quad, midpoint alpha .25, Undo/Redo and Inspector agree.');
}finally{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
