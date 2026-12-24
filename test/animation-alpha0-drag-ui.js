import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-25: em Editar keyframe, arrastar o controle selecionado com alpha 0 na agulha grava keyframe de offset,
// sem mudar o offset base do controle.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-anim-alpha0-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const doc={namespace:'m',fade:{anim_type:'alpha',from:0,to:1,duration:1},main:{type:'panel',size:[300,180],controls:[{quadro:{type:'image',texture:'textures/ui/white',size:[40,40],offset:[0,0],anims:['@m.fade']}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'m.json',text:JSON.stringify(doc)});const n=t.getScene().items.find(n=>n.runtimeName==='quadro');t.selectItem(n);t.animationTools.open(n);},doc);
 await p.locator('#animation-list .animation-list-entry',{hasText:/^\s*fade\s*$/}).first().click();
 await p.getByLabel('Modo de edição do preview').selectOption('keyframe');
 await p.evaluate(()=>{const t=window.studioTest,n=t.getScene().items.find(n=>n.runtimeName==='quadro');t.selectItem(n);t.animationTools.scrub(0);});
 await p.waitForTimeout(200);
 const s=await p.evaluate(()=>{const t=window.studioTest,n=t.getPreview().items.find(n=>n.runtimeName==='quadro');return t.getPreview().coordinates().toClient({x:n.x+n.w/2,y:n.y+n.h/2});});
 await p.mouse.move(s.x,s.y);await p.mouse.down();await p.mouse.move(s.x+12,s.y+6,{steps:4});await p.mouse.up();
 await p.waitForTimeout(350);
 const d=await p.evaluate(()=>JSON.parse(window.studioTest.getDocument().text));
 const quadro=d.main.controls[0].quadro,offsets=Object.entries(d).filter(([,v])=>v?.anim_type==='offset');
 assert.deepEqual(quadro.offset,[0,0],'o arraste mudou o layout base: '+JSON.stringify(quadro.offset));
 assert.equal(offsets.length,1,'nenhuma definição de offset criada: '+Object.keys(d).join(', '));
 assert.ok(quadro.anims.includes('@m.'+offsets[0][0]),'o controle não recebeu o vínculo: '+JSON.stringify(quadro.anims));
 assert.deepEqual(errors,[]);
 console.log('PASS arrastar com alpha 0 gravou keyframe em '+offsets[0][0]+' e manteve offset [0,0].');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
