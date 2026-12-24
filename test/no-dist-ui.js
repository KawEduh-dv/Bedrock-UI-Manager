// BLD-11: sem a interface compilada, o aplicativo abria uma janela vazia, sem explicar nada. Agora mostra o
// que aconteceu e o que fazer, e encerra. Vale também para a interface que existe mas não carrega.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {repositoryRoot} from './environment.js';
import {stageApp} from './package-stage.js';

const require=createRequire(import.meta.url);
const electron=require('electron');
const temp=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'bui-no-dist-')));
const fixture=path.join(repositoryRoot,'test/fixtures/error-box-main.cjs');
const stage=path.join(temp,'app');

function run(name,extra={}){
 const errorFile=path.join(temp,name+'.json');
 const env={...process.env,STUDIO_TEST_MAIN:path.join(stage,'main.cjs'),STUDIO_TEST_ERROR_FILE:errorFile,...extra};
 delete env.ELECTRON_RUN_AS_NODE;delete env.STUDIO_TEST;
 const result=spawnSync(electron,[fixture,'--user-data-dir='+path.join(temp,name)],{cwd:stage,env,timeout:60000,encoding:'utf8'});
 return {status:result.status,errorFile,log:result.stdout+result.stderr};
}

try{
 await stageApp(stage);

 const interfaceFails=run('falha-ao-carregar',{STUDIO_TEST_BREAK_LOAD:'1'});
 assert.equal(interfaceFails.status,1,interfaceFails.log);
 const failure=JSON.parse(await fs.readFile(interfaceFails.errorFile,'utf8'));
 assert.equal(failure.title,'O Bedrock UI Manager não conseguiu abrir');
 assert.match(failure.content,/A tela do aplicativo não carregou/);
 assert.match(failure.content,/Feche e abra de novo/);

 await fs.rm(path.join(stage,'dist'),{recursive:true,force:true});
 const noInterface=run('sem-dist');
 assert.equal(noInterface.status,1,noInterface.log);
 const missing=JSON.parse(await fs.readFile(noInterface.errorFile,'utf8'));
 assert.equal(missing.title,'O Bedrock UI Manager não conseguiu abrir');
 assert.match(missing.content,/Faltam os arquivos da interface/);
 assert.match(missing.content,/pnpm install e pnpm build/);
 console.log('no-dist-ui ok');
}finally{
 await fs.rm(temp,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
}
