// BLD-09: trocar file:// pelo protocolo próprio muda a origem, e o Chromium guarda localStorage e IndexedDB
// por origem. Quem já usava o aplicativo não pode perder preferências, rascunhos nem o histórico de desfazer.
import {_electron} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {repositoryRoot} from './environment.js';

const temp=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'bui-storage-migration-')));
const profile=path.join(temp,'perfil');
const marker=path.join(profile,'renderer-storage-origin.json');
const baseEnv={...process.env};delete baseEnv.ELECTRON_RUN_AS_NODE;delete baseEnv.STUDIO_TEST;
const document=path.join(temp,'doc.json').replaceAll('\\','/');
const close=async app=>{
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(window=>window.destroy())).catch(()=>{});
 await app.close().catch(()=>{});
};

async function writeOldStorage(values,history=[]){
 const env={...baseEnv,STUDIO_TEST_PAGE:path.join(repositoryRoot,'dist/storage-bridge.html')};
 const app=await _electron.launch({args:[path.join(repositoryRoot,'test/fixtures/file-origin-main.cjs'),'--user-data-dir='+profile],env,cwd:repositoryRoot,timeout:60000});
 try{
  const p=await app.firstWindow();
  await p.waitForFunction(()=>document.readyState==='complete');
  assert.equal(await p.evaluate(()=>location.protocol),'file:');
  await p.evaluate(async({values,history})=>{
   for(const [key,value] of Object.entries(values))localStorage.setItem(key,value);
   if(!history.length)return;
   const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('bedrock-ui-document-history',1);r.onupgradeneeded=()=>r.result.createObjectStore('documents');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
   await new Promise((resolve,reject)=>{const tx=db.transaction('documents','readwrite');for(const [key,value] of history)tx.objectStore('documents').put(value,key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
   db.close();
  },{values,history});
  await app.evaluate(({session})=>session.defaultSession.flushStorageData());
 }finally{await close(app);}
}

async function openApp(run){
 const app=await _electron.launch({args:['.','--user-data-dir='+profile],env:{...baseEnv,STUDIO_TEST:'1'},cwd:repositoryRoot,timeout:60000});
 try{
  const p=await app.firstWindow();
  await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
  await run(p,app);
 }finally{await close(app);}
}
const localValue=(p,key)=>p.evaluate(key=>localStorage.getItem(key),key);
// Abre o banco do histórico e devolve o que a função fez com ele.
const withHistory=(p,action,value)=>p.evaluate(([action,value])=>new Promise((resolve,reject)=>{
 const r=indexedDB.open('bedrock-ui-document-history',1);
 r.onerror=()=>reject(r.error);
 r.onsuccess=()=>{
  const tx=r.result.transaction('documents','readwrite'),store=tx.objectStore('documents');
  const q=action==='put'?store.put(value.record,value.key):store.get(value);
  tx.oncomplete=()=>{r.result.close();resolve(q.result);};
  tx.onerror=()=>reject(tx.error);
 };
}),[action,value]);

try{
 const record={version:1,path:document,changes:[[0,0,'antes'],[0,5,'depois']],index:1,updated:1};
 // Mais de um lote: a cópia não depende de caber tudo em uma chamada.
 const large=Array.from({length:6},(_,index)=>['grande-'+index,{version:1,path:'grande-'+index,changes:[[0,0,'x'.repeat(3*1024*1024)]],index:0,updated:index}]);
 await writeOldStorage({
  'bedrock-settings-v2':JSON.stringify({language:'en'}),
  'bedrock-onboarding-v1':JSON.stringify({dismissed:true}),
  'bedrock-ui-recovery':JSON.stringify([{name:'rascunho.json',text:'{}'}]),
 },[[document,record],...large]);

 await openApp(async p=>{
  assert.equal(await p.evaluate(()=>location.protocol),'bedrock-ui:');
  assert.deepEqual(JSON.parse(await localValue(p,'bedrock-onboarding-v1')),{dismissed:true});
  // O rascunho antigo atravessa até o endereço novo e daí vai para os rascunhos em disco, onde é oferecido.
  const drafts=p.locator('dialog.recovery-dialog');
  await drafts.waitFor({timeout:30000});
  assert.match(await drafts.textContent(),/rascunho\.json/);
  assert.equal(await localValue(p,'bedrock-ui-recovery'),null,'a chave antiga só sai depois de chegar ao disco');
  assert.equal(await p.locator('#save').textContent(),'Save','a preferência de idioma chegou até a interface');

  // O histórico antigo volta na hora de abrir o documento, pelo caminho normal do aplicativo.
  const undone=await p.evaluate(async file=>{
   const t=window.studioTest;t.addDocument({name:'doc.json',path:file,text:'depois'});
   await t.getDocument().historyReady;
   t.getDocument().undo();
   return t.getDocument().text;
  },document);
  assert.equal(undone,'antes');
  assert.equal(await p.evaluate(()=>new Promise((resolve,reject)=>{const r=indexedDB.open('bedrock-ui-document-history',1);r.onsuccess=()=>{const q=r.result.transaction('documents').objectStore('documents').count();q.onsuccess=()=>{r.result.close();resolve(q.result);};q.onerror=()=>reject(q.error);};r.onerror=()=>reject(r.error);})),large.length+1);

  await p.evaluate(()=>localStorage.setItem('bedrock-onboarding-v1',JSON.stringify({dismissed:false})));
  await withHistory(p,'put',{key:document,record:{...record,updated:2}});
  await p.waitForTimeout(300);
 });
 assert.deepEqual(JSON.parse(await fs.readFile(marker,'utf8')),{from:'file://'});

 // A cópia vale uma vez: dado antigo escrito depois não aparece.
 await writeOldStorage({'bedrock-tardio':'1'},[['tardio',{...record,path:'tardio'}]]);
 await openApp(async p=>{
  assert.equal(await localValue(p,'bedrock-tardio'),null,'o marcador evita copiar de novo');
  assert.deepEqual(JSON.parse(await localValue(p,'bedrock-onboarding-v1')),{dismissed:false});
 });

 // Cópia que parou no meio recomeça sem pisar no que a pessoa já mudou no endereço novo.
 await fs.rm(marker);
 await openApp(async p=>{
  assert.equal(await localValue(p,'bedrock-tardio'),'1');
  assert.deepEqual(JSON.parse(await localValue(p,'bedrock-onboarding-v1')),{dismissed:false},'o valor novo vence');
  assert.equal((await withHistory(p,'get',document)).updated,2,'o histórico novo vence');
  assert.equal((await withHistory(p,'get','tardio'))?.path,'tardio','chave repetida não pode derrubar o resto da cópia');
 });
 console.log('storage-migration-ui ok');
}finally{
 await fs.rm(temp,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
}
