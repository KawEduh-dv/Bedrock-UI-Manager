import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-34: mover um keyframe para além do vizinho para a 1 frame dele (não grava 0,000001 s), Delete no
// primeiro keyframe avisa e não entra no histórico, e gravar sem mudança não mexe no arquivo.
// ANIM-31: numa cadeia de 300 segmentos, mudar um keyframe regrava só o segmento alterado.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-anim-residue-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const pick=async name=>{await p.locator('#animation-list .animation-list-entry',{hasText:new RegExp('^\\s*'+name+'\\s*$')}).first().click();await p.waitForFunction(n=>window.studioTest.animationTools.track?.name===n,name);};
 const doc={namespace:'m',fade:{anim_type:'alpha',easing:'linear',from:0,to:1,duration:2},main:{type:'panel',size:[300,180],controls:[{b:{type:'image',texture:'textures/ui/white',size:[30,30],anims:['@m.fade']}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'m.json',text:JSON.stringify(doc,null,2)});const b=t.getScene().items.find(n=>n.runtimeName==='b');t.selectItem(b);t.animationTools.open(b);},doc);
 await pick('fade');
 // Keyframe no meio e, depois, o tempo dele digitado além do último keyframe (2 s).
 await p.evaluate(()=>window.studioTest.animationTools.insert(1));
 const middle=await p.evaluate(()=>{const a=window.studioTest.animationTools;return a.track.model.points[1].id;});
 await p.evaluate(()=>{const a=window.studioTest.animationTools;a.inspectorTab='animation';a.renderInspector();});
 const timeField=p.locator('#animation-keyframe-inspector').getByLabel('Tempo do keyframe (s)',{exact:true});
 await timeField.fill('5');await timeField.press('Enter');await timeField.blur();
 const moved=await p.evaluate(id=>{const a=window.studioTest.animationTools;return {time:a.track.model.points.find(q=>q.id===id).time,data:JSON.parse(window.studioTest.getDocument().text)};},middle);
 assert.ok(Math.abs(moved.time-(2-1/60))<1e-5,'keyframe movido para '+moved.time+', esperado 1 frame antes de 2 s');
 const durations=Object.values(moved.data).filter(v=>v?.anim_type==='alpha').map(v=>v.duration);
 assert.ok(durations.every(d=>d>=1/60-1e-6),'segmento quase nulo no arquivo: '+durations.join(', '));
 // Delete com só o primeiro keyframe selecionado.
 const before=await p.evaluate(()=>{const t=window.studioTest,a=t.animationTools;a.selected=new Set([a.track.model.points[0].id]);a.renderTracks();return {undo:t.getDocument().undoStack.length,text:t.getDocument().text};});
 await p.locator('#animation-workspace').focus();await p.keyboard.press('Delete');await p.waitForTimeout(200);
 const after=await p.evaluate(()=>{const t=window.studioTest,a=t.animationTools;return {undo:t.getDocument().undoStack.length,text:t.getDocument().text,status:a.status.textContent,points:a.track.model.points.length};});
 assert.equal(after.undo,before.undo,'Delete no primeiro keyframe entrou no histórico');
 assert.equal(after.text,before.text);
 assert.equal(after.points,3);
 assert.match(after.status,/primeiro keyframe/i,'sem aviso sobre o primeiro keyframe: '+after.status);
 // Gravar sem mudança não muda o arquivo nem o histórico.
 const same=await p.evaluate(()=>{const t=window.studioTest,a=t.animationTools,u=t.getDocument().undoStack.length,text=t.getDocument().text;a.commit();return {u,after:t.getDocument().undoStack.length,changed:t.getDocument().text!==text};});
 assert.equal(same.after,same.u,'commit sem mudança entrou no histórico');assert.equal(same.changed,false);
 // Cadeia de 300 segmentos.
 const chain={namespace:'p',main:{type:'panel',size:[320,180],controls:[{alvo:{type:'image',texture:'textures/ui/white',size:[30,30],offset:'@p.seg0'}}]}};
 for(let i=0;i<300;i++)chain['seg'+i]={anim_type:'offset',easing:'linear',duration:0.05,from:[i,0],to:[i+1,0],...(i<299?{next:'@p.seg'+(i+1)}:{})};
 await p.evaluate(chain=>{const t=window.studioTest;t.animationTools.close();t.addDocument({name:'p.json',text:JSON.stringify(chain,null,2)});const n=t.getScene().items.find(x=>x.runtimeName==='alvo');t.selectItem(n);t.animationTools.open(n);},chain);
 await pick('seg0');
 const perf=await p.evaluate(()=>{const t=window.studioTest,a=t.animationTools,times=[],original=t.getDocument().text;
  for(let i=0;i<3;i++){a.track.model.points[10].value=[10,i+1];const s=performance.now();a.commit();times.push(Math.round(performance.now()-s));}
  const d=JSON.parse(t.getDocument().text),changed=Object.keys(d).filter(k=>JSON.stringify(d[k])!==JSON.stringify(JSON.parse(original)[k]));
  return {times,changed,points:a.track.model.points.length};});
 console.log(JSON.stringify(perf));
 assert.equal(perf.points,301);
 assert.deepEqual(perf.changed.sort(),['seg10','seg9'],'segmentos regravados: '+perf.changed.join(','));
 const median=perf.times.slice().sort((x,y)=>x-y)[1];
 assert.ok(median<500,'commit de 300 segmentos levou '+median+' ms');
 assert.deepEqual(errors,[]);
 console.log('PASS 1 frame de distância, Delete no primeiro sem histórico, commit sem mudança e cadeia de 300 em '+median+' ms.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
