// BLD-12: a versão só existe no package.json. index.html e a interface recebem o valor no build.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const {version}=JSON.parse(await fs.readFile('package.json','utf8'));
const semver=/\b\d+\.\d+\.\d+(?:-beta\.\d+)?\b/g;

test('nenhuma cópia da versão no index.html nem no código da interface',async()=>{
 assert.equal((await fs.readFile('index.html','utf8')).match(semver),null);
 const app=await fs.readFile('src/app.js','utf8');
 assert(!app.includes(version));
 assert.match(app,/version: __APP_VERSION__,/);
 assert(!(await fs.readFile('README.md','utf8')).includes(version),'o README não repete a versão');
});

const built=await fs.readFile('dist/index.html','utf8').catch(()=>null);
test('o build mostra no rodapé a versão do package.json',{skip:built===null?'Falta dist: rode pnpm build.':false},async()=>{
 assert(built.includes('Bedrock UI Manager · '+version+' · Private Beta'));
 assert(!built.includes('%APP_VERSION%'));
 const assets=await fs.readdir('dist/assets');
 const bundle=await fs.readFile('dist/assets/'+assets.find(name=>/^index-.*\.js$/.test(name)),'utf8');
 assert(!bundle.includes('__APP_VERSION__'));
 assert(bundle.includes(JSON.stringify(version)),'a interface recebe a versão no build');
});
