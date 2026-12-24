import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-animation-ownership-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});
 const data=await p.evaluate(()=>{
  const t=window.studioTest;t.addDocument({name:'property_ownership.json',text:JSON.stringify({namespace:'ownership',base:{type:'image',texture:'textures/ui/white',size:[40,30],offset:[10,20],alpha:.8,color:[.2,.3,.4],uv:[0,0],clip_ratio:.2},main:{type:'panel',size:[300,200],controls:[{'a@ownership.base':{}},{'b@ownership.base':{offset:[80,0]}}]}})});
  t.selectItem(t.getScene().items.find(n=>n.runtimeName==='a'));t.animationTools.open();
  for(const type of ['offset','size','alpha','color','uv','clip']){const a=t.animationTools,n=t.getScene().items.find(n=>n.runtimeName==='a');t.selectItem(n);const track=a.newAnimation(type);track.name='animate_'+type;a.commit(true);}
  return t.getDocument().data;
 });
 assert.deepEqual(data.main.controls[0]['a@ownership.base'],{anims:['offset','size','alpha','color','clip'].map(type=>'@ownership.animate_'+type),uv:'@ownership.animate_uv'});
 assert.deepEqual(data.base.offset,[10,20]);assert.deepEqual(data.base.size,[40,30]);assert.equal(data.base.alpha,.8);assert.deepEqual(data.main.controls[1]['b@ownership.base'],{offset:[80,0]});
 await p.evaluate(()=>{const t=window.studioTest;t.animationTools.close();t.addDocument({name:'clear_events.json',text:JSON.stringify({namespace:'clear_events',move:{anim_type:'offset',from:[0,0],to:[20,0],duration:1,play_event:'screen.enter',reset_event:'reset',end_event:'done'},main:{type:'image',texture:'textures/ui/white',size:[40,30],offset:[10,20],anims:['@clear_events.move']}})});t.selectItem(t.getScene().items[0]);t.animationTools.open();});
 const inspector=p.locator('#animation-keyframe-inspector');
 for(const label of ['Evento de início','Evento de reset','Evento final']){await inspector.getByLabel(label,{exact:true}).fill('');await inspector.getByLabel(label,{exact:true}).press('Tab');}
 const text=await p.evaluate(()=>window.studioTest.getDocument().text),edited=JSON.parse(text);
 for(const key of ['play_event','reset_event','end_event'])assert(!Object.hasOwn(edited.move,key));assert.deepEqual(edited.main.offset,[10,20]);assert.deepEqual(edited.main.anims,['@clear_events.move']);
 const file=path.join(temp,'saved_events.json');await p.evaluate(()=>window.studioTest.animationTools.close());await app.app.evaluate(({dialog},file)=>dialog.showSaveDialog=async()=>({canceled:false,filePath:file}),file);const saving=p.evaluate(()=>window.studioTest.save(true));await p.getByRole('dialog',{name:'Compatibilidade da exportação',exact:true}).getByRole('button',{name:'Continuar exportação',exact:true}).click();await saving;assert.equal(await fs.readFile(file,'utf8'),text);
 await p.evaluate(async file=>window.studioTest.addDocument(await window.studio.read(file)),file);assert.equal(await p.evaluate(()=>window.studioTest.getDocument().data.move.play_event),undefined);assert.deepEqual(await p.evaluate(()=>window.studioTest.getDocument().data.main.offset),[10,20]);
 console.log('PASS all six animated channels link without touching static values, shared template/sibling preserved, explicit event clearing persists and leaves the control alone, save/reopen');
}finally{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
