import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {unzipSync} from 'fflate';
import {addonPath,skipUnlessAddon} from './environment.js';
const require=createRequire(import.meta.url);
const {describePack,linkPacks,discoverLinkedPacks}=require('../pack-linker.cjs');
const manifest=(uuid,type,dependencies=[],version=[1,0,0])=>({header:{uuid,name:'Same name',version},modules:[{type}],dependencies});
const rp=describePack('RP',manifest('11111111-1111-4111-8111-111111111111','resources',[{uuid:'22222222-2222-4222-8222-222222222222',version:[1,0,0]}]));
test('pack linker requires a UUID link, checks versions and exposes ambiguity',()=>{
 const bp=describePack('BP',manifest('22222222-2222-4222-8222-222222222222','script'));
 assert.equal(linkPacks(rp,[bp]).links[0].association,'rp-dependency-uuid');
 assert.equal(linkPacks(rp,[describePack('Unrelated',manifest('33333333-3333-4333-8333-333333333333','script'))]).links.length,0);
 assert.equal(linkPacks(rp,[describePack('WrongVersion',manifest('22222222-2222-4222-8222-222222222222','script',[],[2,0,0]))]).issues[0].kind,'version');
 assert.equal(linkPacks(rp,[bp,{...bp,root:'copy'}]).links.length,0);
 const reverse=describePack('Reverse',manifest('44444444-4444-4444-8444-444444444444','data',[{uuid:'11111111-1111-4111-8111-111111111111',version:'1.0.0'}],'0.1.0'));
 assert.equal(linkPacks(rp,[reverse]).links[0].association,'bp-dependency-uuid');
});
test('neighbor discovery finds development counterpart manifests without reading or running scripts',async t=>{
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-linker-'));t.after(()=>fs.rm(temp,{recursive:true,force:true}));
 const resource=path.join(temp,'development_resource_packs/RP'),behavior=path.join(temp,'development_behavior_packs/BP');
 for(const [root,data]of [[resource,manifest('11111111-1111-4111-8111-111111111111','resources',[{uuid:'22222222-2222-4222-8222-222222222222',version:'1.0.0'}])],[behavior,manifest('22222222-2222-4222-8222-222222222222','script')]]){
  await fs.mkdir(root,{recursive:true});await fs.writeFile(path.join(root,'manifest.json'),JSON.stringify(data));
 }
 await fs.writeFile(path.join(behavior,'untrusted.js'),'throw new Error("Never run an add-on");');
 const report=await discoverLinkedPacks(resource);
 assert.equal(report.links[0].root,behavior);assert.equal(report.links.length,1);
 assert.equal(report.truncated,false);
});
test('supplied Ore UI packs have no proven UUID relationship to the slash-command BP',{skip:skipUnlessAddon('ore_ui/deathdebug-pack.zip')},async()=>{
 const root=addonPath('ore_ui');
 const names=['deathdebug-pack.zip','doom-rp.mcpack','ore-ui-react-test.mcpack','slash-ui-to-open-doom-bp.mcpack'];
 const packs=[];
 for(const name of names){
  const entries=unzipSync(new Uint8Array(await fs.readFile(path.join(root,name))));
  packs.push(describePack(name,JSON.parse(new TextDecoder().decode(entries['manifest.json']))));
 }
 for(const resource of packs.filter(p=>p.kind==='resource'))assert.equal(linkPacks(resource,packs).links.length,0);
});
