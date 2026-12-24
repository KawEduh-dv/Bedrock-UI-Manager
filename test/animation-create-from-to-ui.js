import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-26: fade personalizado em até 5 ações, com De, Para e curva à vista no diálogo; a timeline mostra
// Início e Fim, e cada curva do seletor tem o nome visível.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-anim-fromto-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const doc={namespace:'m',main:{type:'panel',size:[300,180],controls:[{alvo:{type:'image',texture:'textures/ui/white',size:[30,30],offset:[10,0]}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'m.json',text:JSON.stringify(doc)});const n=t.getScene().items.find(n=>n.runtimeName==='alvo');t.selectItem(n);t.animationTools.open(n);},doc);
 // 1. Nova animação  2. Opacidade  3. Curva  4. Criar
 await p.locator('#animation-list').getByRole('button',{name:/Nova animação/}).click();
 const dialog=p.locator('dialog.animation-create-dialog');
 await dialog.getByLabel('Propriedade animada').selectOption('alpha');
 const from=dialog.getByLabel('Valor inicial (De)'),to=dialog.getByLabel('Valor final (Para)'),curve=dialog.getByLabel('Curva (easing)');
 assert.equal(await from.count(),1,'o diálogo não pede o valor inicial');
 assert.ok(await from.isVisible()&&await to.isVisible()&&await curve.isVisible(),'De, Para e curva precisam ficar à vista');
 assert.equal(await from.inputValue(),'0');assert.equal(await to.inputValue(),'1');
 await curve.selectOption('in_quad');
 await dialog.getByRole('button',{name:'Criar e aplicar'}).click();
 const d=await p.evaluate(()=>JSON.parse(window.studioTest.getDocument().text));
 const fade=Object.entries(d).find(([,v])=>v?.anim_type==='alpha')?.[1];
 assert.ok(fade,'nenhuma definição criada');
 assert.equal(fade.from,0);assert.equal(fade.to,1);assert.equal(fade.easing,'in_quad');
 // Offset com De e Para digitados.
 await p.locator('#animation-list').getByRole('button',{name:/Nova animação/}).click();
 await dialog.getByLabel('Propriedade animada').selectOption('offset');
 assert.equal(await dialog.getByLabel('Valor inicial (De)').inputValue(),'10, 0');
 await dialog.getByLabel('Valor final (Para)').fill('60, 20');
 await dialog.getByRole('button',{name:'Criar e aplicar'}).click();
 const moved=Object.values(await p.evaluate(()=>JSON.parse(window.studioTest.getDocument().text))).find(v=>v?.anim_type==='offset');
 assert.deepEqual([moved.from,moved.to],[[10,0],[60,20]]);
 const tags=await p.locator('.animation-keyframe-value').allTextContents();
 assert.ok(tags.some(t=>t.startsWith('Início'))&&tags.some(t=>t.startsWith('Fim')),'timeline sem Início e Fim: '+tags.join(' | '));
 // Seletor de curvas com nome visível.
 await p.evaluate(()=>{const a=window.studioTest.animationTools;a.chooseEasing(a.track,a.track.model.points.at(-1));});
 const names=await p.locator('dialog.animation-curve-picker .animation-curve-name').allTextContents();
 assert.ok(names.includes('in_quad')&&names.length>20,'curvas sem nome visível: '+names.length);
 assert.deepEqual(errors,[]);
 console.log('PASS fade 0→1 em 4 ações com curva in_quad; offset 10,0→60,20; Início/Fim na timeline; '+names.length+' curvas com nome.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
