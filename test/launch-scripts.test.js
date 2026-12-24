// BLD-11, UX-28: o INICIAR.cmd e o ABRIR-CHROMIUM.ps1 acompanham os nomes das builds de hoje e explicam
// quando não há o que abrir. Os scripts rodam de verdade em uma pasta de mentira, com BUI_INICIAR_TESTE
// dizendo o que abririam em vez de abrir.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const manifest=JSON.parse(await fs.readFile('package.json','utf8'));
const {version}=manifest,{productName}=manifest.build;
const dashed=productName.replaceAll(' ','-');
const skip=process.platform==='win32'?false:'Os scripts de início são do Windows.';
const portable=`release/${productName} ${version}.exe`;
const beta=`beta/builds/windows/${dashed}-${version}-windows-x64.exe`;
const personal=`artifacts/personal-beta/windows/${dashed}-${version}-windows-x64.exe`;

async function folder(t,files){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'bui-iniciar-'));
 t.after(()=>fs.rm(root,{recursive:true,force:true,maxRetries:3}));
 await fs.copyFile('INICIAR.cmd',path.join(root,'INICIAR.cmd'));
 await fs.copyFile('ABRIR-CHROMIUM.ps1',path.join(root,'ABRIR-CHROMIUM.ps1'));
 await fs.copyFile('package.json',path.join(root,'package.json'));
 for(const file of files){
  await fs.mkdir(path.dirname(path.join(root,file)),{recursive:true});
  await fs.writeFile(path.join(root,file),'');
 }
 return root;
}
function start(root){
 const result=spawnSync('cmd.exe',['/d','/c',path.join(root,'INICIAR.cmd')],{cwd:root,encoding:'utf8',env:{...process.env,BUI_INICIAR_TESTE:'1'},timeout:30000});
 return {code:result.status,text:(result.stdout+result.stderr).replace(/\r/g,'')};
}
const opened=result=>result.text.split('\n').find(line=>line.startsWith('ABRIRIA '))?.slice(8).replaceAll('\\','/')??null;

test('os nomes das builds no INICIAR.cmd são os gerados hoje',async()=>{
 const script=await fs.readFile('INICIAR.cmd','utf8'),beta=await fs.readFile('build-beta.cjs','utf8');
 assert.doesNotMatch(script,/Studio/);
 assert.match(beta,new RegExp("'"+dashed+'-\\$\\{version\\}-windows-x64\\.\\$\\{ext\\}'+"'"));
 assert(script.includes(dashed+'-%VERSION%-windows-x64.exe'));
 assert(script.includes(productName+' %VERSION%.exe'));
 assert(script.includes('win-unpacked\\'+productName+'.exe'));
 assert.doesNotMatch(await fs.readFile('scripts/finalize-beta-evidence.mjs','utf8'),/Bedrock-UI-Studio/);
});

test('abre a build da versão atual, mesmo com uma build antiga do Studio na pasta',{skip},async t=>{
 const root=await folder(t,[beta,'release/Bedrock UI Studio 0.7.13.exe','beta/builds/windows/Bedrock-UI-Studio-0.7.14-beta.2-windows-x64.exe']);
 const result=start(root);
 assert.equal(result.code,0,result.text);
 assert.equal(opened(result),beta);
});

test('todos os lugares onde a build da versão atual sai são procurados',{skip},async t=>{
 for(const file of [personal,beta,portable]){
  const result=start(await folder(t,[file]));
  assert.equal(opened(result),file);
 }
});

test('com o código pronto, ele vence uma build de outra versão',{skip},async t=>{
 const root=await folder(t,['dist/index.html','node_modules/electron/dist/electron.exe',`beta/builds/windows/${dashed}-0.0.1-windows-x64.exe`]);
 const result=start(root);
 assert.equal(result.code,0,result.text);
 assert.match(result.text,/ABRIRIA O CODIGO DESTA PASTA/);
});

test('só com build de outra versão, abre a mais recente e avisa',{skip},async t=>{
 const old=`beta/builds/windows/${dashed}-0.0.1-windows-x64.exe`,recent=`beta/builds/windows/${dashed}-0.0.2-windows-x64.exe`;
 const root=await folder(t,[old,recent]);
 await fs.utimes(path.join(root,old),new Date(2020,0,1),new Date(2020,0,1));
 const result=start(root);
 assert.equal(result.code,0,result.text);
 assert.match(opened(result),new RegExp(recent.replaceAll('.','\\.')+'$'));
 assert(result.text.includes('não tem a build da versão '+version),result.text);
});

test('Electron sem dist explica o build em vez de abrir uma janela vazia',{skip},async t=>{
 const result=start(await folder(t,['node_modules/electron/dist/electron.exe']));
 assert.equal(result.code,1);
 assert.equal(opened(result),null);
 assert.match(result.text,/pnpm build/);
 assert.doesNotMatch(result.text,/pnpm install/);
});

test('sem nada, explica como conseguir o programa e não abre build do Studio',{skip},async t=>{
 const result=start(await folder(t,['release/Bedrock UI Studio 0.7.13.exe']));
 assert.equal(result.code,1);
 assert.equal(opened(result),null);
 assert.match(result.text,/Nenhuma versão do Bedrock UI Manager está pronta/);
 assert.match(result.text,/pnpm install/);
});

function chromium(root,env={}){
 // Aplique o ambiente da fixture após iniciar o PowerShell: nesta máquina ele
 // restaura ProgramFiles durante o startup, expondo o Chrome real ao teste negativo.
 const setup='$launchOverrides=ConvertFrom-Json $env:BUI_LAUNCH_TEST_OVERRIDES; foreach($item in $launchOverrides.PSObject.Properties){[Environment]::SetEnvironmentVariable($item.Name,[string]$item.Value,"Process")}; & "./ABRIR-CHROMIUM.ps1"';
 const result=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-Command',setup],{cwd:root,encoding:'utf8',env:{...process.env,BUI_INICIAR_TESTE:'1',BUI_LAUNCH_TEST_OVERRIDES:JSON.stringify(env)},timeout:60000});
 return {code:result.status,text:(result.stdout+result.stderr).replace(/\r/g,'')};
}

test('ABRIR-CHROMIUM explica o que falta, com acentos legíveis',{skip},async t=>{
 const missing=chromium(await folder(t,[]));
 assert.equal(missing.code,1);
 // A saída vem na página de código do console. Um caractere só no lugar do ê mostra que o arquivo foi lido
 // como UTF-8: sem o BOM, o Windows PowerShell 5.1 troca cada acento por dois caracteres.
 assert.match(missing.text,/Faltam as depend.ncias\./);
 const noBuild=chromium(await folder(t,['node_modules/vite/bin/vite.js']));
 assert.equal(noBuild.code,1);
 assert.match(noBuild.text,/Falta gerar a interface/);
});

test('ABRIR-CHROMIUM aceita Chrome ou Edge quando o Chromium do Playwright não existe',{skip},async t=>{
 const root=await folder(t,['node_modules/vite/bin/vite.js','dist/index.html','navegador/Google/Chrome/Application/chrome.exe']);
 const result=chromium(root,{LOCALAPPDATA:path.join(root,'navegador'),ProgramFiles:path.join(root,'vazio'),'ProgramFiles(x86)':path.join(root,'vazio')});
 assert.equal(result.code,0,result.text);
 assert.match(result.text,/ABRIRIA .*chrome\.exe/);
 const none=chromium(await folder(t,['node_modules/vite/bin/vite.js','dist/index.html']),{LOCALAPPDATA:path.join(root,'vazio'),ProgramFiles:path.join(root,'vazio'),'ProgramFiles(x86)':path.join(root,'vazio')});
 assert.equal(none.code,1,none.text);
 assert.match(none.text,/Nenhum navegador Chromium foi encontrado/);
});
