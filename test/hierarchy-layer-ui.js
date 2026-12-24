import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-layer-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].show());
await p.evaluate(()=>{const t=window.studioTest;t.addDocument({name:'layers.json',text:JSON.stringify({namespace:'layers',base:{type:'panel',layer:4},main:{type:'panel',size:[320,180],controls:[{'a@layers.base':{size:[40,40]}},{b:{type:'panel',size:[40,40],layer:4}}]}})});t.selectItem(t.getScene().items.find(n=>n.runtimeName==='a'));});
await p.locator('#up').click();assert.equal(await p.evaluate(()=>window.studioTest.getDocument().data.main.controls[0]['a@layers.base'].layer),5);assert.equal(await p.evaluate(()=>window.studioTest.getDocument().data.base.layer),4);
assert.deepEqual(await p.evaluate(()=>window.studioTest.getScene().items.filter(n=>['a','b'].includes(n.runtimeName)).map(n=>n.runtimeName)),['b','a']);
await p.locator('#down').click();assert.equal(await p.evaluate(()=>window.studioTest.getDocument().data.main.controls[0]['a@layers.base'].layer),4);
await p.evaluate(()=>document.getElementById('undo').click());assert.equal(await p.evaluate(()=>window.studioTest.getDocument().data.main.controls[0]['a@layers.base'].layer),5);
await p.evaluate(()=>document.getElementById('redo').click());assert.equal(await p.evaluate(()=>window.studioTest.getDocument().data.main.controls[0]['a@layers.base'].layer),4);
await p.evaluate(()=>{const t=window.studioTest;t.selectItem(t.getScene().items.find(n=>n.depth===0));});await p.locator('#down').click();assert.equal(await p.evaluate(()=>window.studioTest.getDocument().data.main.layer),-1);
await p.screenshot({path:'artifacts/v08-hierarchy-layer-ui.png'});console.log('PASS hierarchy arrows change local/inherited layer, preserve base and controls order, sort preview, support root/negative layer and Undo/Redo.');
}finally{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
