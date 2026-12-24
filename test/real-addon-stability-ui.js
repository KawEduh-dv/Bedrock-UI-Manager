import {requireAddon,addonPath,requireVanillaBase} from './environment.js';
requireAddon('BR_RP.zip');requireAddon('Bedrock Ui+ Beta V0.5.zip');
import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
await requireVanillaBase();
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-real-stability-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}}),metrics=[];
try{
 const p=await app.firstWindow();p.setDefaultTimeout(120000);await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.show();w.webContents.setBackgroundThrottling(false);});
 for(const archive of ['BR_RP.zip','Bedrock Ui+ Beta V0.5.zip']){
  const original=addonPath(archive),copy=path.join(temp,archive),digest=async file=>createHash('sha256').update(await fs.readFile(file)).digest('hex'),before=await digest(original);await fs.copyFile(original,copy);
  console.log('IMPORT',archive);await app.app.evaluate(({dialog},file)=>dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]}),copy);await p.locator('#studio-menu-file>summary').click();await p.locator('[data-command-for="archive"]').click();await p.waitForFunction(()=>!document.getElementById('archive').disabled);console.log('IMPORTED',archive);
  const entries=await p.evaluate(()=>{const t=window.studioTest;return ['ui/inventory_screen.json','ui/how_to_play_screen.json'].map(relative=>t.assets.files.find(f=>f.relative===relative)).filter(Boolean).map(f=>({relative:f.relative,path:f.path}));});
  assert(entries.some(entry=>entry.relative==='ui/inventory_screen.json'));
  for(const entry of entries){
   console.log('OPEN',entry.relative);await p.evaluate(async file=>{const t=window.studioTest;await t.prepareOpen(async()=>t.addDocument(await window.studio.read(file)));await document.fonts.ready;t.playback.running=false;},entry.path);console.log('OPENED',entry.relative);
   const originalText=await p.evaluate(()=>window.studioTest.getDocument().text);
   for(const inGame of [false,true]){
    console.log('STATE',entry.relative,inGame);const result=await p.evaluate(async inGame=>{
     const t=window.studioTest;await t.setInGame(inGame);t.playback.running=false;t.draw();const geometry=()=>JSON.stringify(t.getScene().items.map(n=>[n.key,n.x,n.y,n.w,n.h,n.layer,n.value.text,n.value.texture]));const first=geometry(),timings=[];
     for(let i=0;i<12;i++){const start=performance.now();t.draw();timings.push(performance.now()-start);if(geometry()!==first)throw Error('Geometry changed between paused redraws at frame '+i);}
     return{inGame,root:t.getDocument().root,items:t.getScene().items.length,drawMs:timings,unresolved:t.getScene().warnings?.length||0,text:t.getDocument().text};
    },inGame);
    assert(result.items>0);assert.equal(result.text,originalText);delete result.text;metrics.push({archive,entry:entry.relative,...result});
   }
   await p.evaluate(()=>window.studioTest.setInGame(false));await p.locator('#fit').click();await p.screenshot({path:'artifacts/v08-stability-'+archive.replace(/[^a-z0-9]/gi,'-')+'-'+path.basename(entry.relative)+'.png'});
  }
  assert.equal(await digest(original),before);assert.equal(await digest(copy),before);
 }
 await fs.writeFile('artifacts/v08-'+(process.env.STUDIO_MEASUREMENT_LABEL||'real-addon-stability')+'-metrics.json',JSON.stringify({scope:'Paused redraw stability in source Electron; does not prove Minecraft fidelity, initial-open latency or all dynamic states.',metrics},null,2));
 console.log('PASS real pack temporary archive copies: inventory/available How to Play, normal/In Game, 12 paused redraws per case, geometry/text stable, source JSON and original archive hashes unchanged; measured frame samples recorded');
}catch(error){const p=await app.firstWindow();await p.screenshot({path:'artifacts/v08-real-addon-stability-failure.png',timeout:5000}).catch(()=>{});throw error;}finally{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
