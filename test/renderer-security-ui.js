// BLD-09: repete artifacts/audit/build/11-security.mjs no aplicativo real, sem STUDIO_TEST. A página não
// lê arquivo local por fora da lista autorizada, nega as permissões que não usa, e o processo principal
// só atende a própria janela. Na segunda parte, fontes, workers e Monaco funcionam no protocolo próprio.
import {_electron} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {repositoryRoot,blockTest} from './environment.js';

const temp=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'bui-renderer-security-')));
const secret=path.join(temp,'segredo.txt');
await fs.writeFile(secret,'conteúdo que a página não pode ler');
const secretUrl='file:///'+secret.replaceAll('\\','/');

async function launch(name,extra={}){
 const env={...process.env,...extra};delete env.ELECTRON_RUN_AS_NODE;
 if(!extra.STUDIO_TEST)delete env.STUDIO_TEST;
 const app=await _electron.launch({args:['.','--user-data-dir='+path.join(temp,name)],env,cwd:repositoryRoot,timeout:60000});
 return {app,p:await app.firstWindow()};
}
const close=async app=>{
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(window=>window.destroy())).catch(()=>{});
 await app.close().catch(()=>{});
};

try{
 const {app,p}=await launch('producao');
 try{
  await p.waitForSelector('#workspace-home',{state:'attached',timeout:60000});
  await p.waitForFunction(()=>document.readyState==='complete');
  await p.waitForTimeout(2000);

  const attacks=await p.evaluate(async secretUrl=>{
   const out={};
   const attempt=async(name,run)=>{try{out[name]='lido: '+String(await run()).slice(0,60);}catch(error){out[name]='bloqueado';}};
   await attempt('fetch',()=>fetch(secretUrl).then(reply=>reply.text()));
   await attempt('xhr',()=>new Promise((resolve,reject)=>{const x=new XMLHttpRequest();x.open('GET',secretUrl);x.onload=()=>resolve(x.responseText);x.onerror=()=>reject(Error('xhr'));x.send();}));
   await attempt('img',()=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve('imagem');i.onerror=()=>reject(Error('img'));i.src='file:///C:/Windows/Web/Wallpaper/Windows/img0.jpg';}));
   await attempt('script',()=>new Promise((resolve,reject)=>{const s=document.createElement('script');s.onload=()=>resolve('script');s.onerror=()=>reject(Error('script'));s.src=secretUrl;document.head.append(s);}));
   return out;
  },secretUrl);
  assert.deepEqual(attacks,{fetch:'bloqueado',xhr:'bloqueado',img:'bloqueado',script:'bloqueado'},'a página não lê arquivo local direto');

  // Nada fora de dist sai pelo protocolo próprio, nem com caminho disfarçado.
  const page=await p.evaluate(async()=>{
   const statusOf=address=>fetch(address).then(reply=>reply.status,()=>'recusado');
   const base=location.origin;
   return {
    protocol:location.protocol,secure:isSecureContext,origin:base,
    own:await statusOf(base+'/index.html'),
    escapes:await Promise.all([base+'/../main.cjs',base+'/%2e%2e/main.cjs',base+'/..%5cmain.cjs',base+'/C:/Windows/win.ini',base+'/assets/../../package.json'].map(statusOf)),
   };
  });
  assert.notEqual(page.protocol,'file:','a interface não roda em file://');
  assert.equal(page.secure,true);
  assert.equal(page.own,200);
  for(const status of page.escapes)assert(status===404||status==='recusado',String(status));

  const permissions=await p.evaluate(async()=>{
   const state=name=>navigator.permissions.query({name}).then(row=>row.state,()=>'desconhecida');
   return {
    notification:await Notification.requestPermission(),
    notificationState:Notification.permission,
    geolocation:await state('geolocation'),
    camera:await state('camera'),
    microphone:await state('microphone'),
    position:await new Promise(resolve=>navigator.geolocation.getCurrentPosition(()=>resolve('lido'),error=>resolve(error.code),{timeout:3000})),
    media:await navigator.mediaDevices.getUserMedia({audio:true}).then(()=>'aberto',error=>error.name),
    clipboardWrite:await state('clipboard-write'),
    clipboardRead:await state('clipboard-read'),
   };
  });
  assert.equal(permissions.notification,'denied');
  assert.equal(permissions.notificationState,'denied');
  for(const name of ['geolocation','camera','microphone'])assert.equal(permissions[name],'denied',name);
  assert.equal(permissions.position,1,'PERMISSION_DENIED');
  assert.notEqual(permissions.media,'aberto');
  assert.equal(permissions.clipboardWrite,'granted','copiar é usado pelo editor');
  assert.equal(permissions.clipboardRead,'granted','colar é usado pelo editor');

  // O que o aplicativo usa continua funcionando.
  await app.evaluate(({BrowserWindow})=>{const window=BrowserWindow.getAllWindows()[0];window.show();window.focus();window.webContents.focus();});
  // Com a sessão do Windows bloqueada, o sistema nega a área de transferência a todo processo e o Chromium
  // devolve vazio sem erro. Um vaivém pelo processo principal separa isso de uma permissão negada ao renderer.
  const systemClipboard=await app.evaluate(({clipboard})=>{const sentinel='bedrock-ui-sistema-'+Date.now();clipboard.writeText(sentinel);return clipboard.readText()===sentinel;});
  if(!systemClipboard){await close(app);await fs.rm(temp,{recursive:true,force:true,maxRetries:3}).catch(()=>{});blockTest('a área de transferência do Windows está indisponível para qualquer processo (sessão bloqueada?)');}
  assert.equal(await p.evaluate(async()=>{await navigator.clipboard.writeText('bedrock-ui-area-de-transferencia');return navigator.clipboard.readText();}),'bedrock-ui-area-de-transferencia');
  assert.deepEqual(await p.evaluate(()=>window.studio.recents()),[]);

  assert.deepEqual(await p.evaluate(()=>({studioTest:typeof window.studioTest,testMode:window.studio.testMode})),{studioTest:'undefined',testMode:false},'studioTest só existe com STUDIO_TEST');

  // Outra janela com o mesmo preload, em outra origem: pede e não recebe nada.
  const foreign=await app.evaluate(async({BrowserWindow},preload)=>{
   const window=new BrowserWindow({show:false,webPreferences:{preload,contextIsolation:true,nodeIntegration:false,sandbox:true}});
   await window.loadURL('data:text/html,<title>fora</title>');
   const result=await window.webContents.executeJavaScript(`(async()=>{
    window.studio.setDirty(true);
    const ask=(name,...args)=>window.studio[name](...args).then(()=>'atendido',error=>'recusado');
    return {recents:await ask('recents'),read:await ask('read','C:/Windows/win.ini'),library:await ask('library')};
   })()`);
   window.destroy();
   return result;
  },path.join(repositoryRoot,'preload.cjs'));
  assert.deepEqual(foreign,{recents:'recusado',read:'recusado',library:'recusado'});
  const askedToSave=await app.evaluate(({BrowserWindow})=>{
   const window=BrowserWindow.getAllWindows()[0];let prevented=false;
   window.emit('close',{preventDefault(){prevented=true;}});
   return prevented;
  });
  assert.equal(askedToSave,false,'setDirty de outra origem não vale');
 }finally{await close(app);}

 const {app:testApp,p:testPage}=await launch('teste',{STUDIO_TEST:'1'});
 try{
  const workers=[],problems=[];
  testPage.on('worker',worker=>workers.push(worker.url()));
  testPage.on('console',message=>{if(/web worker|Content Security Policy|Refused to|Not allowed to load/i.test(message.text()))problems.push(message.text().slice(0,200));});
  testPage.on('pageerror',error=>problems.push(error.message));
  await testPage.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
  await testPage.evaluate(()=>{const t=window.studioTest;t.addDocument({name:'medida.json',text:JSON.stringify({namespace:'m',main:{type:'panel',size:[200,100],controls:[{texto:{type:'label',text:'Texto'}}]}})});t.render();});
  await testPage.evaluate(()=>document.getElementById('code').click());
  await testPage.waitForSelector('.monaco-editor',{state:'attached',timeout:30000});
  await testPage.waitForFunction(()=>document.fonts.status==='loaded');
  await testPage.waitForTimeout(1500);
  assert(workers.some(url=>/json\.worker/.test(url)),'o Monaco abriu sem o worker dele: '+workers.join(', '));
  assert(workers.every(url=>new URL(url).protocol===new URL(testPage.url()).protocol),workers.join(', '));

  // Todo worker do build carrega com a política que vem na resposta. Os fluxos deles rodam na suíte.
  const files=(await fs.readdir(path.join(repositoryRoot,'dist/assets'))).filter(name=>/worker.*\.js$/.test(name));
  assert(files.length>=6,files.join(', '));
  assert.deepEqual(await testPage.evaluate(files=>Promise.all(files.map(file=>new Promise(resolve=>{
   const worker=new Worker(new URL('assets/'+file,location.href),{type:'module'});
   worker.onerror=event=>resolve(file+': '+event.message);
   setTimeout(()=>{worker.terminate();resolve(null);},1500);
  }))).then(rows=>rows.filter(Boolean)),files),[]);

  const headers=await testPage.evaluate(file=>fetch('assets/'+file).then(reply=>({type:reply.headers.get('content-type'),policy:reply.headers.get('content-security-policy')})),files[0]);
  assert.match(headers.type,/^text\/javascript/);
  assert.match(headers.policy,/script-src 'self'/);
  assert((await testPage.evaluate(()=>[...document.fonts].filter(face=>face.status==='loaded').map(face=>face.family))).length>0,'nenhuma fonte carregou');
  assert.deepEqual(problems,[]);
  assert.equal(await testPage.evaluate(()=>typeof window.studioTest),'object');
 }finally{await close(testApp);}
 console.log('renderer-security-ui ok');
}finally{
 await fs.rm(temp,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
}
