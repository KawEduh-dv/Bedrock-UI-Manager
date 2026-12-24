import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {zipSync,strToU8} from 'fflate';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';
const {unpack,extractArchive}=createRequire(import.meta.url)('../archive.cjs');
const manifest=type=>strToU8(JSON.stringify({header:{name:type},modules:[{type}]}));
const rp=()=>zipSync({'manifest.json':manifest('resources'),'ui/':new Uint8Array(),'ui/main.json':strToU8('{"namespace":"formats","main":{"type":"panel"}}')});
test('MCPACK and wrapper ZIP roots include explicit directory entries and do not confuse gui with ui',()=>{
 assert.deepEqual(unpack(rp()).roots,['']);assert.deepEqual(unpack(zipSync({'wrapper/manifest.json':manifest('resources'),'wrapper/ui/main.json':strToU8('{}'),'wrapper/subpacks/blue/textures/ui/white.png':new Uint8Array([1])})).roots,['wrapper/']);
 assert.throws(()=>unpack(zipSync({'gui/anything.json':strToU8('{}')})),/pack/);
});
test('MCADDON expands nested MCPACK and ZIP packages, preserving sibling BP files',()=>{
 const bp=zipSync({'manifest.json':manifest('data'),'scripts/main.js':strToU8('throw Error("never run")')}),addon=zipSync({'bundle/RP.mcpack':rp(),'bundle/BP.mcpack':bp}),wrapped=zipSync({'addon.mcaddon':addon});
 const decoded=unpack(wrapped);assert.deepEqual(decoded.roots,['addon.mcaddon.contents/bundle/RP.mcpack.contents/']);assert(decoded.entries['addon.mcaddon.contents/bundle/BP.mcpack.contents/scripts/main.js']);
});

test('BP-only archives are classified for static analysis instead of being mistaken for broken resource packs',()=>{
 const decoded=unpack(zipSync({'BP/manifest.json':manifest('data'),'BP/scripts/main.js':strToU8('player.onScreenDisplay.setTitle("known")')}));assert.deepEqual(decoded.roots,[]);assert.deepEqual(decoded.behaviorRoots,['BP/']);
});
test('nested archives enforce path traversal, collision and recursion limits globally',()=>{
 assert.throws(()=>unpack(zipSync({'bad.mcpack':zipSync({'../escaped.json':strToU8('{}')})})),/Caminho inválido/);
 assert.throws(()=>unpack(zipSync({'a.mcpack':rp(),'a.mcpack.contents/ui/main.json':strToU8('{}')})),/repetido/);
 let bytes=rp();for(let i=0;i<6;i++)bytes=zipSync({'nested.zip':bytes});assert.throws(()=>unpack(bytes),/níveis/);
});
test('worker extraction imports MCADDON to temporary roots with unchanged source bytes',async()=>{
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-archive-formats-'));try{const file=path.join(temp,'sample.mcaddon'),bytes=zipSync({'RP.mcpack':rp()});await fs.writeFile(file,bytes);const result=await extractArchive(file,path.join(temp,'imports'));const text=await fs.readFile(path.join(result.roots[0],'ui','main.json'),'utf8');assert.equal(JSON.parse(text).namespace,'formats');assert.deepEqual(new Uint8Array(await fs.readFile(file)),bytes);}finally{await fs.rm(temp,{recursive:true,force:true});}
});
