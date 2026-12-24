import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-linked-project-'));
const rp=path.join(temp,'development_resource_packs/MenuRP'),bp=path.join(temp,'development_behavior_packs/MenuBP');
const ids=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
await fs.mkdir(path.join(rp,'ui'),{recursive:true});await fs.mkdir(path.join(bp,'scripts'),{recursive:true});
await fs.writeFile(path.join(rp,'manifest.json'),JSON.stringify({header:{name:'Menu RP',uuid:ids[0],version:[1,0,0]},modules:[{type:'resources'}],dependencies:[{uuid:ids[1],version:[1,0,0]}]}));
await fs.writeFile(path.join(bp,'manifest.json'),JSON.stringify({header:{name:'Menu BP',uuid:ids[1],version:'1.0.0'},modules:[{type:'script',entry:'scripts/main.js'}]}));
await fs.writeFile(path.join(rp,'ui/menu.json'),JSON.stringify({namespace:'menu',main:{type:'panel'}}));
const script='throw new Error("An add-on script must not execute during discovery");';
await fs.writeFile(path.join(bp,'scripts/main.js'),script);
const app=await launchTestApp({temp:path.join(temp,'profile'),env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});
 await app.show();
 await app.app.evaluate(({dialog},rp)=>dialog.showOpenDialog=async()=>({canceled:false,filePaths:[rp]}),rp);
 const result=await p.evaluate(async()=>{
  const t=window.studioTest,folder=await window.studio.folder();await t.openFolder(folder);
  const bp=await window.studio.behaviorSource({root:folder.packLinks.links[0].root});
  return {links:folder.packLinks.links,files:bp.files};
 });
 assert.equal(result.links.length,1);assert.equal(result.links[0].association,'rp-dependency-uuid');
 assert.equal(result.files.find(f=>f.name==='scripts/main.js').text,script);
 await p.locator('#studio-menu-resources>summary').click();
 await p.locator('[data-command-for=resources]').click();
 await p.getByText('RP ↔ BP · 1',{exact:true}).click();
 assert(await p.getByText('Menu BP · '+ids[1]+' · 1.0.0',{exact:true}).isVisible());
 assert.equal(await p.title(),'Bedrock UI Manager');
 const identity=await app.app.evaluate(({app})=>app.getName());assert.equal(identity,'bedrock-ui-studio');
 await p.screenshot({path:'artifacts/v08-r66-linked-project.png'});
 console.log('PASS Manager folder → UUID-linked BP → static read → resource panel; public title Manager, legacy internal identity preserved.');
}finally{
 await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});
}
