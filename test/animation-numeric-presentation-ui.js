import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-numeric-presentation-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const before=await p.evaluate(()=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'numeric.json',text:JSON.stringify({namespace:'numeric',main:{type:'panel',size:[300,180],controls:[{label:{type:'label',text:'Target',size:[60,20],offset:[-70.66666666666669,18.03123456789]}}]}})});const target=t.getScene().items.find(n=>n.runtimeName==='label');t.selectItem(target);const a=t.animationTools;a.open();a.newAnimation('offset',target);a.commit(true);a.scrub(0);return{text:t.getDocument().text,undo:t.getDocument().undoStack.length};});
 const x=p.locator('#animation-keyframe-inspector').getByRole('spinbutton',{name:'X',exact:true});
 assert.equal(await x.inputValue(),'-70.666667');await x.focus();assert.equal(await x.inputValue(),'-70.66666666666669');await x.press('Tab');
 assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text),before.text);assert.equal(await p.evaluate(()=>window.studioTest.getDocument().undoStack.length),before.undo);
 await x.fill('19.123456789');await x.press('Tab');assert.equal(await p.evaluate(()=>window.studioTest.animationTools.track.model.points[0].value[0]),19.123456789);
 await p.locator('#undo').click();assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text),before.text);
 console.log('PASS compact keyframe numbers restore exact value on focus, untouched blur does not edit history/source, explicit high precision edit survives and Undo restores.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
