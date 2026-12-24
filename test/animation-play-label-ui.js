import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-21: o botão de reprodução volta a "Reproduzir" quando a animação termina, ao parar e ao arrastar a agulha.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-anim-label-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const doc={namespace:'m',fade:{anim_type:'alpha',from:0,to:1,duration:0.3},main:{type:'panel',size:[300,180],controls:[{b:{type:'image',texture:'textures/ui/white',size:[30,30],alpha:'@m.fade'}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'m.json',text:JSON.stringify(doc)});const b=t.getScene().items.find(n=>n.runtimeName==='b');t.selectItem(b);t.animationTools.open(b);},doc);
 await p.locator('#animation-list .animation-list-entry',{hasText:/^\s*fade\s*$/}).first().click();
 const play=p.locator('#animation-play');
 // 1. Fim natural da animação.
 await play.click();
 assert.equal(await play.getAttribute('title'),'Ⅱ Pausar');
 await p.waitForFunction(()=>!window.studioTest.animationTools.host.playback.running,null,{timeout:10000});
 await p.waitForTimeout(150);
 assert.equal(await play.getAttribute('title'),'▶ Reproduzir','depois do fim o botão continua Pausar');
 // 2. Parar no meio.
 await p.evaluate(()=>{const a=window.studioTest.animationTools;a.host.playback.speed=0.05;});
 await play.click();
 assert.equal(await play.getAttribute('title'),'Ⅱ Pausar');
 await p.locator('#animation-workspace').getByRole('button',{name:'■ Parar'}).click();
 assert.equal(await play.getAttribute('title'),'▶ Reproduzir','Parar deixou o botão como Pausar');
 // 3. Arrastar a agulha com a reprodução em curso.
 await play.click();
 assert.equal(await play.getAttribute('title'),'Ⅱ Pausar');
 await p.evaluate(()=>window.studioTest.animationTools.scrub(0.1));
 assert.equal(await play.getAttribute('title'),'▶ Reproduzir','scrub deixou o botão como Pausar');
 await p.evaluate(()=>{window.studioTest.animationTools.host.playback.speed=1;});
 assert.deepEqual(errors,[]);
 console.log('PASS botão volta a Reproduzir no fim, ao parar e ao arrastar a agulha.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
