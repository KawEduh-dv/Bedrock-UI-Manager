import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-folder-export-bp-')),pack=path.join(temp,'behavior-pack');
await fs.mkdir(path.join(pack,'ui'),{recursive:true});
await fs.writeFile(path.join(pack,'manifest.json'),JSON.stringify({format_version:2,header:{name:'BP fixture'},modules:[{type:'data',uuid:'f4e9d7bc-a72f-4be1-8e8f-c23265cfad32',version:[1,0,0]}]}));
await fs.writeFile(path.join(pack,'ui','screen.json'),JSON.stringify({namespace:'bp_export_test',main:{type:'panel',size:[100,80]}}));
const app=await launchTestApp({temp:path.join(temp,'profile'),env:{...process.env,STUDIO_TEST:'1'}});
try{
 const page=await app.firstWindow();await page.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 await app.app.evaluate(({dialog},root)=>dialog.showOpenDialog=async()=>({canceled:false,filePaths:[root]}),pack);
 await page.evaluate(async()=>{const t=window.studioTest;await t.openFolder(await window.studio.folder());const file=t.assets.files.find(entry=>entry.relative==='ui/screen.json');t.addDocument(await window.studio.read(file.path));});
 await app.app.evaluate(({dialog})=>{dialog.showOpenDialog=async()=>{globalThis.__destinationPickerCalls=(globalThis.__destinationPickerCalls||0)+1;return{canceled:true,filePaths:[]};};});
 await page.locator('#studio-menu-file>summary').click();await page.locator('[data-command-for="export-folder"]').click();await page.waitForFunction(()=>document.querySelector('#toast')?.textContent.includes('Behavior Packs (BP)'));
 assert.equal(await app.app.evaluate(()=>globalThis.__destinationPickerCalls||0),0,'Rejects BP before showing folder destination picker');assert.equal(await fs.readdir(pack).then(rows=>rows.length),2,'BP source stays unchanged');assert.equal(await fs.readFile(path.join(pack,'manifest.json'),'utf8').then(text=>JSON.parse(text).modules[0].type),'data');assert.deepEqual(await fs.readdir(temp).then(rows=>rows.filter(name=>name.startsWith('screen-'))),[]);
 console.log('PASS File-menu export identifies a Behavior Pack, explains Resource Pack requirement, opens no destination picker and leaves source untouched.');
}finally{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
