import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-38: editar na timeline uma definição herdada (fade@m.base) grava na filha só o que mudou.
// Os campos que vinham da base continuam herdados (D11).
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-anim-inherited-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const base={anim_type:'alpha',from:0,to:1,duration:1,easing:'linear'};
 const doc={namespace:'m',base,'fade@m.base':{to:0.5},main:{type:'panel',size:[300,180],controls:[{b:{type:'image',texture:'textures/ui/white',size:[30,30],alpha:'@m.fade'}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'m.json',text:JSON.stringify(doc,null,2)});const b=t.getScene().items.find(n=>n.runtimeName==='b');t.selectItem(b);t.animationTools.open(b);},doc);
 await p.locator('#animation-list .animation-list-entry',{hasText:/fade/}).first().click();
 await p.waitForFunction(()=>window.studioTest.animationTools.track?.model.points?.length===2);
 // 1. Mudar o valor final grava só to na filha.
 await p.evaluate(()=>{const a=window.studioTest.animationTools,last=a.track.model.points.at(-1);last.value=0.3;a.focusedPoint=last;a.commit();});
 let data=await p.evaluate(()=>structuredClone(window.studioTest.getDocument().data));
 assert.deepEqual(data['fade@m.base'],{to:0.3},'a filha recebeu campos da base: '+JSON.stringify(data['fade@m.base']));
 assert.deepEqual(data.base,base);
 // 2. Mudar a duração pelo Inspector acrescenta só duration.
 const duration=p.locator('#animation-keyframe-inspector').getByLabel('Duração (s)',{exact:true});
 await duration.fill('2');await duration.press('Tab');
 await p.waitForFunction(()=>window.studioTest.getDocument().data['fade@m.base'].duration===2);
 data=await p.evaluate(()=>structuredClone(window.studioTest.getDocument().data));
 assert.deepEqual(data['fade@m.base'],{to:0.3,duration:2});
 assert.deepEqual(data.base,base);
 assert.deepEqual(errors,[]);
 console.log('PASS definição herdada grava só os campos que mudaram.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
