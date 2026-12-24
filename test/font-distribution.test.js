// BLD-03: Seven, Five e Ten ficam fora da distribuição, a guarda barra quem escapar e o texto da prévia
// nunca cai em fonte com serifa. As fontes de teste são sintéticas: o repositório não tem as do jogo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {gameFonts,recognizeGameFont} from '../game-font-catalog.mjs';
import {textStyle,PREVIEW_FONT_FALLBACK} from '../src/text.js';

const require=createRequire(import.meta.url);
const {fontFormat,readFontNames}=require('../font-metadata.cjs');
const {enforceFontGuard,findProprietaryFonts}=require('../scripts/font-guard.cjs');
const {inspectFont,installGameFont,readGameFonts}=require('../game-fonts.cjs');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

// Tabela name com os registros pedidos, em UTF-16BE como no Windows (plataforma 3, inglês americano).
function nameTable(names){
 const rows=Object.entries(names).map(([id,text])=>[Number(id),Buffer.from(text,'utf16le').swap16()]);
 const header=Buffer.alloc(6+rows.length*12);
 header.writeUInt16BE(rows.length,2);header.writeUInt16BE(header.length,4);
 let offset=0;
 rows.forEach(([id,bytes],index)=>{
  const row=6+index*12;
  header.writeUInt16BE(3,row);header.writeUInt16BE(1,row+2);header.writeUInt16BE(0x409,row+4);
  header.writeUInt16BE(id,row+6);header.writeUInt16BE(bytes.length,row+8);header.writeUInt16BE(offset,row+10);
  offset+=bytes.length;
 });
 return Buffer.concat([header,...rows.map(row=>row[1])]);
}
function ttf(names,signature=0x00010000){
 const table=nameTable(names),head=Buffer.alloc(12+16);
 head.writeUInt32BE(signature,0);head.writeUInt16BE(1,4);
 head.write('name',12,'latin1');head.writeUInt32BE(head.length,20);head.writeUInt32BE(table.length,24);
 return Buffer.concat([head,table]);
}
function woff(names){
 const table=nameTable(names),packed=zlib.deflateSync(table),head=Buffer.alloc(44+20);
 head.write('wOFF',0,'latin1');head.writeUInt32BE(0x00010000,4);head.writeUInt16BE(1,12);
 head.write('name',44,'latin1');head.writeUInt32BE(head.length,48);head.writeUInt32BE(packed.length,52);head.writeUInt32BE(table.length,56);
 return Buffer.concat([head,packed]);
}
// Uma tabela cmap antes da name prova que a posição é calculada pelo diretório da fonte.
function woff2(names){
 const table=nameTable(names),other=Buffer.from('tabela anterior'),packed=zlib.brotliCompressSync(Buffer.concat([other,table]));
 const head=Buffer.alloc(48);
 head.write('wOF2',0,'latin1');head.writeUInt32BE(0x00010000,4);head.writeUInt16BE(2,12);head.writeUInt32BE(packed.length,20);
 const base128=value=>{const out=[value&127];for(let rest=value>>7;rest;rest>>=7)out.unshift((rest&127)|128);return out;};
 return Buffer.concat([head,Buffer.from([0,...base128(other.length),5,...base128(table.length)]),packed]);
}
const mojang={0:'(c) 2015-2020 Mojang AB. All rights reserved.',1:'Minecraft Seven v2',6:'MinecraftSevenv2-Regular'};
const ten={1:'Minecraft Ten',6:'MinecraftTen'};
const noto={0:'Copyright 2015 Google Inc. All Rights Reserved.',1:'Noto Sans',6:'NotoSans-Regular',13:'This Font Software is licensed under the SIL Open Font License, Version 1.1.'};
const codicon={1:'codicon',6:'codicon'};

async function folder(t){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'studio-fonts-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 return dir;
}

test('lê os nomes de TTF, OTF, WOFF e WOFF2',()=>{
 for(const [format,bytes] of [['ttf',ttf(mojang)],['otf',ttf(mojang,0x4f54544f)],['woff',woff(mojang)],['woff2',woff2(mojang)]]){
  assert.equal(fontFormat(bytes),format);
  assert.equal(readFontNames(bytes).names[0],mojang[0]);
  assert.equal(readFontNames(bytes).names[1],mojang[1]);
 }
 assert.throws(()=>readFontNames(Buffer.from('isto não é uma fonte')),/Não é um arquivo de fonte/);
});

test('reconhece a fonte pelos nomes internos antes do nome do arquivo',()=>{
 assert.equal(recognizeGameFont({file:'Minecraft-Seven_v2.woff2'}),'MinecraftSeven');
 assert.equal(recognizeGameFont({file:'Minecraft-Fivev2.woff2'}),'MinecraftFive');
 assert.equal(recognizeGameFont({file:'MinecraftTen.ttf'}),'MinecraftTen');
 assert.equal(recognizeGameFont({file:'renomeada.ttf',names:ten}),'MinecraftTen');
 assert.equal(recognizeGameFont({file:'MinecraftSeven.ttf',names:ten}),'MinecraftTen');
 assert.equal(recognizeGameFont({file:'extended-ten.ttf',names:noto}),null);
 assert.deepEqual(gameFonts.map(row=>row.family),['MinecraftSeven','MinecraftFive','MinecraftTen']);
});

test('a guarda reprova copyright da Mojang, nome Minecraft e fonte embutida em CSS, e aceita as livres',async t=>{
 const dist=await folder(t);
 await fs.mkdir(path.join(dist,'assets'));
 await fs.writeFile(path.join(dist,'assets/index-abc.woff2'),woff2(mojang));
 await fs.writeFile(path.join(dist,'assets/sem-nome-util.ttf'),ttf(ten));
 await fs.writeFile(path.join(dist,'assets/MinecraftQualquer-x.woff2'),woff2(noto));
 await fs.writeFile(path.join(dist,'assets/quebrada.woff2'),Buffer.from('wOF2 quebrada'));
 await fs.writeFile(path.join(dist,'assets/NotoSans-Regular-abc.woff2'),woff2(noto));
 await fs.writeFile(path.join(dist,'assets/codicon-abc.ttf'),ttf(codicon));
 await fs.writeFile(path.join(dist,'assets/index.css'),`@font-face{font-family:x;src:url(data:font/woff2;base64,${woff2(mojang).toString('base64')})}`);
 const found=await findProprietaryFonts(dist);
 assert.deepEqual(found.map(row=>row.file).sort(),['assets/MinecraftQualquer-x.woff2','assets/index-abc.woff2','assets/index.css','assets/quebrada.woff2','assets/sem-nome-util.ttf']);
 assert.match(found.find(row=>row.file==='assets/index-abc.woff2').reason,/Mojang AB/);
});

test('sem a variável o empacotamento para, e com ela avisa que é build pessoal',async t=>{
 const dist=await folder(t);
 await fs.writeFile(path.join(dist,'a.ttf'),ttf(mojang));
 await assert.rejects(enforceFontGuard(dist,{env:{}}),/não podem entrar na distribuição[\s\S]*a\.ttf/);
 const logs=[];
 const result=await enforceFontGuard(dist,{env:{BEDROCK_UI_EMBED_FONTS:'1'},log:text=>logs.push(text)});
 assert.equal(result.personal,true);
 assert.match(logs[0],/Não distribua este arquivo/);
 await fs.rm(path.join(dist,'a.ttf'));
 await fs.writeFile(path.join(dist,'b.ttf'),ttf(noto));
 assert.deepEqual(await enforceFontGuard(dist,{env:{}}),{offenders:[],personal:false});
});

test('sem dist, a guarda diz o que fazer',async t=>{
 const dir=await folder(t);
 await assert.rejects(enforceFontGuard(path.join(dir,'dist'),{env:{}}),/Falta a pasta dist\. Rode pnpm build/);
});

test('build-beta e build-portable passam pela guarda antes de empacotar',async()=>{
 for(const file of ['build-beta.cjs','build-portable.cjs']){
  const text=await fs.readFile(path.join(root,file),'utf8'),guard=text.indexOf('enforceFontGuard'),build=text.indexOf("require('electron-builder')");
  assert(guard>0&&guard<build,file);
 }
});

test('nenhum CSS de distribuição aponta para as fontes do jogo',async()=>{
 const css=(await fs.readdir(path.join(root,'src'))).filter(name=>name.endsWith('.css')&&name!=='embedded-fonts.css');
 for(const name of css)assert.doesNotMatch(await fs.readFile(path.join(root,'src',name),'utf8'),/url\([^)]*(?:Minecraft|fonts\/Minecraft)/i,name);
 const manifest=JSON.parse(await fs.readFile(path.join(root,'package.json'),'utf8'));
 assert(!manifest.build.files.some(entry=>/^src\b/.test(entry)),'src/ não pode ir para o pacote');
});

test('o git leva a Noto Sans e não leva as fontes do jogo',async()=>{
 const ignore=await fs.readFile(path.join(root,'.gitignore'),'utf8');
 assert.match(ignore,/^!src\/fonts\/NotoSans-Regular\.woff2\r?$/m);
 const bytes=await fs.readFile(path.join(root,'src/fonts/NotoSans-Regular.woff2'));
 assert.equal(readFontNames(bytes).names[1],'Noto Sans');
 assert.match(readFontNames(bytes).names[13],/SIL Open Font License/);
});

test('toda família da prévia cai em Noto Sans, depois numa fonte sem serifa do sistema',()=>{
 for(const font_type of [undefined,'default','MinecraftTen','MinecraftFive','smooth','rune']){
  const {font}=textStyle({font_type});
  assert(font.endsWith(PREVIEW_FONT_FALLBACK),font);
 }
 assert.match(PREVIEW_FONT_FALLBACK,/^MinecraftNoto, .*sans-serif$/);
 assert.equal(textStyle({font_type:'smooth'}).font,'10px '+PREVIEW_FONT_FALLBACK);
 assert.equal(textStyle({font_type:'MinecraftTen',bold:true,font_size:'large'}).font,'bold 16px MinecraftTen, StudioDisplay, '+PREVIEW_FONT_FALLBACK);
 assert.equal(textStyle({font_type:'default'}).font,'10px MinecraftSeven, StudioPixel, '+PREVIEW_FONT_FALLBACK);
 assert.equal(textStyle({font_type:'MinecraftFive'}).font,'10px MinecraftFive, StudioPixel, '+PREVIEW_FONT_FALLBACK);
});

test('a fonte da pessoa vale mais que a de desenvolvimento, e o que não serve é relatado',async t=>{
 const user=await folder(t),dev=await folder(t);
 await fs.writeFile(path.join(user,'MinecraftSeven.ttf'),ttf(mojang));
 await fs.writeFile(path.join(user,'estranha.ttf'),ttf(noto));
 await fs.writeFile(path.join(user,'MinecraftFive.woff2'),Buffer.from('lixo sem assinatura'));
 await fs.writeFile(path.join(user,'leia-me.txt'),'não é fonte');
 await fs.writeFile(path.join(dev,'Minecraft-Seven_v2.woff2'),woff2(mojang));
 await fs.writeFile(path.join(dev,'MinecraftTen.ttf'),ttf(ten));
 await fs.writeFile(path.join(dev,'NotoSans-Regular.woff2'),woff2(noto));
 const {fonts,ignored}=await readGameFonts([{folder:user,origin:'user'},{folder:dev,origin:'dev'},{folder:path.join(dev,'sem-pasta'),origin:'dev'}]);
 assert.deepEqual(fonts.map(({family,origin,file})=>[family,origin,file]).sort(),[['MinecraftSeven','user','MinecraftSeven.ttf'],['MinecraftTen','dev','MinecraftTen.ttf']]);
 assert(fonts[0].data instanceof Uint8Array);
 assert.deepEqual(ignored.map(row=>[row.file,row.reason]).sort(),[['MinecraftFive.woff2','invalid'],['estranha.ttf','not-game-font']]);
});

test('instalar copia com nome padronizado e troca a versão anterior',async t=>{
 const dir=await folder(t),user=path.join(dir,'fonts'),source=path.join(dir,'Minha Fonte.TTF'),other=path.join(dir,'outra.woff2');
 await fs.writeFile(source,ttf(mojang));await fs.writeFile(other,woff2(mojang));
 assert.equal((await inspectFont(source)).family,'MinecraftSeven');
 await installGameFont(user,source,'MinecraftSeven');
 assert.deepEqual(await fs.readdir(user),['MinecraftSeven.ttf']);
 await installGameFont(user,other,'MinecraftSeven');
 assert.deepEqual(await fs.readdir(user),['MinecraftSeven.woff2']);
 await assert.rejects(installGameFont(user,other,'Comic'),/desconhecida/);
});

test('arquivo que não é fonte explica o problema',async t=>{
 const dir=await folder(t),text=path.join(dir,'nota.txt'),broken=path.join(dir,'quebrada.ttf');
 await fs.writeFile(text,'x');await fs.writeFile(broken,'não é fonte nenhuma');
 await assert.rejects(inspectFont(text),/nota\.txt não é uma fonte/);
 await assert.rejects(inspectFont(broken),/quebrada\.ttf está danificado/);
});
