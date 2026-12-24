// BLD-03: sem as fontes do jogo a prévia cai em Noto Sans com aviso, e a pessoa adiciona as dela.
// STUDIO_NO_DEV_FONTS imita o pacote, que não tem src/fonts.
import {_electron} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const temp=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'studio-game-fonts-')));
const profile=path.join(temp,'perfil'),fonts=path.join(profile,'fonts');
await fs.mkdir(profile,{recursive:true});
const noto=await fs.readFile('src/fonts/NotoSans-Regular.woff2');
const environment=extra=>{const env={...process.env,STUDIO_TEST:'1',...extra};delete env.ELECTRON_RUN_AS_NODE;return env;};
async function open(extra={STUDIO_NO_DEV_FONTS:'1'}){
 const app=await _electron.launch({args:['.','--user-data-dir='+profile],env:environment(extra)});
 const page=await app.firstWindow();
 const failures=[];page.on('pageerror',error=>failures.push(error.message));
 await page.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
 return {app,page,failures};
}
const closing=async app=>{await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(window=>window.destroy())).catch(()=>{});await app.close();};
const families=page=>page.evaluate(()=>[...document.fonts].filter(face=>face.status==='loaded').map(face=>face.family.replace(/"/g,'')));
const widths=page=>page.evaluate(()=>{
 const ctx=document.createElement('canvas').getContext('2d'),text='Inventário 123 mnbvcxz';
 const measure=font=>{ctx.font=font;return ctx.measureText(text).width;};
 return {
  fallback:measure("20px MinecraftSeven, MinecraftNoto, 'Segoe UI', sans-serif"),
  noto:measure('20px MinecraftNoto'),
  serif:measure('20px serif'),
 };
});
const stubOpen=(app,files)=>app.evaluate(({dialog},value)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:value});},files);
const stubChoice=(app,response)=>app.evaluate(({dialog},value)=>{globalThis.__questions=[];dialog.showMessageBox=async(_window,options)=>{globalThis.__questions.push(options.message);return{response:value};};},response);

let run;
try{
 // Primeira abertura, como no pacote: sem fonte do jogo, com aviso e sem serifa.
 run=await open();
 const {app,page}=run;
 const warning=page.locator('#game-fonts-warning');
 assert.equal(await warning.textContent(),'Fontes substitutas');
 const announced=await page.locator('#toast').textContent();
 assert.match(announced,/Noto Sans porque faltam fontes do jogo/);
 // Ao abrir, a tela Início cobre o rodapé. O caminho indicado precisa existir nela.
 assert.match(announced,/Configurações > Fontes do jogo/);
 assert.doesNotMatch(announced,/rodapé/);
 const loaded=await families(page);
 assert(loaded.includes('MinecraftNoto'),'a Noto Sans vem com o aplicativo');
 assert(!loaded.some(family=>/Minecraft(Seven|Five|Ten)/.test(family)));
 const width=await widths(page);
 assert.equal(width.fallback,width.noto,'sem a Seven, o texto mede como Noto Sans');
 assert.notEqual(width.fallback,width.serif,'a prévia não pode cair em fonte com serifa');

 // Configurações leva ao mesmo diálogo do rodapé, que mostra o que falta.
 await page.evaluate(()=>document.getElementById('settings').click());
 await page.getByRole('button',{name:'Gerenciar fontes do jogo',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Fontes do jogo',exact:true});
 await dialog.waitFor();
 assert.match(await dialog.textContent(),/direitos autorais/);
 assert.equal(await dialog.locator('li[data-state=missing]').count(),3);
 assert.match(await dialog.locator('li[data-family=MinecraftSeven]').textContent(),/Faltando: usando Noto Sans/);

 // Arquivo sem pista nenhuma: a pessoa escolhe o papel dele. O teste usa bytes da Noto, a única fonte real no git.
 const anonymous=path.join(temp,'qualquer.woff2');await fs.writeFile(anonymous,noto);
 await stubOpen(app,[anonymous]);await stubChoice(app,0);
 await dialog.getByRole('button',{name:'Adicionar fontes',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.game-fonts-dialog li[data-family=MinecraftSeven]')?.dataset.state==='ok');
 assert.deepEqual(await app.evaluate(()=>globalThis.__questions),['Qual fonte do jogo é qualquer.woff2?']);
 assert.deepEqual(await fs.readdir(fonts),['MinecraftSeven.woff2']);
 assert.match(await dialog.locator('.game-fonts-status').textContent(),/Fontes adicionadas: 1/);
 assert((await families(page)).includes('MinecraftSeven'));

 // Nome reconhecido não pergunta nada, arquivo ruim é recusado com motivo e o resto entra.
 const named=path.join(temp,'Minecraft-Five.woff2'),broken=path.join(temp,'MinecraftTen.ttf');
 await fs.writeFile(named,noto);await fs.writeFile(broken,'isto não é uma fonte');
 await stubOpen(app,[named,broken]);await stubChoice(app,3);
 await dialog.getByRole('button',{name:'Adicionar fontes',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.game-fonts-dialog li[data-family=MinecraftFive]')?.dataset.state==='ok');
 assert.deepEqual(await app.evaluate(()=>globalThis.__questions),[]);
 assert.match(await dialog.locator('.game-fonts-status').textContent(),/MinecraftTen\.ttf está danificado/);
 assert.equal(await dialog.locator('li[data-family=MinecraftTen]').getAttribute('data-state'),'missing');
 assert.equal(await warning.count(),1,'ainda falta a Ten');

 // Fonte com nomes legíveis e glifos ruins passa pela leitura e é recusada pelo navegador: não conta como adicionada.
 const header=Buffer.alloc(12+16),table=Buffer.alloc(6);
 header.writeUInt32BE(0x00010000,0);header.writeUInt16BE(1,4);header.write('name',12,'latin1');header.writeUInt32BE(header.length,20);header.writeUInt32BE(table.length,24);
 const hollow=path.join(temp,'Minecraft Ten.ttf');await fs.writeFile(hollow,Buffer.concat([header,table]));
 await stubOpen(app,[hollow]);
 await dialog.getByRole('button',{name:'Adicionar fontes',exact:true}).click();
 // O status anterior também citava a Ten: sem excluir o texto dele, a leitura pegaria a mensagem velha.
 await dialog.locator('.game-fonts-status').filter({hasText:'MinecraftTen.ttf está danificado',hasNotText:'Fontes adicionadas'}).waitFor();
 assert.equal(await dialog.locator('li[data-family=MinecraftTen]').getAttribute('data-state'),'missing');

 // Com as três no lugar, o aviso some.
 const ten=path.join(temp,'MinecraftTen.woff2');await fs.writeFile(ten,noto);
 await stubOpen(app,[ten]);
 await dialog.getByRole('button',{name:'Adicionar fontes',exact:true}).click();
 await page.waitForFunction(()=>!document.querySelector('#game-fonts-warning'));
 assert.deepEqual((await fs.readdir(fonts)).sort(),['MinecraftFive.woff2','MinecraftSeven.woff2','MinecraftTen.woff2']);
 await closing(app);run=null;

 // As fontes continuam depois de reabrir, e o worker de preparação recebe os bytes delas.
 run=await open();
 assert.equal(await run.page.locator('#game-fonts-warning').count(),0);
 assert.doesNotMatch(await run.page.locator('#toast').textContent(),/faltam fontes/);
 const again=await families(run.page);
 for(const family of ['MinecraftSeven','MinecraftFive','MinecraftTen'])assert(again.includes(family),family);
 const sent=await run.page.evaluate(async()=>{
  const messages=[],original=Worker.prototype.postMessage;
  Worker.prototype.postMessage=function(message,...rest){
   if(message?.type==='init')messages.push(message.fonts.map(font=>[font.family,font.data?.byteLength||0]));
   return original.call(this,message,...rest);
  };
  const text=JSON.stringify({namespace:'fontes',main:{type:'panel',size:[100,100],controls:[{texto:{type:'label',text:'Olá'}}]}});
  await window.studioTest.prepareOpen(()=>window.studioTest.addDocument({text}));
  Worker.prototype.postMessage=original;
  return messages;
 });
 assert(sent.length,'a abertura preparada deveria iniciar o worker');
 const bytes=Object.fromEntries(sent.at(-1));
 for(const family of ['MinecraftSeven','MinecraftFive','MinecraftTen'])assert(bytes[family]>1000,family);
 assert.deepEqual(run.failures,[]);
 await closing(run.app);run=null;

 // Arquivo danificado na pasta não impede a abertura: fica de fora e o diálogo explica.
 await fs.writeFile(path.join(fonts,'MinecraftTen.woff2'),'lixo');
 run=await open();
 assert.equal(await run.page.locator('#game-fonts-warning').count(),1);
 await run.page.evaluate(()=>document.getElementById('game-fonts-warning').click());
 const damaged=run.page.getByRole('dialog',{name:'Fontes do jogo',exact:true});
 await damaged.waitFor();
 assert.match(await damaged.locator('.game-fonts-status').textContent(),/MinecraftTen\.woff2 está danificado/);
 await closing(run.app);run=null;

 // Em desenvolvimento, src/fonts continua valendo, quando a pessoa tem as fontes ali.
 await fs.rm(fonts,{recursive:true,force:true});
 const developer=await fs.stat('src/fonts/Minecraft-Seven_v2.woff2').then(()=>true,()=>false);
 if(developer){
  run=await open({});
  assert.equal(await run.page.locator('#game-fonts-warning').count(),0);
  assert((await families(run.page)).includes('MinecraftSeven'));
  await closing(run.app);run=null;
 }else console.log('src/fonts sem as fontes do jogo: o caso de desenvolvimento não rodou.');
 console.log('game-fonts-ui ok');
}finally{
 if(run)await closing(run.app).catch(()=>{});
 await fs.rm(temp,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
}
