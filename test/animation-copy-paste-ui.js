import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-17: Copiar animação de uma faixa que já tocou na prévia (com sampler) e colar em outro controle.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-anim-copy-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const doc={namespace:'cp',fade:{anim_type:'alpha',from:0,to:1,duration:1},main:{type:'panel',size:[300,180],controls:[{a:{type:'image',texture:'textures/ui/white',size:[40,40],offset:[-60,0],alpha:1,anims:['@cp.fade']}},{b:{type:'image',texture:'textures/ui/white',size:[40,40],offset:[60,0],alpha:1}}]}};
 const sampler=await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'cp.json',text:JSON.stringify(doc)});const a=t.animationTools,target=t.getScene().items.find(n=>n.runtimeName==='a');t.selectItem(target);a.open(target);const track=[...a.tracks.values()].find(x=>x.reference==='@cp.fade');a.activate(track.id);a.scrub(.5);return typeof track.sampler;},doc);
 assert.equal(sampler,'function','a faixa precisa ter passado pela prévia para reproduzir o defeito');
 await p.locator('#animation-list .animation-list-entry',{hasText:'fade'}).first().click({button:'right'});
 await p.getByRole('menuitem',{name:'Copiar animação',exact:true}).click();
 const status=await p.evaluate(()=>window.studioTest.animationTools.status?.textContent||'');
 assert.doesNotMatch(status,/structuredClone|could not be cloned/,status);
 const paste=p.locator('#animation-list').getByRole('button',{name:'Colar animação independente',exact:true});
 assert.equal(await paste.isVisible(),true,'Colar animação independente não apareceu: '+status);
 await p.evaluate(()=>{const t=window.studioTest,b=t.getScene().items.find(n=>n.runtimeName==='b');t.selectItem(b);t.animationTools.open(b);});
 await paste.click();
 const saved=JSON.parse(await p.evaluate(()=>window.studioTest.getDocument().text));
 const b=saved.main.controls[1].b;
 assert.deepEqual(saved.fade,doc.fade,'a original não muda');
 assert.ok(saved.fade_copy,'definição colada não foi gravada: '+JSON.stringify(Object.keys(saved)));
 assert.equal(saved.fade_copy.anim_type,'alpha');assert.equal(saved.fade_copy.from,0);assert.equal(saved.fade_copy.to,1);
 assert.match(JSON.stringify(b),/@cp\.fade_copy/,'o controle b não recebeu a cópia: '+JSON.stringify(b));
 assert.deepEqual(errors,[]);
 console.log('PASS copiar animação com sampler da prévia e colar em outro controle grava fade_copy ligada a b.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
