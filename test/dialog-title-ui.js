// UX-27: app.setName continua bedrock-ui-studio por causa da pasta de dados (D27), e o Windows põe esse nome
// na barra de todo diálogo sem título. Só a janela real mostra isso: a varredura da tela não enxerga o
// diálogo nativo. O teste abre o aplicativo de verdade e lê o título no Windows.
import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';
import {blockTest,repositoryRoot} from './environment.js';

if(process.platform!=='win32')blockTest('O título do diálogo nativo é conferido no Windows.');
const electron=createRequire(import.meta.url)('electron');
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'bui-dialog-title-'));
const env={...process.env,STUDIO_TEST:'1',STUDIO_SAMPLES:''};delete env.ELECTRON_RUN_AS_NODE;
const child=spawn(electron,[path.join(repositoryRoot,'test/fixtures/message-box-main.cjs'),'--user-data-dir='+temp],{cwd:repositoryRoot,env,stdio:'ignore'});
const titles=()=>execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(repositoryRoot,'test/fixtures/list-dialogs.ps1'),'-ProcessId',String(child.pid)],{encoding:'utf8',windowsHide:true}).split(/\r?\n/).filter(Boolean);
try{
 let found=[];
 for(let attempt=0;attempt<40&&!found.length;attempt++){
  await new Promise(resolve=>setTimeout(resolve,500));
  assert.equal(child.exitCode,null,'O aplicativo fechou antes de mostrar o diálogo');
  found=titles();
 }
 assert.deepEqual(found,['Bedrock UI Manager']);
 console.log('dialog-title-ui ok');
}finally{
 try{execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true});}catch{}
 await fs.rm(temp,{recursive:true,force:true,maxRetries:5}).catch(()=>{});
}
