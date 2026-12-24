import {requireAttachment,requireVanillaBase} from './environment.js';
const attachment=requireAttachment('1ab1142c-c9bd-4f87-b2c7-5072762d691c/Texto colado.txt'),vanillaRoot=await requireVanillaBase();
import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-container-profile-'));
const source=await fs.readFile(attachment,'utf8');
const samples=path.join(vanillaRoot,'ui/data_driven_container_screen.json');
const app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();
 await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});
 await app.show();
 await app.app.evaluate(({dialog},samples)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[samples.replace(/[\\/]ui[\\/]data_driven_container_screen[.]json$/,'')]});},samples);
 await p.evaluate(async ({source,samples})=>{
  const t=window.studioTest;
  t.settings.set('language','pt-BR');t.settings.set('preload',false);
  await t.openFolder(await window.studio.folder());
  t.addDocument({name:'data_driven_container_screen.json',text:source});
 },{source,samples});
 const dimensions=()=>p.evaluate(()=>{
  const t=window.studioTest,scene=t.getScene();
  const names=['root_panel','panel_top_half','entrada','combustivel','resultado'];
  return names.map(name=>{const n=scene.items.find(n=>n.runtimeName===name);return {name,w:n.w,h:n.h,x:n.x,y:n.y};});
 });
 let rows=await dimensions();
 assert.deepEqual(rows.slice(0,2).map(n=>[n.w,n.h]),[[176,166],[176,78]]);
 assert.deepEqual(rows.slice(2).map(n=>[n.w,n.h]),[[18,18],[18,18],[18,18]]);
 const before=await p.evaluate(()=>({text:window.studioTest.getDocument().text,undo:window.studioTest.getDocument().undoStack.length}));
 await p.getByRole('button',{name:'Simular # / $',exact:true}).click();
 const slots=p.getByRole('spinbutton',{name:'Quantidade de slots do contêiner',exact:true});
 await p.getByText('Contêiner · dados de teste',{exact:true}).click();
 await slots.fill('36');await slots.press('Tab');
 await p.waitForFunction(()=>window.studioTest.getScene().items.find(n=>n.runtimeName==='root_panel')?.h===184);
 rows=await dimensions();assert.deepEqual([rows[0].w,rows[0].h],[176,184]);
 await slots.fill('3');await slots.press('Tab');
 const title=p.getByRole('textbox',{name:'Título do contêiner',exact:true});
 await title.fill('Fornalha Personalizada');await title.press('Tab');
 await p.waitForFunction(()=>window.studioTest.getScene().items.find(n=>n.runtimeName==='root_panel')?.h===166);
 rows=await dimensions();assert.deepEqual([rows[0].w,rows[0].h],[176,166]);
 assert.deepEqual(await p.evaluate(()=>({text:window.studioTest.getDocument().text,undo:window.studioTest.getDocument().undoStack.length})),before);
 await p.screenshot({path:'artifacts/v08-r66-container-context.png'});
 console.log('PASS supplied container + v1.26.70.22 samples: explicit scenario slots 36/3 selects correct root dimensions; 18px slots, simulated title, JSON/Undo preserved.');
}finally{
 await app.close();
 assert.equal(path.dirname(temp),os.tmpdir());
 await fs.rm(temp,{recursive:true,force:true,maxRetries:5});
}
