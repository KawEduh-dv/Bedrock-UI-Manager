// Usa a base vanilla (exemplo completo do bem_vindo.json ou common_buttons): sem ela, bloqueia (BLD-27, D29).
import {requireVanillaBase} from './environment.js';await requireVanillaBase();
import {testResults} from './environment.js';
import {openQuickInsert,setPreviewOption} from './ui-commands.js';
import {_electron} from 'playwright';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'bui-create-drag-')),env={...process.env,STUDIO_TEST:'1'};delete env.ELECTRON_RUN_AS_NODE;
const app=await _electron.launch({args:['.','--user-data-dir='+path.join(temp,'profile')],env});
try{const p=await app.firstWindow(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
await p.locator('#new').click();
await openQuickInsert(p);await p.getByRole('button',{name:'Botão',exact:true}).click();await p.keyboard.press('Escape');
const created=await p.evaluate(()=>window.studioTest.getDocument().text);assert.match(created,/button/);
await p.evaluate(()=>{window.studioTest.addDocument({name:'teste_arraste.json',text:JSON.stringify({namespace:'teste_arraste',main:{type:'panel',size:[480,270],controls:[{action:{type:'button',size:[149,28],offset:[0,0],controls:[{visual:{type:'image',texture:'textures/ui/button_borderless_light',size:['100%','100%']}},{caption:{type:'label',text:'Meu botão',size:['100%','100%']}}]}}]}})});const z=document.querySelector('#zoom');z.value='1';z.dispatchEvent(new Event('change',{bubbles:true}));window.studioTest.settings.set('guides',false);window.studioTest.render();});
const before=await p.evaluate(()=>window.studioTest.getDocument().text);
const pos=await p.evaluate(()=>{const t=window.studioTest,n=t.getScene().items.find(n=>n.runtimeName==='action');return t.getPreview().coordinates().toClient({x:n.x+12,y:n.y+12});});
await p.mouse.move(pos.x,pos.y);await p.mouse.down();await p.mouse.move(pos.x+25,pos.y+17,{steps:6});await p.mouse.up();
const result=await p.evaluate(()=>{const t=window.studioTest,d=t.getDocument().data;return{button:d.main.controls[0].action,scene:t.getScene().items.filter(n=>['action','visual','caption'].includes(n.runtimeName)).map(n=>({name:n.runtimeName,x:n.x,y:n.y})),text:t.getDocument().text};});
assert.deepEqual(result.button.offset,[25,17]);assert.equal(result.button.controls[0].visual.offset,undefined);assert.equal(result.button.controls[1].caption.offset,undefined);
assert.equal(result.scene[0].x,result.scene[1].x);assert.equal(result.scene[0].y,result.scene[2].y);
await p.locator('#undo').click();assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text),before);await p.locator('#redo').click();assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text),result.text);
await p.locator('#canvas').screenshot({path:testResults+'create-drag-ui.png'});await p.evaluate(()=>window.studioTest.addDocument({name:'motor.json',text:JSON.stringify({namespace:'motor',main:{type:'custom',renderer:'debug_screen_renderer',size:['100%','100%']}})}));const raw=await p.evaluate(()=>window.studioTest.getDocument().text);await setPreviewOption(p,'#native-placeholders',true);assert(await p.evaluate(()=>window.studioTest.getScene().items[0].vars['#preview_native_placeholders']));assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text),raw);assert.deepEqual(errors,[]);console.log('PASS created UI through New + button; dragged whole compound button 25×17; descendants stayed aligned; single undo/redo');
}finally{await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy())).catch(()=>{});await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5,retryDelay:500});}

