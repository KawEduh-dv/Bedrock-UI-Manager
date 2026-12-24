import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-alpha-r66-'));
const app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});
 const before=await p.evaluate(()=>{
  const t=window.studioTest;t.settings.set('preload',false);
  t.addDocument({name:'alpha-keyframes.json',text:JSON.stringify({namespace:'alpha_demo',fade:{anim_type:'alpha',from:1,to:0,duration:1,easing:'linear',play_event:'button.fade',reset_event:'button.reset'},main:{type:'panel',size:[320,180],controls:[{card:{type:'image',texture:'textures/ui/white',size:[160,80],color:[.3,.7,.15],alpha:'@alpha_demo.fade'}}]}})});
  t.selectItem(t.getScene().items.find(n=>n.runtimeName==='card'));
  t.animationTools.open();return t.getDocument().text;
 });
 for(const time of [0,.25,.5,.75,1,.5,0]){
  const value=await p.evaluate(time=>{const t=window.studioTest;t.animationTools.scrub(time);return t.getScene().items.find(n=>n.runtimeName==='card').alpha;},time);
  assert(Math.abs(value-(1-time))<.000001,String(time)+':'+value);
 }
 assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text),before);
 await p.evaluate(()=>{
  const a=window.studioTest.animationTools;
  a.focusedPoint=a.track.model.points.at(-1);a.selected=new Set([a.focusedPoint.id]);
  a.renderInspector();a.scrub(.5,{keepSelection:true});
 });
 await p.screenshot({path:'artifacts/v08-r66-alpha-keyframes.png'});
 const file=path.join(temp,'alpha.json');
 await app.app.evaluate(({dialog},file)=>dialog.showSaveDialog=async()=>({canceled:false,filePath:file}),file);
 await p.evaluate(()=>window.studioTest.save());
 assert.deepEqual(JSON.parse(await fs.readFile(file,'utf8')),JSON.parse(before));
 await p.evaluate(()=>{const t=window.studioTest;t.animationTools.close();t.playback.enabled=true;t.playback.running=false;t.playback.event='button.fade';t.playback.time=.5;t.draw();});
 assert.equal(await p.evaluate(()=>window.studioTest.getScene().items.find(n=>n.runtimeName==='card').alpha),.5);
 console.log('PASS alpha native import → keyframes → scrubbing forward/back → descending curve → save → Design runtime at 0.5; source/event bindings preserved.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
