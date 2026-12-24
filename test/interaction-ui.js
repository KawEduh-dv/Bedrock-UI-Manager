import {setPreviewOption,waitForCodeEditor} from './ui-commands.js';
import {_electron} from 'playwright';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'bui-interact-'));
const env={...process.env,STUDIO_TEST:'1'};delete env.ELECTRON_RUN_AS_NODE;
const app=await _electron.launch({executablePath:process.env.STUDIO_EXECUTABLE,args:[...(process.env.STUDIO_EXECUTABLE?[]:['.']),'--user-data-dir='+path.join(temp,'profile')],env});
try {
 const p=await app.firstWindow();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
 await p.evaluate(()=>window.studioTest.addDocument({name:'interaction.json',text:JSON.stringify({namespace:'test',main:{type:'panel',controls:[{toggle:{type:'toggle',size:[80,30],offset:[-60,0],checked_control:'on',unchecked_control:'off',controls:[{on:{type:'label',text:'ON'}},{off:{type:'label',text:'OFF'}}]}},{button:{type:'button',size:[80,30],offset:[60,0],button_mappings:[{from_button_id:'button.menu_select',to_button_id:'button.test',mapping_type:'pressed'}]}}]}})}));
 const before=await p.evaluate(()=>window.studioTest.getDocument().text);await p.locator('#fit').click();await setPreviewOption(p,'#interact',true);
 async function clickControl(type){const b=await p.locator('#canvas').boundingBox();const point=await p.evaluate(type=>{const t=window.studioTest,n=t.getScene().items.find(n=>n.value.type===type),z=Number(document.querySelector('#zoom').value);return {x:(n.x+n.w/2)*z,y:(n.y+n.h/2)*z};},type);await p.mouse.click(b.x+point.x,b.y+point.y);}
 await clickControl('toggle');assert(await p.evaluate(()=>window.studioTest.getScene().items.some(n=>n.value.text==='ON')));
 await clickControl('button');assert(await p.evaluate(()=>window.studioTest.interactions.events.some(e=>e.event==='button.test')));
 assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text),before);
 const z=await p.locator('#zoom').inputValue();const b=await p.locator('#canvas').boundingBox();await p.mouse.move(b.x+100,b.y+100);await p.mouse.wheel(0,-100);await p.waitForFunction(z=>Number(document.getElementById('zoom').value)>Number(z),z);
 await p.locator('#code').click();await waitForCodeEditor(p);await p.evaluate(()=>{const e=window.studioTest.editor;e.dispatch({changes:{from:0,to:e.state.doc.length,insert:'{"namespace":"test","main":{"ty'}});e.dispatch({selection:{anchor:e.state.doc.length}});e.focus();});await p.keyboard.press('Control+Space');await p.locator('.suggest-widget.visible').waitFor({timeout:5000});assert(await p.locator('.suggest-widget.visible').innerText().then(t=>t.includes('type')));
 assert.deepEqual(errors,[]);console.log('PASS native pointer toggle/button, unchanged source, wheel zoom and code autocomplete');
} finally {await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy())).catch(()=>{});await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:4,retryDelay:500});}
