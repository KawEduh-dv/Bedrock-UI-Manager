import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-transition-tutorial-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow(),errors=[];p.on('pageerror',error=>errors.push(error.message));await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();await p.setViewportSize({width:1500,height:1050});
 const original=await p.evaluate(()=>window.studioTest.getDocument().text);
 await p.locator('#studio-menu-file>summary').click();await p.locator('#workspace-home-open').click();await p.getByRole('button',{name:'Central de Aprendizado',exact:true}).click();const center=p.getByRole('dialog',{name:'Central de Aprendizado',exact:true});await center.getByLabel('Buscar no aprendizado',{exact:true}).fill('Ativar e desativar com efeitos');assert.equal(await center.locator('.learning-module').count(),1);await center.getByRole('button',{name:'Começar',exact:true}).click();
 const lesson=p.getByRole('region',{name:'Ativar e desativar com efeitos',exact:true});await lesson.getByRole('button',{name:'Preparar exercício temporário',exact:true}).click();
 await lesson.getByRole('button',{name:'Minimizar dica',exact:true}).click();
 const select=async name=>{await p.evaluate(name=>{const t=window.studioTest;t.selectItem(t.getScene().items.find(n=>n.runtimeName===name));},name);const section=p.locator('.live-actions-inspector');if(!await section.evaluate(n=>n.open))await section.locator(':scope>summary').click();return section;};
 const connectBoth=async()=>{for(const [source,animation]of [['botao_abrir','entrada'],['botao_fechar','saida']]){
  const section=await select(source);await section.getByRole('button',{name:'Adicionar ação',exact:true}).click();const dialog=p.getByRole('dialog',{name:'Adicionar ação',exact:true});
  const key=await p.evaluate(()=>window.studioTest.getScene().items.find(n=>n.runtimeName==='painel_menu').key);await dialog.getByRole('combobox',{name:'Elemento que será afetado',exact:true}).selectOption(key);
  await dialog.getByRole('combobox',{name:'Animação que será executada',exact:true}).selectOption('studio_actions_training.'+animation);await dialog.getByRole('button',{name:'Aplicar ação',exact:true}).click();await dialog.waitFor({state:'detached'});
 }};await connectBoth();
 assert(!await lesson.locator('.learning-exercise').innerText().then(text=>text.includes('Exercício concluído')));
 const connected=await p.evaluate(()=>window.studioTest.getDocument().text);
 for(let cycle=0;cycle<2;cycle++)for(const [name,expected]of [['botao_abrir',[65,10]],['botao_fechar',[-215,10]]]){
  const section=await select(name);await section.getByRole('button',{name:'Ativar controle na simulação',exact:true}).click();
  const state=await p.evaluate(()=>{const t=window.studioTest;t.playback.running=false;t.playback.time=.5;t.draw();const node=t.getScene().items.find(n=>n.runtimeName==='painel_menu');return{offset:node.value.offset,right:node.x+node.w,clip:node.clip,ignored:node.value.ignored};});assert.deepEqual(state.offset,expected);assert.notEqual(state.ignored,true);if(name==='botao_fechar'){assert(state.clip,'The temporary composition must clip its outgoing panel');assert(state.right<=state.clip.x,'The panel exits its composition without being destroyed');}
  assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text),connected);
 }
 await p.waitForFunction(()=>document.querySelector('.learning-exercise')?.textContent.includes('Exercício concluído'));
 await lesson.getByRole('button',{name:'Expandir dica',exact:true}).click();await p.screenshot({path:'artifacts/v08-r62-transitions-tutorial.png',animations:'disabled'});
 await lesson.getByRole('button',{name:'Voltar ao documento anterior',exact:true}).click();assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text),original);
 // Repeating a lesson cannot reuse event history from the previous exercise.
 await lesson.getByRole('button',{name:'Preparar exercício temporário',exact:true}).click();assert.equal(await p.evaluate(()=>window.studioTest.learningCenter.training.eventBaseline instanceof Set),true);await lesson.getByRole('button',{name:'Minimizar dica',exact:true}).click();await connectBoth();
 assert(!await lesson.locator('.learning-exercise').innerText().then(text=>text.includes('Exercício concluído')));assert.deepEqual(errors,[]);
 console.log('PASS interactive third action lesson: two physically applied event connections, opposite offsets, two Open/Close preview cycles, unchanged simulation source, task completion, return to original document and fresh event baseline on restart. No native toggle emission or Minecraft lifecycle claimed.');
}finally{await app.close();if(path.dirname(path.resolve(temp))!==path.resolve(os.tmpdir())||!path.basename(temp).startsWith('studio-transition-tutorial-'))throw Error('Invalid test profile path');await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
