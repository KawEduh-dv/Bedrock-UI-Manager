import {setPreviewSize,setPreviewOption} from './ui-commands.js';
import {testResults,requireVanillaBase} from './environment.js';
import {_electron} from 'playwright';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
await requireVanillaBase();
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'bui-close-test-'));
// Defaults loads the available official library read-only. Do not duplicate the
// entire managed texture store just to validate a close control.
const env={...process.env,STUDIO_TEST:'1'};delete env.ELECTRON_RUN_AS_NODE;const executablePath=process.env.STUDIO_EXECUTABLE;const app=await _electron.launch({executablePath,args:[...(executablePath?[]:['.']),'--user-data-dir='+temp],cwd:process.cwd(),env,timeout:120000});
try{const p=await app.firstWindow();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});
 await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.show();});
 const offline=await p.evaluate(async()=>{const status=await window.studio.vanillaLibrary({action:'status'});return{phase:status.phase,files:window.studioTest.assets.files.length};});assert.equal(offline.phase,'idle');assert(offline.files>8000);
 await p.evaluate(async()=>{const t=window.studioTest,f=t.assets.files.find(f=>f.relative==='ui/anvil_screen.json');await t.prepareOpen(async()=>t.addDocument(await window.studio.read(f.path)));});
 const results=[];
 for(const [w,h]of [[480,270],[960,540],[320,180]]){
  await setPreviewSize(p,w,h);await p.locator('#fit').click();
  const result=await p.evaluate(()=>{const t=window.studioTest,scene=t.getScene(),close=scene.items.find(n=>n.runtimeName==='close'&&!n.hidden),frame=scene.items.find(n=>n.runtimeName==='bg_image'&&n.value.texture?.includes('dialog_background')),image=scene.items.find(n=>n.runtimeName==='close_button_image'&&!n.hidden),rect=n=>({x:n.x,y:n.y,w:n.w,h:n.h});if(!close||!frame||!image)throw Error('Close ou fundo não encontrado.');const hit=t.interactions.hit(scene.items,{x:close.x+close.w/2,y:close.y+close.h/2});const c=t.getPreview().canvas.getBoundingClientRect(),s=t.getPreview().options;return{frame:rect(frame),close:rect(close),image:rect(image),hit:hit?.key,closeKey:close.key,client:{x:c.left+(close.x+close.w/2)*c.width/s.width,y:c.top+(close.y+close.h/2)*c.height/s.height},w:s.width,h:s.height};});
  assert(result.close.x>=result.frame.x);assert(result.close.y>=result.frame.y);assert(result.close.x+result.close.w<=result.frame.x+result.frame.w+.01);assert(result.close.y+result.close.h<=result.frame.y+result.frame.h+.01);assert(result.image.x>=result.close.x);assert(result.image.x+result.image.w<=result.close.x+result.close.w+.01);assert.equal(result.hit,result.closeKey);results.push(result);
 }
 await setPreviewSize(p,480,270);
 const closeBeforeAdd=await p.evaluate(()=>{const n=window.studioTest.getScene().items.find(n=>n.runtimeName==='close'&&!n.hidden);return{x:n.x,y:n.y,w:n.w,h:n.h};});
 await p.evaluate(()=>{const t=window.studioTest,d=t.getDocument(),entry=Object.entries(d.data).find(([name,value])=>name.startsWith('anvil_screen')&&value&&typeof value==='object'),root=t.getScene().items.find(n=>n.path.length===1&&n.path[0]===entry?.[0]);if(!entry||!root||!Array.isArray(root.value.controls))throw Error('Root vanilla/herdado da bigorna indisponível.');const controls=structuredClone(Array.isArray(entry[1].controls)?entry[1].controls:root.value.controls);controls.push({studio_regression_overlay:{type:'panel',size:[8,8],anchor_from:'top_left',anchor_to:'top_left',offset:[4,4],layer:999}});d.edit([entry[0],'controls'],controls);t.render();});
 const closeAfterAdd=await p.evaluate(()=>{const n=window.studioTest.getScene().items.find(n=>n.runtimeName==='close'&&!n.hidden);return{x:n.x,y:n.y,w:n.w,h:n.h};});assert.deepEqual(closeAfterAdd,closeBeforeAdd,'adding an independent sibling must not move the vanilla close control');
 const exportedSource=await p.evaluate(()=>window.studioTest.getDocument().text);assert(!exportedSource.includes('"modifications"'),'new inherited sibling must be represented without internal modifications');
 await setPreviewOption(p,'#zoom','2');await setPreviewOption(p,'#interact',true);
 const point=await p.evaluate(()=>{const t=window.studioTest,n=t.getScene().items.find(n=>n.runtimeName==='close'&&!n.hidden),r=t.getPreview().canvas.getBoundingClientRect(),s=t.getPreview().options;return{x:r.left+(n.x+n.w/2)*r.width/s.width,y:r.top+(n.y+n.h/2)*r.height/s.height};});await p.mouse.move(point.x,point.y);await p.mouse.click(point.x,point.y);await p.waitForFunction(()=>document.getElementById('status').textContent.includes('button.menu_exit'));
 await p.screenshot({path:testResults+'anvil-close-native.png'});assert.deepEqual(errors,[]);await fs.writeFile(testResults+'anvil-close-result.txt',JSON.stringify({executablePath,offline,results},null,2));console.log('PASS NATIVE ANVIL: real official resources, close/button visual within panel at 480x270, 960x540, 320x180, hit-test identity, real click emits button.menu_exit, official source loaded without initiating a download');
}finally{await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy()));await app.close();}
