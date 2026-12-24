// BLD-09: a cópia dos dados da origem antiga roda uma vez e não custa nada em perfil novo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {hasOldStorage,marker,migrateRendererStorage,pageWriteHistory}=require('../renderer-storage-migration.cjs');

async function profile(t,files=[]){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'bui-migration-'));
 t.after(()=>fs.rm(root,{recursive:true,force:true}));
 for(const file of files){
  await fs.mkdir(path.dirname(path.join(root,file)),{recursive:true});
  await fs.writeFile(path.join(root,file),'x');
 }
 return root;
}
// Página de mentira: responde às leituras e guarda o que recebeu para escrever.
function fakeContents({local={},batches=[{rows:[],done:true}],failOn}={}){
 const log=[];let read=0;
 return {log,contents:{
  loadURL:async address=>{log.push('abrir '+address);if(failOn===address)throw Error('falhou');},
  executeJavaScript:async source=>{
   if(source.startsWith('(function pageReadLocal'))return local;
   if(source.startsWith('(async function pageReadHistory')){const after=JSON.parse(source.slice(source.lastIndexOf('},')+2,source.lastIndexOf(',')));log.push('ler depois de '+after);return batches[read++];}
   log.push(source.startsWith('(function pageWriteLocal')?'escrever local':'escrever histórico');
  },
 }};
}
const session={flushStorageData(){this.flushed=true;}};
const options=(userData,contents)=>({contents,session,userData,oldPage:'file:///velha.html',newPage:'bedrock-ui://app/nova.html'});

test('perfil novo não abre página nenhuma e fica marcado',async t=>{
 const userData=await profile(t),{contents,log}=fakeContents();
 assert.equal(await migrateRendererStorage(options(userData,contents)),false);
 assert.deepEqual(log,[]);
 await fs.stat(path.join(userData,marker));
});

test('hasOldStorage olha o localStorage e o IndexedDB de file://',async t=>{
 assert.equal(await hasOldStorage(await profile(t)),false);
 assert.equal(await hasOldStorage(await profile(t,['Local Storage/leveldb/000003.log'])),true);
 assert.equal(await hasOldStorage(await profile(t,['IndexedDB/file__0.indexeddb.leveldb/CURRENT'])),true);
 assert.equal(await hasOldStorage(await profile(t,['IndexedDB/https_exemplo_0.indexeddb.leveldb/CURRENT'])),false);
});

test('lê tudo na origem antiga, em lotes, e escreve tudo na nova antes de marcar',async t=>{
 const userData=await profile(t,['Local Storage/leveldb/000003.log']);
 const {contents,log}=fakeContents({local:{a:'1'},batches:[{rows:[['k1',{}]],done:false},{rows:[['k2',{}]],done:true}]});
 assert.equal(await migrateRendererStorage(options(userData,contents)),true);
 assert.deepEqual(log,['abrir file:///velha.html','ler depois de null','ler depois de k1','abrir bedrock-ui://app/nova.html','escrever local','escrever histórico','escrever histórico']);
 assert.equal(session.flushed,true,'grava em disco antes de marcar');
 await fs.stat(path.join(userData,marker));
});

test('com o marcador, nem abre a página antiga',async t=>{
 const userData=await profile(t,['Local Storage/leveldb/000003.log',marker]);
 const {contents,log}=fakeContents();
 assert.equal(await migrateRendererStorage(options(userData,contents)),false);
 assert.deepEqual(log,[]);
});

// IndexedDB mínimo com a ordem de eventos da especificação: o erro da linha sobe até a transação, que só
// aborta se ninguém cancelou. Em onerror, transaction.error ainda é null.
function fakeIndexedDB(failure){
 const rows=[],transaction={error:null,objectStore:()=>({add(value,key){
  const request={};
  rows.push({request,key,value});
  return request;
 }})};
 const run=()=>{
  let aborted=false;
  for(const row of rows){
   const event={target:{error:failure(row.key)},preventDefault(){this.prevented=true;},stopPropagation(){this.stopped=true;}};
   if(!event.target.error)continue;
   row.request.onerror?.(event);
   if(!event.stopped)transaction.onerror?.(event);
   if(!event.prevented)aborted=event.target.error;
  }
  if(aborted){transaction.error=aborted;transaction.onabort?.();}
  else transaction.oncomplete?.();
 };
 return {open(){
  const request={result:{close(){},transaction(){queueMicrotask(run);return transaction;}}};
  queueMicrotask(()=>request.onsuccess());
  return request;
 }};
}
const history={database:'d',store:'s'},rows=[['a',{}],['b',{}]];
async function writeWith(t,failure){
 t.after(()=>{delete globalThis.indexedDB;});
 globalThis.indexedDB=fakeIndexedDB(failure);
 return pageWriteHistory(history,rows);
}

test('chave que já existe no endereço novo fica como está e não derruba a cópia',async t=>{
 await writeWith(t,key=>key==='a'?{name:'ConstraintError'}:null);
});

test('falha de verdade ao gravar rejeita com Error, porque rejeitar com null passa por sucesso',async t=>{
 await assert.rejects(writeWith(t,()=>({name:'UnknownError',message:'disco cheio'})),error=>error instanceof Error&&/disco cheio/.test(error.message));
});

test('falha no meio não marca: a cópia recomeça na próxima abertura',async t=>{
 const userData=await profile(t,['Local Storage/leveldb/000003.log']);
 const {contents}=fakeContents({failOn:'bedrock-ui://app/nova.html'});
 await assert.rejects(migrateRendererStorage(options(userData,contents)),/falhou/);
 await assert.rejects(fs.stat(path.join(userData,marker)),{code:'ENOENT'});
});
