import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-27: cadeia wait + alpha abre como faixa de alpha com atraso; mudar o atraso grava só o wait, e
// "Esperar até este keyframe" cria uma espera no meio da faixa.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-anim-wait-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const doc={namespace:'m',atraso:{anim_type:'wait',duration:0.5,next:'@m.surge'},surge:{anim_type:'alpha',easing:'out_quad',from:0,to:1,duration:1},main:{type:'panel',size:[300,180],controls:[{b:{type:'image',texture:'textures/ui/white',size:[30,30],anims:['@m.atraso']}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'m.json',text:JSON.stringify(doc)});const b=t.getScene().items.find(n=>n.runtimeName==='b');t.selectItem(b);t.animationTools.open(b);},doc);
 await p.locator('#animation-list .animation-list-entry',{hasText:/^\s*atraso\s*$/}).first().click();
 const opened=await p.evaluate(()=>{const a=window.studioTest.animationTools;return{type:a.track?.model.type,times:a.track?.model.points?.map(q=>q.time),status:a.status?.textContent||''};});
 assert.equal(opened.type,'alpha','a cadeia não abriu como alpha: '+opened.status);
 assert.deepEqual(opened.times,[0,0.5,1.5]);
 assert.ok(await p.locator('.animation-wait-span').count()>=1,'a espera não aparece na timeline');
 // Atraso pelo Inspector.
 await p.evaluate(()=>{const a=window.studioTest.animationTools;a.inspectorTab='animation';a.renderInspector();});
 const delay=p.locator('#animation-keyframe-inspector').getByLabel('Atraso antes de começar (s)');
 assert.equal(Number(await delay.inputValue()),0.5);
 await delay.fill('1');await delay.press('Enter');await delay.blur();
 let d=await p.evaluate(()=>JSON.parse(window.studioTest.getDocument().text));
 assert.deepEqual(d.atraso,{anim_type:'wait',duration:1,next:'@m.surge'});
 assert.deepEqual(d.surge,doc.surge);
 assert.deepEqual(d.main.controls[0].b.anims,['@m.atraso']);
 // Espera no meio: novo keyframe no fim e "Esperar até este keyframe".
 await p.evaluate(()=>{const a=window.studioTest.animationTools,t=a.track;t.model.points.push({id:'fim',time:3,value:1,easing:'linear'});a.commit();a.renderTracks();});
 await p.locator('[data-frame="fim"]').first().click({button:'right'});
 await p.locator('.animation-context-menu').getByRole('menuitem',{name:'Esperar até este keyframe'}).click();
 d=await p.evaluate(()=>JSON.parse(window.studioTest.getDocument().text));
 const waits=Object.entries(d).filter(([,v])=>v?.anim_type==='wait').map(([k])=>k);
 assert.equal(waits.length,2,'esperas no arquivo: '+waits.join(', '));
 assert.equal(d.surge.next&&d[d.surge.next.split('.')[1]]?.anim_type,'wait');
 assert.deepEqual(errors,[]);
 console.log('PASS wait+alpha abre como alpha, atraso 0,5→1 grava só o wait e a espera do meio vira wait.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
