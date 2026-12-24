import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {Worker} from 'node:worker_threads';
const require=createRequire(import.meta.url),{readBrarchive,readBrarchiveIndex,readBrarchiveEntry}=require('../brarchive.cjs');
function archive(entries){const base=16+entries.length*256,bytes=Buffer.alloc(base+entries.reduce((sum,[,data])=>sum+data.length,0));bytes.writeBigUInt64LE(0x267052a0b125277dn);bytes.writeUInt32LE(entries.length,8);bytes.writeUInt32LE(1,12);let offset=0;entries.forEach(([name,data],i)=>{const o=16+i*256;bytes[o]=Buffer.byteLength(name);bytes.write(name,o+1);bytes.writeUInt32LE(offset,o+248);bytes.writeUInt32LE(data.length,o+252);data.copy(bytes,base+offset);offset+=data.length;});return bytes;}
test('brarchive reader preserves resource bytes, stubs and shared content ranges',()=>{
 const bytes=archive([['one.json',Buffer.from('{"a":1}')],['stub.json',Buffer.alloc(0)],['two.json',Buffer.from('{"b":2}')]]);const before=Buffer.from(bytes);let rows=readBrarchive(bytes);assert.equal(rows[0].bytes.toString(),'{"a":1}');assert.equal(rows[1].stub,true);assert.deepEqual(bytes,before);
 bytes.writeUInt32LE(0,16+2*256+248);rows=readBrarchive(bytes);assert.equal(rows[2].bytes.toString(),rows[0].bytes.toString());
});
test('brarchive rejects unsupported headers, truncated indexes, unsafe names, duplicates and invalid ranges',()=>{
 const good=archive([['a.json',Buffer.from('{}')]]);
 for(const size of [0,15,good.length-1])assert.throws(()=>readBrarchive(good.subarray(0,size)));
 const badVersion=Buffer.from(good);badVersion.writeUInt32LE(2,12);assert.throws(()=>readBrarchive(badVersion),/não suportado/);
 const badOffset=Buffer.from(good);badOffset.writeUInt32LE(0xffffffff,16+248);assert.throws(()=>readBrarchive(badOffset),/fora/);
 for(const name of ['../a.json','/a.json','C:/a.json','a\0.json'])assert.throws(()=>readBrarchive(archive([[name,Buffer.from('{}')]])),/inválido/);
 assert.throws(()=>readBrarchive(archive([['a.json',Buffer.from('{}')],['A.json',Buffer.from('{}')]])),/duplicado/);
 const badUtf=Buffer.from(good);badUtf[17]=255;assert.throws(()=>readBrarchive(badUtf),/UTF-8/);
});
test('large archive index and selected resource are read without buffering the whole container',async()=>{
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-brarchive-stream-')),file=path.join(temp,'large.brarchive');
 try{await fs.writeFile(file,archive([['one.json',Buffer.from('{"small":true}')],['stub.json',Buffer.alloc(0)]]));await fs.truncate(file,128*1048576);
  const entries=await readBrarchiveIndex(file);assert.equal(entries.length,2);assert.equal(entries[0].bytes,undefined);assert.equal((await readBrarchiveEntry(file,entries[0])).toString(),'{"small":true}');assert.equal(entries[1].stub,true);
  await assert.rejects(readBrarchiveEntry(file,{offset:16,size:65*1048576}),/limites/);await fs.truncate(file,20);await assert.rejects(readBrarchiveIndex(file),/truncado/);
 }finally{await fs.rm(temp,{recursive:true,force:true});}
});
test('vanilla worker imports an archive-only local pack into a separate library without touching its source',async()=>{
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-brarchive-')),source=path.join(temp,'pack'),destination=path.join(temp,'library');let worker;
 try{await fs.mkdir(path.join(source,'__brarchive'),{recursive:true});await fs.mkdir(destination);const bytes=archive([['common.json',Buffer.from('{"namespace":"common","panel":{"type":"panel"}}')],['stub.json',Buffer.alloc(0)]]),file=path.join(source,'__brarchive/ui.brarchive');await fs.writeFile(file,bytes);
  worker=new Worker(new URL('../vanilla-worker.cjs',import.meta.url),{workerData:{source,destination,id:'test',kind:'folder',label:'Local test'}});
  const result=await new Promise((resolve,reject)=>{worker.on('error',reject);worker.on('message',message=>{if(message.phase==='completed')resolve(message);else if(message.phase==='failed')reject(Error(message.error));});worker.on('exit',code=>{if(code)reject(Error('Worker exit '+code));});});
  assert.equal(result.metadata.ui,1);assert.equal(await fs.readFile(path.join(destination,'ui/common.json'),'utf8'),'{"namespace":"common","panel":{"type":"panel"}}');assert.deepEqual(await fs.readFile(file),bytes);await assert.rejects(fs.access(path.join(destination,'ui/stub.json')));
 }finally{await worker?.terminate();await fs.rm(temp,{recursive:true,force:true});}
});
test('local import deduplicates identical archive/file resources and refuses conflicting bytes',async()=>{
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-brarchive-duplicates-'));let worker;
 try{for(const conflict of [false,true]){
  const source=path.join(temp,'pack-'+conflict),destination=path.join(temp,'library-'+conflict),text='{"namespace":"same"}';await fs.mkdir(path.join(source,'__brarchive'),{recursive:true});await fs.mkdir(path.join(source,'ui'));await fs.mkdir(destination);await fs.writeFile(path.join(source,'__brarchive/ui.brarchive'),archive([['same.json',Buffer.from(text)]]));await fs.writeFile(path.join(source,'ui/same.json'),conflict?'different':text);
  worker=new Worker(new URL('../vanilla-worker.cjs',import.meta.url),{workerData:{source,destination,id:'test',kind:'folder',label:'Duplicate test'}});
  const result=await new Promise((resolve,reject)=>{worker.on('error',reject);worker.on('message',m=>{if(['completed','failed'].includes(m.phase))resolve(m);});});
  if(conflict){assert.equal(result.phase,'failed');assert.match(result.error,/Recursos diferentes/);assert([text,'different'].includes(await fs.readFile(path.join(destination,'ui/same.json'),'utf8')));}else{assert.equal(result.phase,'completed');assert.equal(result.metadata.files.length,1);assert.equal(result.metadata.duplicates,1);}
  assert.equal(await fs.readFile(path.join(source,'ui/same.json'),'utf8'),conflict?'different':text);await worker.terminate();worker=null;
 }}finally{await worker?.terminate();await fs.rm(temp,{recursive:true,force:true});}
});
