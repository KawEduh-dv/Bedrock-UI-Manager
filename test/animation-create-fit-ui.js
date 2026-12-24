import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-22: depois de criar uma animação de 3 s, a timeline mostra o keyframe final e a agulha;
// escolher na lista uma faixa distante rola a timeline até ela.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-anim-fit-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const controls=Array.from({length:24},(_,i)=>({['c'+i]:{type:'image',texture:'textures/ui/white',size:[10,10],offset:[i*11-130,0],alpha:'@m.a'+i}}));
 const doc={namespace:'m',...Object.fromEntries(Array.from({length:24},(_,i)=>['a'+i,{anim_type:'alpha',from:0,to:1,duration:0.2}])),main:{type:'panel',size:[300,180],controls:[...controls,{alvo:{type:'image',texture:'textures/ui/white',size:[30,30],offset:[0,50]}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'m.json',text:JSON.stringify(doc)});const n=t.getScene().items.find(n=>n.runtimeName==='alvo');t.selectItem(n);t.animationTools.open(n);},doc);
 // Zoom alto, como numa sessão em que a pessoa aproximou a régua antes.
 await p.evaluate(()=>{const a=window.studioTest.animationTools;a.zoom=730;a.zoomInput.value=730;a.renderTracks();});
 await p.locator('#animation-list').getByRole('button',{name:/Nova animação/}).click();
 const dialog=p.locator('dialog.animation-create-dialog');
 await dialog.getByLabel('Propriedade animada').selectOption('offset');
 await dialog.getByLabel('Duração (s)').fill('3');
 await dialog.getByRole('button',{name:'Criar e aplicar'}).click();
 const view=await p.evaluate(()=>{const a=window.studioTest.animationTools,v=a.viewport,id=a.activeTrack,rows=[...a.tracksElement.querySelectorAll('.animation-property-track')].filter(r=>r.dataset.track===id),frames=rows[0]?[...rows[0].querySelectorAll('[data-frame]')].map(m=>parseFloat(m.style.left)):[];const head=parseFloat(a.playhead.style.left);return{frames,head,left:v.scrollLeft,width:v.clientWidth,status:a.status?.textContent||''};});
 assert.equal(view.frames.length,2,'só '+view.frames.length+' keyframe(s) desenhados: '+view.status);
 for(const x of [...view.frames,view.head])assert.ok(x>=view.left&&x<=view.left+view.width,'fora da tela: '+x+' em '+view.left+'..'+(view.left+view.width));
 // Faixa distante: a última da lista precisa ficar visível na timeline.
 await p.evaluate(()=>{const a=window.studioTest.animationTools;a.viewport.scrollTop=0;a.renderTracks();});
 await p.locator('#animation-list .animation-list-entry',{hasText:/^\s*a23\s*$/}).first().click();
 const seen=await p.evaluate(()=>{const a=window.studioTest.animationTools,v=a.viewport,g=[...a.tracksElement.querySelectorAll('[data-track-group]')].find(n=>n.dataset.trackGroup===a.activeTrack);if(!g)return{missing:true,top:v.scrollTop};return{missing:false,top:g.offsetTop,bottom:g.offsetTop+g.offsetHeight,from:v.scrollTop,to:v.scrollTop+v.clientHeight};});
 assert.equal(seen.missing,false,'a faixa escolhida nem foi desenhada (scrollTop '+seen.top+')');
 assert.ok(seen.top>=seen.from&&seen.bottom<=seen.to+1,'faixa fora da área visível: '+JSON.stringify(seen));
 assert.deepEqual(errors,[]);
 console.log('PASS criar 3 s mostra os dois keyframes e a agulha; a faixa a23 rolou para a vista.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
