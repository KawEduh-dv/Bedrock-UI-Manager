import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-42: o botão global de animações da prévia segue a reprodução. Quando outro caminho para a
// reprodução (agulha ou Parar do editor de animações), ele volta a Reproduzir, sem esperar um clique.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-preview-toggle-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const doc={namespace:'m',fade:{anim_type:'alpha',from:0,to:1,duration:20},main:{type:'panel',size:[300,180],controls:[{b:{type:'image',texture:'textures/ui/white',size:[30,30],alpha:'@m.fade'}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'m.json',text:JSON.stringify(doc)});const b=t.getScene().items.find(n=>n.runtimeName==='b');t.selectItem(b);t.animationTools.open(b);},doc);
 await p.locator('#animation-list .animation-list-entry',{hasText:/^\s*fade\s*$/}).first().click();
 const state=()=>p.evaluate(()=>{const b=document.querySelector('#preview-animation-toggle');return {running:!!window.studioTest.playback.running,pressed:b.getAttribute('aria-pressed'),label:(b.getAttribute('aria-label')||'')+' '+b.title+' '+b.textContent};});
 const press=()=>p.evaluate(()=>document.querySelector('#preview-animation-toggle').click());
 // 1. Agulha do editor de animações para a reprodução iniciada pelo botão global.
 await press();
 let s=await state();
 assert.equal(s.running,true);assert.equal(s.pressed,'true');assert.match(s.label,/Pausar/);
 await p.evaluate(()=>window.studioTest.animationTools.scrub(0.1));
 await p.waitForTimeout(200);
 s=await state();
 assert.equal(s.running,false);
 assert.equal(s.pressed,'false','a agulha parou a reprodução, mas o botão continua pressionado');
 assert.doesNotMatch(s.label,/Pausar/,'a agulha parou a reprodução, mas o botão continua Pausar');
 // 2. Reproduzir e Parar do editor de animações.
 await press();
 assert.equal((await state()).pressed,'true');
 await p.locator('#animation-workspace').getByRole('button',{name:'■ Parar'}).click();
 await p.waitForTimeout(200);
 s=await state();
 assert.equal(s.running,false);
 assert.equal(s.pressed,'false','Parar do editor deixou o botão global pressionado');
 assert.doesNotMatch(s.label,/Pausar/);
 // 3. Reproduzir pelo editor liga o botão global, e o clique seguinte pausa.
 await p.locator('#animation-play').click();
 await p.waitForTimeout(200);
 s=await state();
 assert.equal(s.running,true);
 assert.equal(s.pressed,'true','Reproduzir do editor deixou o botão global como Reproduzir');
 await press();
 assert.equal((await state()).running,false);
 assert.equal((await state()).pressed,'false');
 assert.deepEqual(errors,[]);
 console.log('PASS o botão global de animações segue a reprodução da prévia.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
