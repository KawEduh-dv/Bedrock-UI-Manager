import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-47: no editor de animações, Ctrl+Shift+Z refaz (D114), em vez de desfazer de novo.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-anim-redo-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const doc={namespace:'m',fade:{anim_type:'alpha',from:0,to:1,duration:0.3},main:{type:'panel',size:[300,180],controls:[{b:{type:'image',texture:'textures/ui/white',size:[30,30],alpha:'@m.fade'}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'m.json',text:JSON.stringify(doc)});const b=t.getScene().items.find(n=>n.runtimeName==='b');t.selectItem(b);t.animationTools.open(b);},doc);
 await p.locator('#animation-list .animation-list-entry',{hasText:/^\s*fade\s*$/}).first().click();
 const count=()=>p.evaluate(()=>window.studioTest.animationTools.track.model.points.length);
 await p.evaluate(()=>window.studioTest.animationTools.scrub(0.15));
 await p.locator('#animation-workspace').focus();
 await p.keyboard.press('k');
 await p.waitForFunction(()=>window.studioTest.animationTools.track.model.points.length===3);
 const edited=await p.evaluate(()=>window.studioTest.getDocument().text);
 await p.keyboard.press('Control+z');
 await p.waitForFunction(()=>window.studioTest.animationTools.track.model.points.length===2);
 await p.locator('#animation-workspace').focus();
 await p.keyboard.press('Control+Shift+Z');
 await p.waitForTimeout(300);
 assert.equal(await count(),3,'Ctrl+Shift+Z não refez o keyframe');
 assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text),edited);
 // Ctrl+Y continua refazendo.
 await p.keyboard.press('Control+z');
 await p.waitForFunction(()=>window.studioTest.animationTools.track.model.points.length===2);
 await p.locator('#animation-workspace').focus();
 await p.keyboard.press('Control+y');
 await p.waitForTimeout(300);
 assert.equal(await count(),3,'Ctrl+Y não refez o keyframe');
 assert.deepEqual(errors,[]);
 console.log('PASS Ctrl+Shift+Z e Ctrl+Y refazem no editor de animações.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
