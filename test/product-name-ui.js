// BLD-12, UX-27: no aplicativo aberto, em português e em inglês, nenhuma tela mostra o nome antigo e o rodapé
// traz a versão do package.json. A primeira abertura roda sem STUDIO_TEST, porque só assim as boas-vindas e o
// Início aparecem. test/product-name.test.js cobre as strings que nenhuma tela daqui alcança.
import {_electron} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {repositoryRoot} from './environment.js';

const temp=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'bui-product-name-')));
const {version}=JSON.parse(await fs.readFile(path.join(repositoryRoot,'package.json'),'utf8'));

// Texto e atributos que a pessoa vê ou o leitor de tela lê. Classes e ids técnicos ficam de fora.
const scan=()=>{
 const rule=/\bStudio\b|STUDIO_MENU/,found=[];
 const walker=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
 for(let node=walker.currentNode;node;node=walker.nextNode()){
  if(node.nodeType===Node.TEXT_NODE){
   if(!node.parentElement?.closest('script,style')&&rule.test(node.nodeValue))found.push(node.nodeValue.trim().slice(0,100));
   continue;
  }
  for(const name of ['title','aria-label','placeholder','alt','value'])
   if(rule.test(node.getAttribute(name)||''))found.push(name+': '+node.getAttribute(name).slice(0,100));
  if(rule.test(node.value||''))found.push('value: '+String(node.value).slice(0,100));
 }
 return found;
};

async function launch(name,extra){
 const env={...process.env,...extra};delete env.ELECTRON_RUN_AS_NODE;
 if(!extra.STUDIO_TEST)delete env.STUDIO_TEST;
 const app=await _electron.launch({args:['.','--lang=pt-BR','--user-data-dir='+path.join(temp,name)],env,cwd:repositoryRoot,timeout:60000});
 return {app,p:await app.firstWindow()};
}
const close=async app=>{
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(window=>window.destroy())).catch(()=>{});
 await app.close().catch(()=>{});
};

try{
 const {app,p}=await launch('primeira-abertura',{});
 try{
  await p.waitForSelector('#workspace-home',{state:'attached',timeout:60000});
  await p.getByRole('dialog',{name:'Bem-vindo ao Bedrock UI Manager — Private Beta',exact:true}).waitFor({timeout:30000});
  assert.equal(await p.locator('#workspace-home').getAttribute('aria-label'),'Início do Manager');
  assert.equal(await p.title(),'Bedrock UI Manager');
  assert(await p.locator('footer').getByText('Bedrock UI Manager · '+version+' · Private Beta',{exact:true}).count(),'o rodapé mostra a versão do package.json');
  assert.deepEqual(await p.evaluate(scan),[]);
 }finally{await close(app);}

 for(const language of ['pt-BR','en']){
  const {app,p}=await launch('telas-'+language,{STUDIO_TEST:'1'});
  try{
   await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
   await p.evaluate(language=>window.studioTest.settings.set('language',language),language);
   await p.reload();
   await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
   const opened=async(name,open)=>{
    await p.evaluate(open);
    await p.waitForTimeout(500);
    assert.deepEqual(await p.evaluate(scan),[],name+' em '+language);
    await p.evaluate(()=>{for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();});
   };
   assert.deepEqual(await p.evaluate(scan),[],'tela principal em '+language);
   await opened('biblioteca de referência',()=>window.studioTest.referenceBook.open());
   await opened('central de aprendizado',()=>window.studioTest.learningCenter.open());
   await opened('Action Form',()=>document.getElementById('new-action-form').click());
   await opened('configurações',()=>document.getElementById('settings').click());
  }finally{await close(app);}
 }

 const {app:fresh,p:page}=await launch('documento-novo',{STUDIO_TEST:'1'});
 try{
  await page.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
  assert.equal(await page.evaluate(()=>window.studioTest.getDocument().data.namespace),'minha_ui','documento novo não leva o nome antigo');
 }finally{await close(fresh);}
 console.log('product-name-ui ok');
}finally{
 await fs.rm(temp,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
}
