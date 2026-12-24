import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-worker-overlay-')),base={namespace:'unknown_namespace',template:{type:'screen',size:[200,100]},'entry@unknown_namespace.template':{controls:[{body:{type:'panel',controls:[{title:{type:'label',text:'base'}}]}}]}},patch={'entry/body/title':{text:'custom',future_property:{kept:true}}};
for(const [folder,data]of [['base',base],['patch',patch]]){const root=path.join(temp,folder);await fs.mkdir(path.join(root,'ui'),{recursive:true});await fs.writeFile(path.join(root,'ui/arbitrary.json'),JSON.stringify(data));await fs.writeFile(path.join(root,'manifest.json'),JSON.stringify({format_version:2,header:{name:folder,description:folder,uuid:folder==='base'?'6b8e3cff-d9ca-44f4-86a5-21dd9ef3be41':'74c53014-aeec-45cd-8983-6a3eae88de22',version:[1,0,0]},modules:[{type:'resources',uuid:folder==='base'?'52b1a442-da26-421a-95b8-b96077aca186':'5b92ec6a-15d1-4666-bc0e-00605d302684',version:[1,0,0]}]}));}
const app=await launchTestApp({temp:path.join(temp,'user'),env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});
 await app.app.evaluate(({dialog},file)=>dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]}),path.join(temp,'base/ui/arbitrary.json'));
 await p.evaluate(async()=>{const [file]=await window.studio.open(),source=await window.studio.context(file.path);source.role='extra';await window.studioTest.openFolder(source);});
 await app.app.evaluate(({dialog},file)=>dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]}),path.join(temp,'patch/ui/arbitrary.json'));
 await p.evaluate(async()=>{const [file]=await window.studio.open(),t=window.studioTest;await t.openFolder(await window.studio.context(file.path));await t.prepareOpen(async()=>t.addDocument(file));});
 const result=await p.evaluate(async()=>{
  const t=window.studioTest,d=t.getDocument(),data=d.data,base=t.assets.documents.find(d=>d.namespace==='unknown_namespace'&&d.template),original=d.text;
  const before=t.getScene().items.find(n=>n.runtimeName==='title')?.value.text;
  await t.preparationWorker.init([data,base],t.assets);const args={document:0,root:'entry@unknown_namespace.template',width:480,height:270,globals:{},options:{retainStates:true},inventory:new Map()};
  const plain=await t.preparationWorker.layout(args),edited=await t.preparationWorker.layout({...args,text:original,patches:[{path:['entry/body/title','text'],value:'edited in worker'}]});
  return{before,plain:plain.scene.items.find(n=>n.runtimeName==='title')?.value.text,edited:edited.scene.items.find(n=>n.runtimeName==='title')?.value.text,text:d.text,serialized:JSON.stringify(data),worker:t.preparation.worker,namespace:data.namespace,descriptor:Object.getOwnPropertyDescriptor(data,'namespace'),source:t.assets.documentSources.get(base)?.relative,roots:[...document.querySelector('#root').options].map(o=>o.value),plainCount:plain.scene.items.length,warnings:plain.scene.warnings};
 });
 console.log(JSON.stringify(result));assert.equal(result.before,'custom');assert.equal(result.plain,'custom');assert.equal(result.edited,'edited in worker');assert.equal(result.text,JSON.stringify(patch));assert.equal(result.serialized,JSON.stringify(patch));assert.equal(result.worker,true);
 console.log('PASS unknown namespace-less overlay: prepared opening and worker transient patches retain inferred namespace, base root, path override and source JSON');
}finally{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
