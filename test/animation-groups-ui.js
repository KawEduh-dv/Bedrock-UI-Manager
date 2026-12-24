import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'manager-animation-groups-'));
const app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 await p.evaluate(()=>{const t=window.studioTest;t.settings.set('preload',false);t.settings.set('language','pt-BR');t.addDocument({name:'groups.json',text:JSON.stringify({namespace:'groups',main:{type:'panel',size:[320,180],controls:[{menu:{type:'image',texture:'textures/ui/white',size:[100,60],anims:['@groups.move','@groups.fade']}},{title:{type:'label',text:'Meu menu',size:[120,20],color:'@groups.tint'}}]},move:{anim_type:'offset',duration:1,from:[-60,0],to:[0,0]},fade:{anim_type:'alpha',duration:1,from:0,to:1},tint:{anim_type:'color',duration:1,from:[1,1,1,1],to:[1,.5,.2,.4]}})});t.selectItem(t.getScene().items.find(n=>n.runtimeName==='menu'));t.animationTools.open();});
 assert.equal(await p.locator('.animation-control-group').count(),2);
 const original=await p.evaluate(()=>({text:window.studioTest.getDocument().text,revision:window.studioTest.getDocument().revision}));
 await p.locator('#animation-workspace').getByRole('button',{name:'Recolher animações de menu',exact:true}).click();
 assert.equal(await p.locator('.animation-property-track').count(),4,'RGBA remains visible while menu channels collapse');
 await p.getByRole('button',{name:'menu resumo 1.000',exact:true}).click();
 assert.equal(await p.evaluate(()=>window.studioTest.playback.time),1);
 assert.equal(await p.evaluate(()=>window.studioTest.animationTools.target.runtimeName),'menu');
 await p.locator('#animation-workspace').getByRole('button',{name:'Expandir animações de menu',exact:true}).click();
 assert.equal(await p.locator('.animation-property-track').count(),7);
 assert.deepEqual(await p.evaluate(()=>({text:window.studioTest.getDocument().text,revision:window.studioTest.getDocument().revision})),original);
 const search=p.getByRole('searchbox',{name:'Buscar animação ou controle',exact:true});await search.fill('TINT');assert.equal(await p.locator('.animation-list-entry:visible').count(),1);
 await search.fill('menú');assert.equal(await p.locator('.animation-list-entry:visible').count(),2);await search.fill('');
 await p.screenshot({path:'artifacts/v08-animation-groups.png'});
 await p.evaluate(()=>{const t=window.studioTest;t.animationTools.close();const data={namespace:'many',main:{type:'image',texture:'textures/ui/white',size:[100,100],anims:[]}};for(let i=0;i<90;i++){data['track_'+i]={anim_type:'alpha',duration:1,from:.2,to:.8};data.main.anims.push('@many.track_'+i);}t.addDocument({name:'many.json',text:JSON.stringify(data)});t.animationTools.open(t.getScene().items.find(n=>n.runtimeName==='main'));const a=t.animationTools;a.viewport.scrollTop=a.viewport.scrollHeight;a.renderTracks();});
 await p.waitForFunction(()=>[...document.querySelectorAll('.animation-group-title')].some(n=>n.textContent.includes('track_89')));
 assert.equal(await p.evaluate(()=>window.studioTest.animationTools.tracks.size),90);
 console.log('PASS control groups: menu offset/alpha and title RGBA, collapse/expand without JSON edits, collapsed timing summary navigation, scroll reaches track 90 through virtualization.');
}finally{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
