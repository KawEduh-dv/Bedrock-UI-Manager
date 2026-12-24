import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-20: animação com $ em from abre com o valor avaliado, seleciona o controle certo e grava a expressão de volta;
// no hud_screen oficial, abrir cada faixa não gera erro de página.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-anim-vars-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const doc={namespace:'m',fade:{anim_type:'alpha',from:0,to:1,duration:1},var_anim:{anim_type:'alpha','$vf|default':0.2,duration:1,from:'$vf',to:1},main:{type:'panel',size:[300,180],controls:[
  {b:{type:'image',texture:'textures/ui/white',size:[30,30],offset:[0,0],alpha:'@m.fade'}},
  {c:{type:'image',texture:'textures/ui/white',size:[30,30],offset:[-90,-60],alpha:'@m.var_anim'}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'m.json',text:JSON.stringify(doc)});const b=t.getScene().items.find(n=>n.runtimeName==='b');t.selectItem(b);t.animationTools.open(b);},doc);
 await p.locator('#animation-list .animation-list-entry',{hasText:/^\s*var_anim\s*$/}).first().click();
 const opened=await p.evaluate(()=>{const t=window.studioTest,a=t.animationTools;return{active:a.track?.reference,points:a.track?.model.points.map(q=>q.value),selected:t.getSelectedControl()?.runtimeName,status:a.status?.textContent||''};});
 assert.equal(opened.active,'@m.var_anim',opened.status);
 assert.deepEqual(opened.points,[.2,1]);
 assert.equal(opened.selected,'c');
 assert.deepEqual(errors,[]);
 // Editar o keyframe final grava o novo valor e mantém $vf no from.
 const saved=await p.evaluate(()=>{const t=window.studioTest,a=t.animationTools;a.track.model.points[1].value=.6;a.commit(true);return JSON.parse(t.getDocument().text).var_anim;});
 assert.equal(saved.from,'$vf');assert.equal(saved.to,.6);assert.equal(saved['$vf|default'],.2);
 // hud_screen oficial: abrir todas as faixas e todas as linhas preservadas.
 const hud=await p.evaluate(async()=>{const t=window.studioTest,file=t.assets.files.find(f=>f.relative==='ui/hud_screen.json'&&f.role==='vanilla')||t.assets.files.find(f=>f.relative==='ui/hud_screen.json');if(!file)return{missing:true};await t.prepareOpen(async()=>t.addDocument(await window.studio.read(file.path)));const a=t.animationTools;a.close?.();a.open();const thrown=[];let opened=0;for(const id of [...a.tracks.keys()]){try{a.activate(id,{inspect:true});opened++;}catch(e){thrown.push(id+': '+e.message);}}return{missing:false,opened,thrown,unparsed:[...a.unparsed.values()].length};});
 if(hud.missing)console.log('BLOQUEADO hud_screen oficial ausente nas fontes; parte oficial não executada.');
 else{assert.deepEqual(hud.thrown,[]);assert.ok(hud.opened>0,'nenhuma faixa aberta no hud_screen');}
 assert.deepEqual(errors,[]);
 console.log('PASS var_anim abre com 0,2, seleciona c e grava $vf de volta; hud_screen abriu '+(hud.opened??0)+' faixas sem erro ('+(hud.unparsed??0)+' preservadas só leitura).');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
