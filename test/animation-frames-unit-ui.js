import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-18: em Frames, o campo de tempo converte o que a pessoa digitou, e a régua sempre move em segundos.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-anim-frames-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const doc={namespace:'fr',move:{anim_type:'offset',from:[0,0],to:[40,0],duration:2},main:{type:'panel',size:[300,180],controls:[{a:{type:'image',texture:'textures/ui/white',size:[40,40],offset:[0,0],anims:['@fr.move']}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'fr.json',text:JSON.stringify(doc)});const a=t.animationTools,target=t.getScene().items.find(n=>n.runtimeName==='a');t.selectItem(target);a.open(target);const track=[...a.tracks.values()].find(x=>x.reference==='@fr.move');a.activate(track.id);a.scrub(0);},doc);
 const ws=p.locator('#animation-workspace'),field=ws.getByLabel('Tempo atual da timeline',{exact:true});
 await ws.getByLabel('FPS de edição',{exact:true}).fill('60');await ws.getByLabel('FPS de edição',{exact:true}).press('Tab');
 await ws.getByLabel('Unidade temporal',{exact:true}).selectOption('frames');
 const time=()=>p.evaluate(()=>window.studioTest.animationTools.host.playback.time);
 // Digitar 60 e clicar fora: 60 frames a 60 fps é 1 s.
 await field.fill('60');await field.evaluate(e=>e.blur());
 assert.ok(Math.abs(await time()-1)<1e-6,'digitar 60 frames levou a '+(await time())+' s');
 assert.equal(await field.inputValue(),'60');
 // Com o foco no campo, clicar na régua em 0,5 s leva a 0,5 s, e o campo passa a mostrar 30.
 await field.click();
 const at=await p.evaluate(()=>{const a=window.studioTest.animationTools,rect=a.tracksElement.getBoundingClientRect(),ruler=a.ruler.getBoundingClientRect();return{x:rect.left+185+.5*a.zoom,y:ruler.top+ruler.height/2};});
 await p.mouse.click(at.x,at.y);
 assert.equal(await p.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Tempo atual da timeline','o foco precisa continuar no campo');
 assert.ok(Math.abs(await time()-.5)<.02,'clicar em 0,5 s na régua levou a '+(await time())+' s');
 assert.equal(await field.inputValue(),String(Math.round((await time())*60)));
 assert.deepEqual(errors,[]);
 console.log('PASS em Frames, digitar 60 vai para 1 s e a régua com foco no campo vai para 0,5 s.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
