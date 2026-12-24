import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-19: criar animação de size em controle com default, fill ou %sm, e de color com variável não resolvida.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-anim-size-base-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const doc={namespace:'sz',main:{type:'panel',size:[300,180],controls:[
  {txt:{type:'label',text:'Texto de teste',size:['default',10],offset:[0,-60]}},
  {wide:{type:'image',texture:'textures/ui/white',size:['fill',12],offset:[0,-30]}},
  {half:{type:'image',texture:'textures/ui/white',size:['50%sm',12],offset:[0,0]}},
  {tint:{type:'image',texture:'textures/ui/white',size:[20,20],offset:[0,40],color:'$cor_nao_definida'}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'sz.json',text:JSON.stringify(doc)});const target=t.getScene().items.find(n=>n.runtimeName==='txt');t.selectItem(target);t.animationTools.open(target);},doc);
 // Pelo diálogo, como a pessoa faz.
 const create=async(control,type)=>{
  await p.locator('#animation-list').getByRole('button',{name:'＋ Nova animação'}).click();
  const dialog=p.locator('dialog.animation-create-dialog');
  await dialog.getByLabel('Propriedade animada',{exact:true}).selectOption(type);
  await dialog.getByLabel('Controle de destino',{exact:true}).selectOption({label:control});
  await dialog.getByRole('button',{name:'Criar e aplicar'}).click();
  const open=await dialog.count();
  const message=open?await dialog.locator('p').allTextContents():[];
  return{open,message:message.join(' | ')};
 };
 for(const control of ['txt','wide','half']){
  const result=await create(control,'size');
  assert.equal(result.open,0,control+': o diálogo continuou aberto: '+result.message);
  const state=await p.evaluate(control=>{const t=window.studioTest,data=JSON.parse(t.getDocument().text),node=t.getScene().items.find(n=>n.runtimeName===control),entry=data.main.controls.find(c=>c[control])[control],def=Object.entries(data).find(([k,v])=>v?.anim_type==='size'&&JSON.stringify(entry).includes('@sz.'+k));return{size:entry.size,def:def?.[1],w:node.w,h:node.h};},control);
  assert.ok(state.def,control+': definição de size não gravada');
  assert.deepEqual(state.size,doc.main.controls.find(c=>c[control])[control].size,control+': o valor base mudou');
  assert.equal(state.def.from[1],control==='txt'?10:12,control);
  assert.equal(typeof state.def.from[0],'number',control+': '+JSON.stringify(state.def.from));
  assert.ok(Math.abs(state.def.from[0]-state.w)<1e-6,control+': from '+state.def.from[0]+' e largura medida '+state.w);
 }
 const color=await create('tint','color');
 assert.equal(color.open,0,'color: '+color.message);
 // Se a abertura da faixa falhar, a criação não deixa rascunho.
 const left=await p.evaluate(()=>{const a=window.studioTest.animationTools,before=a.tracks.size,original=a.renderInspector;a.renderInspector=()=>{throw Error('falha simulada');};let message='';try{a.newAnimation('alpha',window.studioTest.getScene().items.find(n=>n.runtimeName==='tint'));}catch(e){message=e.message;}a.renderInspector=original;return{before,after:a.tracks.size,message};});
 assert.equal(left.message,'falha simulada');assert.equal(left.after,left.before,'sobrou faixa rascunho');
 assert.deepEqual(errors,[]);
 console.log('PASS size com default, fill e 50%sm e color com variável criam pelo diálogo, mantêm o valor base, e falha não deixa rascunho.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
