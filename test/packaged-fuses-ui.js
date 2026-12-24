// BLD-09: empacota de verdade, com o electronFuses do package.json, e abre o executável. As fuses valem só
// no pacote: é aqui que dá para ver que o aplicativo abre com elas, que os dados da origem antiga chegam e
// que um app.asar alterado não abre. grantFileProtocolExtraPrivileges fica ligada de propósito: sem ela, a
// página em file:// não tem localStorage e a cópia em renderer-storage-migration.cjs não consegue ler nada.
import {_electron} from 'playwright';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {blockTest,repositoryRoot} from './environment.js';
import {launchTestApp} from './launch-test-app.js';

if(process.platform!=='win32')blockTest('As fuses são conferidas no pacote do Windows.');
const require=createRequire(import.meta.url);
const electronDist=path.join(repositoryRoot,'node_modules/electron/dist');
if(!await fs.stat(electronDist).catch(()=>null))blockTest('O binário do Electron não está instalado.');
const builder=path.dirname(require.resolve('electron-builder/package.json'));
const library=path.dirname(require.resolve('app-builder-lib/package.json',{paths:[builder]}));
const {FuseV1Options,getCurrentFuseWire}=require(require.resolve('@electron/fuses',{paths:[library]}));
const ENABLED=49,DISABLED=48;

const temp=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'bui-fuses-')));
const output=path.join(temp,'pacote'),profile=path.join(temp,'perfil');
const baseEnv={...process.env};delete baseEnv.ELECTRON_RUN_AS_NODE;delete baseEnv.STUDIO_TEST;
try{
 // Sem editar o executável: isso baixaria ferramentas, e aqui a rede não entra.
 const built=spawnSync(process.execPath,['node_modules/electron-builder/cli.js','--dir','--win','--x64','-c.electronDist=node_modules/electron/dist','-c.win.signAndEditExecutable=false','-c.directories.output='+output],{cwd:repositoryRoot,encoding:'utf8',env:baseEnv,timeout:240000});
 assert.equal(built.status,0,built.stdout+built.stderr);
 const {productName}=JSON.parse(await fs.readFile(path.join(repositoryRoot,'package.json'),'utf8')).build;
 const exe=path.join(output,'win-unpacked',productName+'.exe');

 const wire=await getCurrentFuseWire(exe),state=name=>wire[FuseV1Options[name]];
 assert.equal(state('RunAsNode'),DISABLED,'ELECTRON_RUN_AS_NODE não pode transformar o executável em Node');
 assert.equal(state('EnableNodeOptionsEnvironmentVariable'),DISABLED,'NODE_OPTIONS não pode valer');
 assert.equal(state('OnlyLoadAppFromAsar'),ENABLED);
 assert.equal(state('EnableEmbeddedAsarIntegrityValidation'),ENABLED);

 // Instalação antiga: localStorage gravado em file:// antes de atualizar.
 const old=await _electron.launch({args:[path.join(repositoryRoot,'test/fixtures/file-origin-main.cjs'),'--user-data-dir='+profile],env:{...baseEnv,STUDIO_TEST_PAGE:path.join(repositoryRoot,'dist/storage-bridge.html')},cwd:repositoryRoot,timeout:60000});
 try{
  const page=await old.firstWindow();
  await page.waitForFunction(()=>document.readyState==='complete');
  await page.evaluate(()=>localStorage.setItem('bedrock-settings-v2',JSON.stringify({language:'en'})));
  await old.evaluate(({session})=>session.defaultSession.flushStorageData());
 }finally{
  await old.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(window=>window.destroy())).catch(()=>{});
  await old.close().catch(()=>{});
 }

 const app=await launchTestApp({temp,env:{...baseEnv,STUDIO_TEST:'1',STUDIO_SAMPLES:''},executablePath:exe,userDataDir:profile,cwd:temp});
 try{
  const p=await app.firstWindow();
  await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
  const page=await p.evaluate(async()=>({
   protocol:location.protocol,
   settings:localStorage.getItem('bedrock-settings-v2'),
   read:await fetch('file:///C:/Windows/win.ini').then(reply=>reply.text()).then(()=>'lido',()=>'bloqueado'),
   save:document.getElementById('save').textContent,
  }));
  assert.deepEqual(page,{protocol:'bedrock-ui:',settings:JSON.stringify({language:'en'}),read:'bloqueado',save:'Save'});
  await p.evaluate(()=>document.getElementById('code').click());
  await p.waitForSelector('.monaco-editor',{state:'attached',timeout:20000});
 }finally{await app.close();}

 // Trocar um byte do índice do app.asar: com a validação ligada, o aplicativo não abre.
 const archive=path.join(output,'win-unpacked/resources/app.asar'),bytes=await fs.readFile(archive),at=bytes.indexOf('main.cjs');
 assert(at>0);
 bytes[at]='M'.charCodeAt(0);
 await fs.writeFile(archive,bytes);
 const tampered=spawn(exe,['--user-data-dir='+path.join(temp,'alterado')],{env:{...baseEnv,STUDIO_TEST:'1'},stdio:'ignore',windowsHide:true});
 const code=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{tampered.kill();reject(Error('o executável abriu com o app.asar alterado'));},30000);
  tampered.once('exit',value=>{clearTimeout(timer);resolve(value);});
  tampered.once('error',reject);
 });
 assert.notEqual(code,0,'o executável saiu como se nada tivesse acontecido');
 console.log('packaged-fuses-ui ok',{saida:code});
}finally{
 await fs.rm(temp,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
}
