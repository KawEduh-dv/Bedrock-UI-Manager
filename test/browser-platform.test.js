import test from 'node:test';
import assert from 'node:assert/strict';
import {zipSync,strToU8} from 'fflate';
import {safeRelative,validateEntries,unpackArchive,archiveRoots} from '../src/browser-platform.js';
test('browser packs reject paths outside the selected pack',()=>{
 for(const name of ['../secret.json','/secret.json','C:/secret.json','ui/../../secret','ui//bad.json','ui/./bad.json'])assert.throws(()=>safeRelative(name));
 assert.equal(safeRelative('ui\\main.json'),'ui/main.json');
});
test('browser import rejects oversized and duplicate files before mounting',()=>{
 assert.throws(()=>validateEntries([['ui/main.json',65*1024*1024]]));
 assert.throws(()=>validateEntries([['ui/main.json',1],['ui/main.json',1]]));
});
test('async browser archive keeps the pack files and blocks traversal',async()=>{
 const files=await unpackArchive(zipSync({'ui/main.json':strToU8('{"namespace":"demo"}'),'texts/pt_BR.lang':strToU8('key=valor')}));
 assert.equal(new TextDecoder().decode(files['texts/pt_BR.lang']),'key=valor');
 await assert.rejects(unpackArchive(zipSync({'../escaped.json':strToU8('{}')})));
});

test('browser detects nested MCADDON resource roots and preserves the sibling BP',async()=>{
 const resource=zipSync({'manifest.json':strToU8(JSON.stringify({modules:[{type:'resources'}]})),'ui/main.json':strToU8('{}')}),behavior=zipSync({'manifest.json':strToU8(JSON.stringify({modules:[{type:'data'}]})),'scripts/main.js':strToU8('throw Error("never execute")')});
 const decoded=await unpackArchive(zipSync({'packs/resource.mcpack':resource,'packs/behavior.mcpack':behavior}));assert.deepEqual(archiveRoots(decoded),['packs/resource.mcpack.contents/']);assert(decoded['packs/behavior.mcpack.contents/scripts/main.js']);
 await assert.rejects(unpackArchive(zipSync({'nested.mcpack':zipSync({'../escape.json':strToU8('{}')})})),/Caminho inválido/);
});
