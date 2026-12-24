// BLD-18: resource-sources.json danificado não trava a abertura nem some em silêncio.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {InterfaceLanguage} from '../src/i18n.js';

const require=createRequire(import.meta.url);
const {loadEditorLibrary,loadResourceSettings,saveEditorLibrary,normalizeResourceSettings,saveResourceSettings,sourceProblem}=require('../settings-store.cjs');

async function profile(t){
 const folder=await fs.mkdtemp(path.join(os.tmpdir(),'studio-settings-'));
 t.after(()=>fs.rm(folder,{recursive:true,force:true}));
 return path.join(folder,'resource-sources.json');
}

test('sem arquivo, o perfil começa vazio e sem aviso',async t=>{
 const file=await profile(t);
 assert.deepEqual(await loadResourceSettings(file),{settings:{sources:[]},warning:null});
});

for(const [label,text] of Object.entries({
 'nulo':'null',
 'lista':'[]',
 'número':'5',
 'sources com tipo errado':'{"sources":5}',
 'truncado':'{"sources":[{"root":"C:/x"',
 'vazio':'',
}))
 test(`${label}: abre com a forma padrão, avisa e guarda o original`,async t=>{
  const file=await profile(t);
  await fs.writeFile(file,text);
  const {settings,warning}=await loadResourceSettings(file);
  assert.deepEqual(settings.sources,[]);
  assert.match(warning,/danificado/);
  assert.match(warning,/Adicione de novo em Recursos/);
  assert.equal(await fs.readFile(file+'.danificado','utf8'),text);
 });

test('biblioteca de layouts com forma errada abre vazia e guarda o que é válido',async t=>{
 const file=await profile(t),empty={presets:[],templates:[]};
 assert.deepEqual(await loadEditorLibrary(file),empty,'sem arquivo');
 for(const [text,expected] of [
  ['null',empty],
  ['[]',empty],
  ['5',empty],
  ['{"presets":5,"templates":"x"}',empty],
  ['{"presets":[',empty],
  ['{"presets":[1,null,{"name":"a"}],"templates":[{"name":"b"}],"inventories":7}',{presets:[{name:'a'}],templates:[{name:'b'}]}],
  ['{"presets":[],"templates":[],"inventories":[3,{"name":"c"}],"outro":true}',{presets:[],templates:[],inventories:[{name:'c'}],outro:true}],
 ]){
  await fs.writeFile(file,text);
  assert.deepEqual(await loadEditorLibrary(file),expected,text);
 }
});

test('biblioteca de layouts em UTF-16 abre e o que se salva nela continua ao reabrir',async t=>{
 const file=await profile(t);
 await fs.writeFile(file,Buffer.concat([Buffer.from([0xff,0xfe]),Buffer.from(JSON.stringify({presets:[{name:'velho'}],templates:[]}),'utf16le')]));
 assert.deepEqual((await loadEditorLibrary(file)).presets,[{name:'velho'}],'lê o arquivo UTF-16 que já existe');
 await saveEditorLibrary(file,{presets:[{name:'novo'}],templates:[]});
 assert.equal((await fs.readFile(file)).subarray(0,2).toString('hex'),'7b0a','o arquivo do aplicativo volta a UTF-8');
 assert.deepEqual((await loadEditorLibrary(file)).presets,[{name:'novo'}],'o preset salvo continua ao reabrir');
});

test('pasta salva que sumiu vira aviso sem erro técnico',()=>{
 const missing=sourceProblem('Z:/pack',Object.assign(Error("ENOENT: no such file or directory, realpath 'Z:/pack'"),{code:'ENOENT'}));
 assert.match(missing,/não foi encontrada/);
 assert.match(missing,/Pasta: Z:\/pack$/);
 assert.match(missing,/disco externo/);
 assert.match(missing,/remova em Recursos/);
 assert.doesNotMatch(missing,/ENOENT|realpath/);
 assert.match(sourceProblem('Z:/pack',Object.assign(Error('sem permissão'),{code:'EACCES'})),/Não foi possível ler a pasta de recursos Z:\/pack: sem permissão/);
});

test('falha crua do sistema sai na frase de sempre, sem o texto do sistema',()=>{
 const raw=code=>Object.assign(Error(code+": raw system text, scandir 'Z:\\pack'"),{code,syscall:'scandir',path:'Z:\\pack'});
 const denied=sourceProblem('Z:/pack',raw('EACCES'));
 assert.match(denied,/^Não foi possível abrir: falta permissão/);
 assert.match(denied,/ · pack$/);
 assert.doesNotMatch(denied,/EACCES|raw system text|scandir/);
 assert.match(sourceProblem('Z:/pack',raw('ENOENT')),/Pasta: Z:\/pack$/,'pasta que sumiu continua com o texto próprio');
 assert.match(sourceProblem('Z:/pack',Error('Pasta muito grande.')),/ler a pasta de recursos Z:\/pack: Pasta muito grande\.$/,'o que o aplicativo escreveu continua com o caminho');
});

test('em inglês, o texto da pasta perdida é traduzido e o caminho fica como está',()=>{
 const t=text=>InterfaceLanguage.prototype.t.call({locale:'en-US'},text);
 assert.equal(t('Indisponível'),'Unavailable');
 assert.match(t(sourceProblem('Z:/pack',{code:'ENOENT'})),/^A saved resource folder was not found\..* Folder: Z:\/pack$/);
});

test('a cópia .bak boa volta quando o arquivo principal está truncado',async t=>{
 const file=await profile(t);
 await fs.writeFile(file+'.bak',JSON.stringify({sources:[{root:'C:/pack',mount:'ui'}],vanillaId:'library-abc'}));
 await fs.writeFile(file,'{"sources":[{"ro');
 const {settings,warning}=await loadResourceSettings(file);
 assert.deepEqual(settings.sources,[{root:'C:/pack',mount:'ui'}]);
 assert.equal(settings.vanillaId,'library-abc');
 assert.match(warning,/última cópia boa/);
});

test('o aviso aparece uma vez: depois dele o perfil está são',async t=>{
 const restored=await profile(t);
 await fs.writeFile(restored+'.bak',JSON.stringify({sources:[{root:'C:/pack'}]}));
 await fs.writeFile(restored,'{"sou');
 await loadResourceSettings(restored);
 assert.deepEqual(await loadResourceSettings(restored),{settings:{sources:[{root:'C:/pack'}]},warning:null});
 assert.equal(await fs.readFile(restored+'.danificado','utf8'),'{"sou');
 const lost=await profile(t);
 await fs.writeFile(lost,'{"sou');
 await loadResourceSettings(lost);
 assert.deepEqual(await loadResourceSettings(lost),{settings:{sources:[]},warning:null});
 assert.equal(await fs.readFile(lost+'.danificado','utf8'),'{"sou');
});

// O perfil é do aplicativo: a regra de nunca gravar por cima de arquivo que não é texto não vale para ele.
for(const [label,bytes] of Object.entries({
 'bytes que não são texto':Buffer.from([0xff,0x00,0x80,0x7b,0xc3]),
 'UTF-16':Buffer.concat([Buffer.from([0xff,0xfe]),Buffer.from('{"sources":[]}','utf16le')]),
}))
 test(`${label}: o perfil danificado volta a gravar e não avisa de novo`,async t=>{
  const file=await profile(t);
  await fs.writeFile(file,bytes);
  assert.match((await loadResourceSettings(file)).warning,/Adicione de novo em Recursos/);
  assert.deepEqual(await fs.readFile(file+'.danificado'),bytes);
  assert.deepEqual(await loadResourceSettings(file),{settings:{sources:[]},warning:null});
  await saveResourceSettings(file,{sources:[{root:'C:/pack'}]});
  assert.deepEqual(await loadResourceSettings(file),{settings:{sources:[{root:'C:/pack'}]},warning:null});
 });

test('cada campo inválido sai sozinho, e o resto do perfil continua',()=>{
 const {settings,damaged}=normalizeResourceSettings({
  sources:[{root:'C:/bom'},{root:5},null,{root:'C:/mount',mount:7}],
  vanillaPath:7,vanillaId:'library-1',outro:{manter:true},
 });
 assert.equal(damaged,true);
 assert.deepEqual(settings,{sources:[{root:'C:/bom'}],vanillaId:'library-1',outro:{manter:true}});
});

test('perfil válido passa intacto e sem aviso, mesmo com BOM',async t=>{
 const file=await profile(t),value={sources:[{root:'C:/a',mount:'textures/ui'}],vanillaPath:'C:/samples',novo:1};
 await fs.writeFile(file,'\uFEFF'+JSON.stringify(value));
 assert.deepEqual(await loadResourceSettings(file),{settings:value,warning:null});
 await assert.rejects(fs.stat(file+'.danificado'));
});

test('gravar é atômico e deixa a versão anterior no .bak',async t=>{
 const file=await profile(t);
 await saveResourceSettings(file,{sources:[{root:'C:/primeiro'}]});
 await saveResourceSettings(file,{sources:[{root:'C:/segundo'}]});
 assert.equal(JSON.parse(await fs.readFile(file,'utf8')).sources[0].root,'C:/segundo');
 assert.equal(JSON.parse(await fs.readFile(file+'.bak','utf8')).sources[0].root,'C:/primeiro');
 assert.deepEqual((await fs.readdir(path.dirname(file))).filter(name=>name.endsWith('.tmp')),[]);
});
