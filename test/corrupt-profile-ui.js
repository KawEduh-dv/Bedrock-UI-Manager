// BLD-18: com arquivo danificado no perfil, a janela abre, a inicialização termina e a pessoa
// fica sabendo o que aconteceu. Repete os cinco casos de artifacts/audit/build/15-corrupt-profile.mjs.
import {_electron} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const cases={
 'resource-sources truncado':['resource-sources.json','{"sources":[{"root":"C:/x"',true],
 'resource-sources null':['resource-sources.json','null',true],
 'resource-sources tipo errado':['resource-sources.json','{"sources":5}',true],
 'recent-files truncado':['recent-files.json','[{"path":',false],
 'editor-library truncado':['editor-library.json','{"presets":[',false],
 'editor-library nulo':['editor-library.json','null',false],
 'editor-library com tipos errados':['editor-library.json','{"presets":5,"templates":"x"}',false],
};
const env={...process.env,STUDIO_TEST:'1'};delete env.ELECTRON_RUN_AS_NODE;

for(const [label,[name,text,warns]] of Object.entries(cases)){
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'studio-corrupt-'));
 await fs.writeFile(path.join(profile,name),text);
 const app=await _electron.launch({args:['.','--user-data-dir='+profile],env,timeout:60000});
 try{
  const page=await app.firstWindow();
  await page.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
  const state=await page.evaluate(()=>({status:document.getElementById('status')?.textContent||'',toast:document.getElementById('toast')?.textContent||''}));
  assert.doesNotMatch(state.status,/Carregando/,label);
  assert.doesNotMatch(state.toast,/TypeError|not iterable|Cannot read/,label);
  if(warns){
   assert.match(state.toast,/danificado/,label);
   assert.match(state.toast,/Adicione de novo em Recursos/,label);
   assert.equal(await fs.readFile(path.join(profile,name+'.danificado'),'utf8'),text,label);
  }
  // A tela de layouts lê as listas sem conferir: com outra forma, ela nem abria.
  if(name==='editor-library.json'){
   await page.evaluate(()=>document.getElementById('editor-library').click());
   await page.getByRole('heading',{name:'Layouts e templates',exact:true}).waitFor({timeout:5000});
  }
  console.log('ok:',label);
 }finally{
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(window=>window.destroy())).catch(()=>{});
  await app.close().catch(()=>{});
  await fs.rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
 }
}
console.log('corrupt-profile-ui ok');

// Pasta extra que sumiu, como disco externo desconectado: aviso sem erro técnico, e a pessoa consegue tirá-la da lista.
{
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'studio-corrupt-'));
 const file=path.join(profile,'resource-sources.json'),lost='Z:/disco-removido/pack';
 await fs.writeFile(file,JSON.stringify({sources:[{root:lost,mount:'textures'}]}));
 const app=await _electron.launch({args:['.','--user-data-dir='+profile],env,timeout:60000});
 try{
  const page=await app.firstWindow();
  await page.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
  const toast=await page.locator('#toast').textContent();
  assert.match(toast,/não foi encontrada.*disco-removido\/pack/s);
  assert.doesNotMatch(toast,/ENOENT|realpath/);
  const row=page.locator('#source-list .source-row').filter({hasText:lost});
  assert.equal(await row.count(),1,'A pasta perdida aparece em Recursos');
  assert.match(await row.textContent(),/Indisponível/);
  assert.match(await row.textContent(),/Prefixo: textures/);
  await row.locator('button',{hasText:'Remover'}).evaluate(node=>node.click());
  await page.waitForFunction(()=>![...document.querySelectorAll('#source-list .source-row')].some(row=>row.textContent.includes('disco-removido')));
  assert.deepEqual(JSON.parse(await fs.readFile(file,'utf8')).sources,[]);
  console.log('ok: pasta extra perdida');
 }finally{
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(window=>window.destroy())).catch(()=>{});
  await app.close().catch(()=>{});
  await fs.rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
 }
}

// Erro antes de a janela existir: a pessoa recebe uma mensagem e o processo não fica preso sem interface.
{
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'studio-startup-'));
 const report=path.join(profile,'erro.txt');
 const {spawn}=await import('node:child_process');
 const {createRequire}=await import('node:module');
 const electron=createRequire(import.meta.url)('electron');
 const child=spawn(electron,['test/startup-failure-main.cjs','--user-data-dir='+path.join(profile,'perfil')],{env:{...env,STUDIO_TEST_STARTUP_ERROR:report},stdio:'ignore'});
 const timer=setTimeout(()=>child.kill(),30000);
 const code=await new Promise(resolve=>child.once('exit',resolve));
 clearTimeout(timer);
 assert.equal(code,1,'o processo deveria encerrar com erro');
 const text=await fs.readFile(report,'utf8');
 assert.match(text,/não conseguiu iniciar/);
 assert.match(text,/falha simulada na inicialização/);
 assert.doesNotMatch(text,/limpeza em andamento/,'a limpeza da biblioteca não pode correr com a saída por erro');
 await fs.rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
 console.log('ok: falha antes da janela');
}
console.log('startup-failure ok');
