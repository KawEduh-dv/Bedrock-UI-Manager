// BLD-19: o repositório tem regra de fim de linha, portão de verificação e nada que só servia a uma sessão.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=file=>fs.readFile(path.join(root,file),'utf8');
const manifest=JSON.parse(await read('package.json'));
const insideGit=(()=>{try{execFileSync('git',['rev-parse','--is-inside-work-tree'],{cwd:root,stdio:'ignore'});return true;}catch{return false;}})();
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:1e8});

test('o repositório guarda LF em todo arquivo de texto',{skip:insideGit?false:'Esta cópia não é um repositório git.'},()=>{
 const attribute=(file,name)=>git("check-attr",name,"--",file).trim().split(": ").at(-1);
 const wrong=git('ls-files','--eol').split('\n').filter(line=>/^i\/(?:crlf|mixed)/.test(line)&&attribute(line.split("\t").at(-1),"text")!=="unset");
 assert.deepEqual(wrong,[]);

 assert.equal(attribute('src/app.js','eol'),'lf');
 assert.equal(attribute('INICIAR.cmd','eol'),'crlf');
 assert.equal(attribute('ABRIR-CHROMIUM.ps1','eol'),'crlf');
 assert.equal(attribute('src/fonts/NotoSans-Regular.woff2','text'),'unset');
});

test('a versão do Node e o portão de verificação estão declarados',async()=>{
 assert.match(manifest.engines.node,/^>=22\.12/);
 assert.equal(manifest.scripts.verify,'node scripts/verify.mjs');
 const gate=await read('scripts/verify.mjs');
 for(const step of ['scripts/check-code.mjs','prettier@3.6.2','vite.js','scripts/verify-dist.mjs','test/*.test.js'])assert(gate.includes(step),step);
 const workflow=await read('.github/workflows/verify.yml');
 assert.match(workflow,/pnpm install --frozen-lockfile/);
 assert.match(workflow,/pnpm verify/);
});

test('nenhum script desliga a máquina nem depende de uma sessão antiga',async()=>{
 const names=await fs.readdir(path.join(root,'scripts'));
 const session=/^(?:shutdown|checkpoint-r|record-|register-|save-v08|finalize-v08|report-v08|recover-|normalize-eof|integrate-real-addon-requirements|verify-server-form-repair)/;
 assert.deepEqual(names.filter(name=>session.test(name)),[]);
 for(const name of names.filter(name=>/\.(?:c?js|mjs|ps1|py)$/.test(name)))
  assert.doesNotMatch(await read('scripts/'+name),/shutdown\.exe|Stop-Computer/,name);
 assert.doesNotMatch(await read('ABRIR-CHROMIUM.ps1'),/codex-runtimes/);
});

test('nenhum script fixa a versão de um pacote pela pasta .pnpm',async()=>{
 const names=(await fs.readdir(path.join(root,'scripts'))).filter(name=>/\.(?:c?js|mjs)$/.test(name)&&name!=='verify.mjs');
 for(const name of names)assert.doesNotMatch(await read('scripts/'+name),/node_modules\/\.pnpm\/[^'"]*@\d/,name);
});

test('@electron/asar é achado pelo electron-builder, sem caminho fixo',async()=>{
 const {createRequire}=await import('node:module');
 const {electronAsar}=createRequire(import.meta.url)('../scripts/electron-asar.cjs');
 assert.equal(typeof electronAsar().createPackage,'function');
 assert.match(await read('scripts/verify-internal-asar.mjs'),/electronAsar\(\)/);
});
