import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-invisible-selection-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const original=await p.evaluate(()=>{const t=window.studioTest;t.settings.set('preload',false);t.settings.set('structureGuides',true);t.addDocument({name:'invisible-selection.json',text:JSON.stringify({namespace:'selection',main:{type:'panel',size:[300,180],controls:[{empty_panel:{type:'panel',anchor_from:'top_left',anchor_to:'top_left',offset:[15,15],size:[90,50]}},{empty_stack:{type:'stack_panel',anchor_from:'top_left',anchor_to:'top_left',offset:[160,95],size:[100,60],controls:[]}}]}})});t.clearPreviewSelection();t.draw();return t.getDocument().text;});
 for(const name of ['empty_panel','empty_stack']){
  const point=await p.evaluate(name=>{const t=window.studioTest,n=t.getScene().items.find(n=>n.runtimeName===name),v=t.getPreview();return v.coordinates().toClient({x:n.x+n.w/2,y:n.y+n.h/2});},name);
  await p.mouse.dblclick(point.x,point.y);assert.equal(await p.evaluate(()=>window.studioTest.getSelectedControl()?.runtimeName),name);
 }
 assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text),original);
 console.log('PASS double click selects empty Panel and Stack Panel through their bounds, without changing source.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
