import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-23: escolher uma definição em "Aplicar animação existente" grava o vínculo no controle (anims, D18) sem
// regravar a definição; a definição que herda anim_type aparece na lista e no editor avançado.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-anim-existing-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const doc={namespace:'m',reuse:{anim_type:'offset',from:[0,0],to:[40,0],duration:1},'child@m.reuse':{duration:2},main:{type:'panel',size:[300,180],controls:[{h:{type:'image',texture:'textures/ui/white',size:[30,30],offset:[0,0]}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'m.json',text:JSON.stringify(doc)});const h=t.getScene().items.find(n=>n.runtimeName==='h');t.selectItem(h);t.animationTools.open(h);},doc);
 const existing=p.getByLabel('Aplicar animação existente');
 const options=await existing.locator('option').allTextContents();
 assert.ok(options.includes('m.child'),'m.child (herdada) fora da lista: '+options.join(', '));
 await existing.selectOption('m.reuse');
 const after=await p.evaluate(()=>{const t=window.studioTest,d=JSON.parse(t.getDocument().text);return{h:d.main.controls[0].h,reuse:d.reuse,child:d['child@m.reuse'],status:t.animationTools.status?.textContent||''};});
 assert.deepEqual(after.h.anims,['@m.reuse'],'o vínculo não foi gravado: '+after.status);
 assert.deepEqual(after.h.offset,[0,0]);
 assert.deepEqual(after.reuse,doc.reuse);
 assert.match(after.status,/aplicada/);
 // Herdada: aplicar também grava o vínculo e não materializa a herança.
 await p.getByLabel('Aplicar animação existente').selectOption('m.child');
 const child=await p.evaluate(()=>JSON.parse(window.studioTest.getDocument().text));
 assert.deepEqual(child.main.controls[0].h.anims,['@m.reuse','@m.child']);
 assert.deepEqual(child['child@m.reuse'],{duration:2});
 // Editor avançado lista a herdada.
 await p.locator('#animation-list').getByRole('button',{name:'Editar definição avançada'}).click();
 const advanced=await p.locator('dialog.animation-dialog').getByLabel('Selecionar animação').locator('option').allTextContents();
 assert.ok(advanced.includes('m.child'),'editor avançado sem m.child: '+advanced.join(', '));
 assert.deepEqual(errors,[]);
 console.log('PASS escolher m.reuse grava anims no controle; m.child aparece na lista e no editor avançado.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
