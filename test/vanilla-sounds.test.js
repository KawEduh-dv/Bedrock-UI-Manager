// BLD-08: o som vem da instalação do jogo, procurada só no primeiro pedido. Sem o jogo não há erro: a
// prévia fica em silêncio.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {createVanillaSounds}=require('../vanilla-sounds.cjs');

async function workspace(t,definitions={sound_definitions:{'random.click':{sounds:['sounds/random/click']}}}){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'bui-sounds-'));
 t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const samples=path.join(root,'samples');
 await fs.mkdir(path.join(samples,'sounds'),{recursive:true});
 if(definitions)await fs.writeFile(path.join(samples,'sounds/sound_definitions.json'),JSON.stringify(definitions));
 const script=path.join(root,'decode.ps1');await fs.writeFile(script,'# decodificador');
 return {root,options:{samples,userData:path.join(root,'perfil'),script}};
}

test('sem o jogo instalado o som é null, sem erro, e a procura não se repete',async t=>{
 const {options}=await workspace(t),calls=[];
 const sound=createVanillaSounds({run:async(file,args)=>{calls.push(args);return {stdout:'\r\n'};}});
 assert.equal(await sound('random.click',options),null);
 assert.equal(await sound('random.click',options),null);
 assert.equal(calls.length,1);
 assert.match(calls[0].join(' '),/Get-AppxPackage/);
});

test('PowerShell ausente conta como jogo ausente',async t=>{
 const {options}=await workspace(t);
 const sound=createVanillaSounds({run:async()=>{throw Object.assign(Error('spawn powershell.exe ENOENT'),{code:'ENOENT'});}});
 assert.equal(await sound('random.click',options),null);
});

test('base sem definições de som dá null em vez de ENOENT e nem procura o jogo',async t=>{
 const {options}=await workspace(t,null);let calls=0;
 const sound=createVanillaSounds({run:async()=>{calls++;return {stdout:''};}});
 assert.equal(await sound('random.click',options),null);
 assert.equal(calls,0);
});

test('com o jogo, decodifica uma vez e guarda o resultado',async t=>{
 const {root,options}=await workspace(t),game=path.join(root,'jogo'),calls=[];
 const source=path.join(game,'data/resource_packs/vanilla/sounds/random/click.fsb');
 await fs.mkdir(path.dirname(source),{recursive:true});await fs.writeFile(source,'');
 const sound=createVanillaSounds({run:async(file,args)=>{
  calls.push(args);
  if(!args.includes('-File'))return {stdout:game+'\r\n'};
  await fs.writeFile(args[args.indexOf('-Destination')+1],'RIFF');
  return {stdout:''};
 }});
 const first=await sound('random.click',options),second=await sound('random.click',options);
 assert.equal(first.source,source);
 assert.equal(first.data,'data:audio/wav;base64,'+Buffer.from('RIFF').toString('base64'));
 assert.equal(second,first);
 assert.equal(calls.length,2);
});

test('evento sem recurso conhecido e nome inválido continuam sendo erro',async t=>{
 const {options}=await workspace(t);
 const sound=createVanillaSounds({run:async()=>({stdout:''})});
 await assert.rejects(sound('nao.existe',options),/sem recurso conhecido/);
 await assert.rejects(sound('../fora',options),/inválido/);
});
