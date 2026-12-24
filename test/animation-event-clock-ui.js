import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-event-clocks-'));
const app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const before=await p.evaluate(async()=>{
  const t=window.studioTest;t.settings.set('preload',false);
  t.addDocument({name:'event-clocks.json',text:JSON.stringify({namespace:'events',move:{anim_type:'offset',from:[0,0],to:[100,0],duration:1,play_event:'button.move'},fade:{anim_type:'alpha',from:1,to:0,duration:1,play_event:'button.fade'},main:{type:'panel',size:[320,180],controls:[{move_button:{type:'button',size:[60,24],offset:[-90,-60],button_mappings:[{from_button_id:'button.menu_select',to_button_id:'button.move',mapping_type:'pressed'}]}},{fade_button:{type:'button',size:[60,24],offset:[-10,-60],button_mappings:[{from_button_id:'button.menu_select',to_button_id:'button.fade',mapping_type:'pressed'}]}},{card:{type:'image',texture:'textures/ui/white',size:[40,40],offset:'@events.move',alpha:'@events.fade'}}]}})});
  await t.setInGame(true);t.playback.running=false;t.playback.time=0;t.draw();return t.getDocument().text;
 });
 const result=await p.evaluate(()=>{
  const t=window.studioTest,node=name=>t.getScene().items.find(n=>n.runtimeName===name);
  t.activateControl(node('move_button'));t.playback.running=false;t.playback.time=.4;t.draw();
  const first=node('card').value.offset;
  t.activateControl(node('fade_button'));t.playback.running=false;t.playback.time=.6;t.draw();
  const concurrent={offset:node('card').value.offset,alpha:node('card').alpha};
  t.activateControl(node('move_button'));t.playback.running=false;t.draw();
  return {first,concurrent,replay:{offset:node('card').value.offset,alpha:node('card').alpha},time:t.playback.time,text:t.getDocument().text};
 });
 assert.deepEqual(result.first,[40,0]);assert(Math.abs(result.concurrent.offset[0]-60)<1e-8);assert(Math.abs(result.concurrent.alpha-.8)<1e-8);
 assert.deepEqual(result.replay.offset,[0,0]);assert(Math.abs(result.replay.alpha-.8)<1e-8,JSON.stringify(result));assert.equal(result.time,.6);assert.equal(result.text,before);
 await p.screenshot({path:'artifacts/v08-r67-independent-events.png'});
 await p.evaluate(async()=>{const t=window.studioTest;await t.setInGame(false);assertNoClock();await t.setInGame(true);t.playback.running=false;function assertNoClock(){if(t.playback.eventClocks)throw Error('session leaked to authoring');}});
 assert.deepEqual(await p.evaluate(()=>Object.keys(window.studioTest.playback.eventClocks.events)),['screen.enter']);
 assert.deepEqual(await p.evaluate(()=>{const n=window.studioTest.getScene().items.find(n=>n.runtimeName==='card');return {offset:n.value.offset,alpha:n.alpha};}),{offset:[0,0],alpha:1});
 await p.evaluate(()=>{const t=window.studioTest;t.addDocument({name:'other.json',text:JSON.stringify({namespace:'other',main:{type:'panel'}})});});
 assert.deepEqual(await p.evaluate(()=>Object.keys(window.studioTest.playback.eventClocks.events)),['screen.enter']);
 console.log('PASS In Game: concurrent offset/alpha keep separate event clocks, replay restarts one channel, JSON unchanged, exit/reenter clears runtime events.');
}finally{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
