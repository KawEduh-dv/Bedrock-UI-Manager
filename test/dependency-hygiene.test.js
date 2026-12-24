// BLD-16: o pacote só leva o que o processo principal usa, e nenhum import fica sem uso.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {mainProcessGraph,packagingProblems,undeclaredPackages,unusedImports,unusedImportsIn} from '../scripts/check-code.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

test('a regra de imports aponta só o nome que nunca é usado',()=>{
 const text="import {a,b} from './x.js';\nimport c from 'y';\nimport * as d from './z.js';\nimport './w.css';\nconst k={a:1};\nexport const v=`${c}`;";
 assert.deepEqual(unusedImportsIn(text),[{name:'b',source:'./x.js'},{name:'d',source:'./z.js'}]);
});

test('nenhum módulo de src tem import sem uso',async()=>{
 assert.deepEqual(await unusedImports(root),[]);
});

test('todo pacote importado por src está em package.json',async()=>{
 assert.deepEqual(await undeclaredPackages(root),[]);
});

test('dependencies tem exatamente o que o processo principal usa, e build.files tudo que ele carrega',async()=>{
 assert.deepEqual(await packagingProblems(root),[]);
 const graph=await mainProcessGraph(root);
 assert.deepEqual(graph.packages,['fflate','jsonc-parser']);
 for(const file of ['archive-worker.cjs','vanilla-worker.cjs','decode-vanilla.ps1','settings-store.cjs'])assert(graph.files.includes(file),file);
});

test('o lockfile acompanha package.json',async()=>{
 const fs=await import('node:fs/promises');
 const manifest=JSON.parse(await fs.readFile(path.join(root,'package.json'),'utf8'));
 const lock=(await fs.readFile(path.join(root,'pnpm-lock.yaml'),'utf8')).replaceAll('\r','');
 const importer=lock.slice(lock.indexOf('importers:'),lock.indexOf('\npackages:'));
 const section=name=>{
  const start=importer.indexOf(`    ${name}:\n`),rest=start<0?'':importer.slice(start+name.length+6),next=rest.search(/^ {4}\S/m);
  return Object.fromEntries([...(next<0?rest:rest.slice(0,next)).matchAll(/^ {6}'?([^':]+)'?:\n {8}specifier: (.+)$/gm)].map(match=>[match[1],match[2]]));
 };
 assert.deepEqual(section('dependencies'),manifest.dependencies);
 assert.deepEqual(section('devDependencies'),manifest.devDependencies);
});
