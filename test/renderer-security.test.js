// BLD-09: as regras do protocolo próprio, das permissões e da entrada do IPC, sem abrir o Electron.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const security=require('../renderer-security.cjs');
const {appOrigin,rendererFile,rendererHandler,isAppAddress,permissionAllowed,isTrustedSender,guardIpc,contentSecurityPolicy,applyPermissionPolicy}=security;
const root=path.resolve('fixture-dist');

test('rendererFile só devolve arquivo de dentro de dist',()=>{
 assert.equal(rendererFile(root,appOrigin+'/index.html'),path.join(root,'index.html'));
 assert.equal(rendererFile(root,appOrigin+'/'),path.join(root,'index.html'));
 assert.equal(rendererFile(root,appOrigin+'/assets/index-a1.js?v=1#x'),path.join(root,'assets/index-a1.js'));
 assert.equal(rendererFile(root,appOrigin+'/assets/com%20espa%C3%A7o.png'),path.join(root,'assets/com espaço.png'));
 // O URL já resolve estes pontos: o caminho nunca sobe, e sem o arquivo em dist a resposta é 404.
 for(const address of [appOrigin+'/../main.cjs',appOrigin+'/assets/../../main.cjs',appOrigin+'/%2e%2e/main.cjs'])assert.equal(rendererFile(root,address),path.join(root,'main.cjs'),address);
 for(const address of [
  appOrigin+'/..%2fmain.cjs',
  appOrigin+'/..%5cmain.cjs',
  appOrigin+'/assets%5c..%5c..%5cmain.cjs',
  appOrigin+'/C:/Windows/win.ini',
  appOrigin+'/C%3A/Windows/win.ini',
  appOrigin+'/%00.txt',
  appOrigin+'/%E0%A4%A',
  'bedrock-ui://outro/index.html',
  'file:///C:/Windows/win.ini',
  'https://example.com/index.html',
  'não é endereço',
 ])assert.equal(rendererFile(root,address),null,address);
});

test('o handler responde com tipo certo, política de segurança e 404 para o que não existe',async t=>{
 const dist=await fs.mkdtemp(path.join(os.tmpdir(),'bui-protocol-'));
 t.after(()=>fs.rm(dist,{recursive:true,force:true}));
 await fs.mkdir(path.join(dist,'assets'));
 await fs.writeFile(path.join(dist,'index.html'),'<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; img-src data:">');
 await fs.writeFile(path.join(dist,'assets/app.js'),'export {}');
 await fs.writeFile(path.join(dist,'assets/font.woff2'),'x');
 await fs.writeFile(path.join(dist,'assets/dado.bin'),'x');
 await fs.writeFile(path.join(path.dirname(dist),path.basename(dist)+'-vizinho.txt'),'fora').catch(()=>{});
 t.after(()=>fs.rm(path.join(path.dirname(dist),path.basename(dist)+'-vizinho.txt'),{force:true}));
 const handler=rendererHandler(dist),get=address=>handler({method:'GET',url:appOrigin+address});

 const script=await get('/assets/app.js');
 assert.equal(script.status,200);
 assert.equal(script.headers.get('content-type'),'text/javascript; charset=utf-8');
 assert.equal(script.headers.get('content-security-policy'),"default-src 'self'; img-src data:");
 assert.equal(script.headers.get('x-content-type-options'),'nosniff');
 assert.equal(await script.text(),'export {}');
 assert.equal((await get('/assets/font.woff2')).headers.get('content-type'),'font/woff2');
 assert.equal((await get('/assets/dado.bin')).headers.get('content-type'),'application/octet-stream');
 assert.equal((await get('/index.html')).headers.get('content-type'),'text/html; charset=utf-8');

 for(const missing of ['/nada.js','/assets','/../'+path.basename(dist)+'-vizinho.txt'])assert.equal((await get(missing)).status,404,missing);
 assert.equal((await handler({method:'POST',url:appOrigin+'/index.html'})).status,405);
});

test('a política vem da meta do index.html, com a saída segura quando ela falta',()=>{
 assert.equal(contentSecurityPolicy('<meta http-equiv="Content-Security-Policy" content="default-src \'none\'">'),"default-src 'none'");
 assert.equal(contentSecurityPolicy('<html></html>'),"default-src 'self'");
});

test('permissão: só copiar e colar, só para o próprio aplicativo',()=>{
 assert.equal(permissionAllowed('clipboard-read',appOrigin+'/'),true);
 assert.equal(permissionAllowed('clipboard-sanitized-write',appOrigin+'/index.html'),true);
 assert.equal(permissionAllowed('clipboard-read','https://example.com/'),false);
 assert.equal(permissionAllowed('clipboard-read','file:///C:/x.html'),false);
 assert.equal(permissionAllowed('clipboard-read',''),false);
 assert.equal(permissionAllowed('clipboard-read',undefined),false);
 for(const name of ['notifications','geolocation','media','midi','midiSysex','pointerLock','fullscreen','openExternal','hid','serial','usb','unknown'])assert.equal(permissionAllowed(name,appOrigin+'/'),false,name);
});

test('applyPermissionPolicy instala os três gerenciadores',()=>{
 const installed={};
 applyPermissionPolicy({
  setPermissionRequestHandler:handler=>{installed.request=handler;},
  setPermissionCheckHandler:handler=>{installed.check=handler;},
  setDevicePermissionHandler:handler=>{installed.device=handler;},
 });
 const answer=(permission,requestingUrl)=>{let value;installed.request(null,permission,granted=>{value=granted;},{requestingUrl});return value;};
 assert.equal(answer('notifications',appOrigin+'/'),false);
 assert.equal(answer('clipboard-read',appOrigin+'/'),true);
 assert.equal(installed.check(null,'geolocation',appOrigin+'/'),false);
 assert.equal(installed.check(null,'clipboard-sanitized-write',appOrigin+'/'),true);
 assert.equal(installed.device(),false);
});

const mainFrame={parent:null,url:appOrigin+'/index.html'};
const contents={};
const window={isDestroyed:()=>false,webContents:contents};

test('remetente: só o quadro de cima da janela principal, no endereço próprio',()=>{
 assert.equal(isTrustedSender({sender:contents,senderFrame:mainFrame},window),true);
 assert.equal(isTrustedSender({sender:{},senderFrame:mainFrame},window),false,'outra janela');
 assert.equal(isTrustedSender({sender:contents,senderFrame:{parent:mainFrame,url:mainFrame.url}},window),false,'iframe');
 assert.equal(isTrustedSender({sender:contents,senderFrame:{parent:null,url:'https://example.com/'}},window),false,'página fora do aplicativo');
 assert.equal(isTrustedSender({sender:contents,senderFrame:{parent:null,url:'file:///C:/x.html'}},window),false,'file://');
 assert.equal(isTrustedSender({sender:contents,senderFrame:null},window),false,'quadro que já saiu');
 assert.equal(isTrustedSender({sender:contents,senderFrame:mainFrame},undefined),false,'antes da janela');
 assert.equal(isTrustedSender({sender:contents,senderFrame:mainFrame},{isDestroyed:()=>true,webContents:contents}),false,'janela fechada');
});

test('guardIpc protege os canais registrados depois dele, sem precisar mexer em cada um',async()=>{
 const listeners=new Map();
 const ipc={on(channel,listener){listeners.set(channel,listener);return this;},handle(channel,listener){listeners.set(channel,listener);}};
 guardIpc(ipc,event=>event.trusted);
 const received=[];
 ipc.on('dirty',(_event,value)=>received.push(value));
 ipc.handle('read',(_event,file)=>'conteúdo de '+file);

 listeners.get('dirty')({trusted:false},true);
 assert.deepEqual(received,[]);
 listeners.get('dirty')({trusted:true},true);
 assert.deepEqual(received,[true]);

 assert.equal(await listeners.get('read')({trusted:true},'a.json'),'conteúdo de a.json');
 assert.throws(()=>listeners.get('read')({trusted:false},'a.json'),/não veio da janela do aplicativo/);
});

test('isAppAddress não confunde endereços parecidos',()=>{
 assert.equal(isAppAddress(appOrigin+'/x'),true);
 for(const address of ['bedrock-ui://app.exemplo/x','bedrock-ui-2://app/x','https://app/x','bedrock-ui://outro/x',null,undefined,''])assert.equal(isAppAddress(address),false,String(address));
});

test('o main registra o protocolo antes de pronto e nada de file:// sobra para carregar a interface',async()=>{
 const main=await fs.readFile('main.cjs','utf8');
 assert(main.indexOf('registerSchemesAsPrivileged')<main.indexOf('app.whenReady()'));
 assert(main.indexOf('guardIpc(ipcMain')<main.indexOf("ipcMain.on('"),'a guarda vem antes do primeiro canal');
 assert.doesNotMatch(main,/\.loadFile\(/);
});
