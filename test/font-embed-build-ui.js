// BLD-03: BEDROCK_UI_EMBED_FONTS=1 embute as fontes para build pessoal, e a guarda continua barrando
// esse dist quando a variável não está no empacotamento. Faz um build de verdade em pasta própria.
import {_electron} from 'playwright';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {blockTest,testResults} from './environment.js';
import {stageApp} from './package-stage.js';

const require=createRequire(import.meta.url);
const {enforceFontGuard,findProprietaryFonts}=require('../scripts/font-guard.cjs');
for(const file of ['Minecraft-Seven_v2.woff2','Minecraft-Fivev2.woff2','MinecraftTen.ttf'])
 if(!await fs.stat('src/fonts/'+file).catch(()=>null))blockTest('Build pessoal precisa de src/fonts/'+file+'.');

const out=path.join(testResults,'embed-fonts-dist'),relative=path.relative(process.cwd(),out);
const vite=extra=>spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build','--base=./','--outDir',relative,'--emptyOutDir','--logLevel','error'],{env:{...process.env,...extra},encoding:'utf8',timeout:240000});
const temp=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'studio-embed-')));
try{
 const built=vite({BEDROCK_UI_EMBED_FONTS:'1'});
 assert.equal(built.status,0,built.stderr||built.stdout);
 const found=await findProprietaryFonts(out);
 assert.equal(found.length,3,JSON.stringify(found));
 await assert.rejects(enforceFontGuard(out,{env:{}}),/não podem entrar na distribuição/);
 assert.equal((await enforceFontGuard(out,{env:{BEDROCK_UI_EMBED_FONTS:'1'},log:()=>{}})).personal,true);

 // O executável pessoal não tem src/fonts: as fontes do CSS precisam bastar, sem aviso.
 const stage=path.join(temp,'app');
 await stageApp(stage,{dist:out});
 const env={...process.env,STUDIO_TEST:'1'};delete env.ELECTRON_RUN_AS_NODE;
 const app=await _electron.launch({args:[stage,'--user-data-dir='+path.join(temp,'perfil')],env,cwd:temp,timeout:60000});
 try{
  const page=await app.firstWindow();
  await page.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
  assert.equal(await page.locator('#game-fonts-warning').count(),0);
  await page.evaluate(()=>document.getElementById('settings').click());
  await page.getByRole('button',{name:'Gerenciar fontes do jogo',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Fontes do jogo',exact:true});
  await dialog.waitFor();
  assert.equal(await dialog.locator('li[data-state=ok]').count(),3);
  assert.match(await dialog.locator('li[data-family=MinecraftTen]').textContent(),/Embutida neste build/);
 }finally{
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(window=>window.destroy())).catch(()=>{});
  await app.close().catch(()=>{});
 }

 // O build normal do mesmo código não leva nenhuma delas.
 const clean=vite({BEDROCK_UI_EMBED_FONTS:''});
 assert.equal(clean.status,0,clean.stderr||clean.stdout);
 assert.deepEqual(await findProprietaryFonts(out),[]);
 console.log('font-embed-build-ui ok');
}finally{
 await fs.rm(out,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
 await fs.rm(temp,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
}
