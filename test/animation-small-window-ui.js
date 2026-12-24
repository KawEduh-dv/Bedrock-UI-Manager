import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-30: em janela pequena, a barra da timeline fica numa linha só (o resto vai para o menu Mais),
// a timeline mostra mais de uma faixa, a prévia volta a enquadrar a tela e o botão de evento não corta o rótulo.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-anim-small-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.setViewportSize({width:1600,height:1000});
 const doc={namespace:'m',fade:{anim_type:'alpha',from:0,to:1,duration:1,play_event:'abrir'},desloca:{anim_type:'offset',from:[0,0],to:[40,0],duration:1},main:{type:'panel',size:[600,400],controls:[{b:{type:'image',texture:'textures/ui/white',size:[60,60],anims:['@m.fade','@m.desloca']}},{c:{type:'image',texture:'textures/ui/white',size:[60,60],offset:[200,0]}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'m.json',text:JSON.stringify(doc)});const b=t.getScene().items.find(n=>n.runtimeName==='b');t.selectItem(b);t.animationTools.open(b);},doc);
 await p.locator('#animation-list .animation-list-entry',{hasText:/^\s*fade\s*$/}).first().click();
 await p.evaluate(()=>{const a=window.studioTest.animationTools;a.inspectorTab='animation';a.renderInspector();});
 const measure=()=>p.evaluate(()=>{
  const bar=document.querySelector('.animation-transport'),visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
  const items=[...bar.children].filter(visible),rects=items.map(e=>e.getBoundingClientRect()).sort((a,b)=>a.top-b.top);
  // Linha nova só quando o item começa abaixo do fundo da linha atual. Arredondar o topo em faixas de 8 px
  // separava o rótulo de 24 px (caixa de 18 px, UX-10) dos botões de 32 px, todos centrados na mesma linha.
  let rows=0,bottom=-Infinity;for(const r of rects){if(r.top>=bottom-1){rows++;bottom=r.bottom;}else bottom=Math.max(bottom,r.bottom);}
  const inside=items.every(e=>{const r=e.getBoundingClientRect(),b=bar.getBoundingClientRect();return r.right<=b.right+1&&r.left>=b.left-1;});
  const tracks=document.querySelector('.animation-track-scroll');
  const ev=document.querySelector('#animation-keyframe-inspector .animation-event-field button'),cap=ev?.querySelector('.studio-command-caption');
  const capClipped=!!cap&&visible(cap)&&(cap.scrollWidth>cap.clientWidth+1||cap.getBoundingClientRect().right>ev.getBoundingClientRect().right+1);
  const preview=document.getElementById('viewport').clientHeight;
  return {rows,inside,barHeight:Math.round(bar.getBoundingClientRect().height),tracksHeight:tracks.clientHeight,capClipped,capVisible:!!cap&&!!visible(cap),preview};
 });
 const results={};
 for(const [w,h] of [[1280,720],[1024,640]]){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(500);results[w+'x'+h]=await measure();}
 console.log(JSON.stringify(results));
 for(const [size,r] of Object.entries(results)){
  assert.equal(r.rows,1,size+': barra da timeline em '+r.rows+' linhas');
  assert.ok(r.inside,size+': controle da barra fora da área visível');
  assert.ok(r.tracksHeight>=56,size+': timeline com só '+r.tracksHeight+' px para as faixas');
  assert.ok(!r.capClipped,size+': rótulo do botão Reproduzir por evento cortado');
  assert.ok(r.preview>=180,size+': prévia com só '+r.preview+' px de altura');
 }
 // Os controles que saíram da barra continuam no menu Mais.
 const more=p.locator('.animation-transport [data-transport-more]');
 assert.equal(await more.isVisible(),true,'sem o botão Mais em 1024x640');
 await more.click();
 const panel=p.locator('.animation-transport .toolbar-overflow-panel');assert.equal(await panel.isVisible(),true,'painel Mais não abriu');
 const menu=await panel.locator('[aria-label]').evaluateAll(n=>n.map(e=>e.getAttribute('aria-label')));
 for(const label of ['Ajustar tempo','Maximizar timeline','Recolher / expandir timeline'])assert.ok(menu.some(t=>t.includes(label)),'menu Mais sem '+label+': '+menu.join(' | '));
 await panel.getByRole('button',{name:'Ajustar tempo',exact:true}).click();assert.equal(await panel.isVisible(),false,'painel Mais continua aberto depois de usar um botão');
 // Com rótulos das ferramentas ligados, o rótulo do botão de evento quebra em vez de cortar.
 await p.evaluate(()=>document.body.classList.add('studio-tool-labels'));await p.waitForTimeout(200);
 const labeled=await measure();
 assert.ok(!labeled.capClipped,'com rótulos: botão Reproduzir por evento cortado');
 // Voltando ao tamanho grande, a barra recupera os controles.
 await p.setViewportSize({width:1600,height:1000});await p.waitForTimeout(500);
 assert.equal(await p.locator('.animation-transport').getByRole('button',{name:'Ajustar tempo',exact:true}).isVisible(),true,'Ajustar tempo não voltou à barra em 1600 px');
 assert.deepEqual(errors,[]);
 console.log('PASS barra em uma linha e timeline com espaço em 1280x720 e 1024x640.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
