import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-46: a barra da timeline refaz o menu Mais quando os itens crescem sem a largura da barra mudar
// (texto traduzido ou trocado). Antes, fit() saía cedo e a barra transbordava.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-overflow-content-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.setViewportSize({width:1600,height:1000});
 const doc={namespace:'m',fade:{anim_type:'alpha',from:0,to:1,duration:1},main:{type:'panel',size:[600,400],controls:[{b:{type:'image',texture:'textures/ui/white',size:[60,60],anims:['@m.fade']}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'m.json',text:JSON.stringify(doc)});const b=t.getScene().items.find(n=>n.runtimeName==='b');t.selectItem(b);t.animationTools.open(b);},doc);
 // O que um fit() novo, forçado, decidiria com os itens como estão agora.
 const fresh=()=>p.evaluate(()=>{window.studioTest.animationTools.transportOverflow.fit(true);return document.querySelector('.animation-transport .toolbar-overflow-panel').children.length;});
 const measure=()=>p.evaluate(()=>{
  const bar=document.querySelector('.animation-transport'),box=bar.getBoundingClientRect(),visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
  const items=[...bar.children].filter(e=>!e.classList.contains('toolbar-overflow-panel')&&visible(e));
  const outside=items.filter(e=>{const r=e.getBoundingClientRect();return r.right>box.right+1||r.left<box.left-1;}).map(e=>e.getAttribute('aria-label')||e.querySelector('[aria-label]')?.getAttribute('aria-label')||e.textContent.trim());
  return {width:Math.round(box.width),outside,inPanel:bar.querySelector('.toolbar-overflow-panel').children.length,more:visible(bar.querySelector('[data-transport-more]'))?1:0};
 });
 for(const [w,h] of [[1280,720],[1024,640]]){
  await p.setViewportSize({width:w,height:h});await p.waitForTimeout(500);
  const before=await measure();
  assert.deepEqual(before.outside,[],w+': item fora da barra: '+before.outside.join(' | '));
  // O texto de um item da barra cresce, como numa tradução, e a largura da barra continua a mesma.
  await p.evaluate(()=>{const bar=document.querySelector('.animation-transport'),texts=e=>{const out=[],walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);for(let n=walker.nextNode();n;n=walker.nextNode())if(n.data.trim()&&!n.parentElement.closest('.studio-command-caption, select'))out.push(n);return out;};const item=[...bar.children].find(e=>e.dataset.overflowOrder!==undefined&&e.getClientRects().length&&texts(e).length);const node=texts(item).at(-1);window.__grown={node,text:node.data,w0:item.offsetWidth,tag:item.outerHTML.slice(0,160)};node.data=' Texto traduzido muito mais comprido que o original';window.__grown.w1=item.offsetWidth;});await p.waitForTimeout(500);
  const after=await measure();
  console.log(w+'x'+h,JSON.stringify({before,after,grown:await p.evaluate(()=>{const g=window.__grown;return {tag:g.tag,w0:g.w0,w1:g.w1,parent:g.node.parentElement.closest('.animation-transport>*,.toolbar-overflow-panel>*')?.parentElement?.className};})}));
  assert.equal(after.width,before.width,w+': a largura da barra mudou, o teste não isola o defeito');
  assert.deepEqual(after.outside,[],w+': com texto maior, item fora da barra: '+after.outside.join(' | '));
  assert.ok(after.inPanel>before.inPanel,w+': com um item maior, o menu Mais não recebeu itens');
  assert.equal(after.inPanel,await fresh(),w+': a barra com o item maior ficou diferente de um fit novo');
  // O texto volta ao original e os itens voltam para a barra.
  await p.evaluate(()=>{const g=window.__grown;g.node.data=g.text;});await p.waitForTimeout(500);
  const back=await measure();
  assert.ok(back.inPanel<after.inPanel,w+': com o texto original, o menu Mais não devolveu itens');
  assert.deepEqual(back.outside,[],w+': com o texto original, item fora da barra: '+back.outside.join(' | '));
  assert.equal(back.inPanel,await fresh(),w+': com o texto original, a barra ficou diferente de um fit novo');
 }
 assert.deepEqual(errors,[]);
 console.log('PASS barra da timeline refaz o menu Mais quando os itens mudam de largura.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
