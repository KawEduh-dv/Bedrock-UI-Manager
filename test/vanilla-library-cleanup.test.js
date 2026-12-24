// BLD-17: biblioteca antiga pode ser excluída, e instalação interrompida não fica ocupando o disco para sempre.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {VanillaLibrary}=require('../vanilla-library.cjs');
const id=number=>'library-'+String(number).padStart(8,'0')+'-0000-4000-8000-000000000000';

async function fixture(t){
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'studio-library-'));
 t.after(()=>fs.rm(directory,{recursive:true,force:true}));
 const library=new VanillaLibrary(directory);
 const installed=async number=>{
  const root=path.join(directory,id(number));
  await fs.mkdir(path.join(root,'ui'),{recursive:true});
  await fs.writeFile(path.join(root,'ui/a.json'),'{}');
  await fs.writeFile(path.join(root,'library-index.json'),JSON.stringify({id:id(number),label:'Versão '+number,bytes:2048,files:[{relative:'ui/a.json'}]}));
  return root;
 };
 const interrupted=async(number,age=0)=>{
  const root=path.join(directory,id(number));
  await fs.mkdir(path.join(root,'ui'),{recursive:true});
  await fs.writeFile(path.join(root,'ui/parcial.json'),'{}');
  if(age){const when=new Date(Date.now()-age);await fs.utimes(root,when,when);}
  return root;
 };
 return {directory,library,installed,interrupted};
}
const exists=file=>fs.stat(file).then(()=>true,()=>false);

test('excluir apaga só a biblioteca pedida',async t=>{
 const {library,installed}=await fixture(t),old=await installed(1),current=await installed(2);
 assert.deepEqual((await library.list()).map(row=>row.id).sort(),[id(1),id(2)]);
 assert.equal(await library.remove(id(1)),old);
 assert.equal(await exists(old),false);
 assert.equal(await exists(current),true);
 assert.deepEqual((await library.list()).map(row=>row.id),[id(2)]);
});

test('o id não pode sair da pasta de bibliotecas',async t=>{
 const {library,directory}=await fixture(t);
 const outside=path.join(path.dirname(directory),path.basename(directory)+'-fora');
 await fs.mkdir(outside);t.after(()=>fs.rm(outside,{recursive:true,force:true}));
 for(const value of ['../'+path.basename(outside),'library-x/../..','',undefined,'C:\\Windows'])
  await assert.rejects(library.remove(value),/Biblioteca inválida/);
 assert.equal(await exists(outside),true);
});

test('biblioteca em instalação não pode ser excluída',async t=>{
 const {library,interrupted}=await fixture(t),root=await interrupted(3);
 library.worker={};library.state={phase:'copiando',id:id(3)};
 await assert.rejects(library.remove(id(3)),/ainda está sendo instalada/);
 assert.equal(await exists(root),true);
});

test('instalação interrompida sai, a concluída e a recente ficam',async t=>{
 const {library,installed,interrupted}=await fixture(t),day=24*3600000;
 const done=await installed(4),old=await interrupted(5,2*day),recent=await interrupted(6);
 assert.deepEqual(await library.cleanInterrupted(),[old]);
 assert.equal(await exists(old),false);
 assert.equal(await exists(done),true);
 assert.equal(await exists(recent),true,'pode ser outra janela instalando agora');
});

test('a limpeza não toca na instalação em andamento nem em pasta que não é biblioteca',async t=>{
 const {library,directory,interrupted}=await fixture(t),day=24*3600000;
 const running=await interrupted(7,2*day),other=path.join(directory,'outra-coisa');
 await fs.mkdir(other);
 const when=new Date(Date.now()-2*day);await fs.utimes(other,when,when);
 library.worker={};library.state={phase:'copiando',id:id(7)};
 assert.deepEqual(await library.cleanInterrupted(),[]);
 assert.equal(await exists(running),true);
 assert.equal(await exists(other),true);
});

test('erro passageiro ao ler o índice não apaga uma biblioteca instalada',async t=>{
 const {library,installed}=await fixture(t),root=await installed(9);
 // Índice que existe e não pôde ser lido, como arquivo preso pelo antivírus: aqui, uma pasta no lugar dele.
 await fs.rm(path.join(root,'library-index.json'));
 await fs.mkdir(path.join(root,'library-index.json'));
 const when=new Date(Date.now()-48*3600000);await fs.utimes(root,when,when);
 assert.deepEqual(await library.cleanInterrupted(),[]);
 assert.equal(await exists(path.join(root,'ui/a.json')),true);
});

test('índice danificado conta como instalação que não terminou',async t=>{
 const {library,interrupted}=await fixture(t),root=await interrupted(8);
 await fs.writeFile(path.join(root,'library-index.json'),'{"id":');
 const when=new Date(Date.now()-48*3600000);await fs.utimes(root,when,when);
 assert.deepEqual(await library.cleanInterrupted(),[root]);
});

test('sem pasta de bibliotecas, nada acontece',async t=>{
 const {directory}=await fixture(t);
 assert.deepEqual(await new VanillaLibrary(path.join(directory,'nao-existe')).cleanInterrupted(),[]);
});
