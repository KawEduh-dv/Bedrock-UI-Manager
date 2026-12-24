// BLD-06 e BLD-07: a suíte não depende de caminho pessoal, não grava ao lado do
// código e não esconde fixture nova atrás de uma regra larga do .gitignore.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const self=path.basename(fileURLToPath(import.meta.url));
const code=async folder=>(await fs.readdir(path.join(root,folder))).filter(name=>/\.(c?js|mjs|py)$/.test(name)&&name!==self).map(name=>folder+'/'+name);
const read=file=>fs.readFile(path.join(root,file),'utf8');
const scanned=[...await code('test'),...await code('scripts')];

test('nenhum teste ou script aponta para pasta pessoal',async()=>{
 const personal=/KawEduh|[A-Za-z]:[\\/]+Users[\\/]|\.codex[\\/]+attachments|os\.homedir\(\),\s*'(Documents|Downloads|Pictures)|USERPROFILE[^\n]{0,30}'(Documents|Downloads)/;
 const hits=[];
 for(const file of scanned)if(personal.test(await read(file)))hits.push(file);
 assert.deepEqual(hits,[]);
});

test('recurso externo passa por test/environment.js, nunca por caminho relativo solto',async()=>{
 const hits=[];
 for(const file of scanned){
  if(file==='test/environment.js')continue;
  if(/resolve\('\.\.\/development_resource_packs|readFile\('\.\.\/development_resource_packs/.test(await read(file)))hits.push(file);
 }
 assert.deepEqual(hits,[]);
});

test('teste não grava em test/ nem em examples/',async()=>{
 const write=/(?:writeFile|copyFile|appendFile|mkdir|rename)\(\s*'(?:test|examples)\/|screenshot\(\{\s*path:\s*'(?:test|examples)\/|path:\s*'test\//;
 const hits=[];
 for(const file of await code('test'))if(write.test(await read(file)))hits.push(file);
 assert.deepEqual(hits,[]);
});

const insideGit=(()=>{try{execFileSync('git',['rev-parse','--is-inside-work-tree'],{cwd:root,stdio:'ignore'});return true;}catch{return false;}})();
test('o .gitignore não esconde fixture nova e toda fixture lida está versionada',{skip:insideGit?false:'Esta cópia não é um repositório git.'},async()=>{
 const ignored=name=>{try{execFileSync('git',['check-ignore','-q','test/fixtures/'+name],{cwd:root});return true;}catch{return false;}};
 assert.equal(ignored('fixture-nova.json'),false);
 assert.equal(ignored('fixture-nova.png'),false);
 const tracked=execFileSync('git',['ls-files','test/fixtures'],{cwd:root,encoding:'utf8'}).split(/\r?\n/).filter(Boolean);
 for(const file of await code('test'))
  for(const match of (await read(file)).matchAll(/fixtures\/([\w.-]+\.json)/g))
   assert(tracked.includes('test/fixtures/'+match[1]),`${file} lê test/fixtures/${match[1]}, que não está no git`);
});
