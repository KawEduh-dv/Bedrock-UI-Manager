// BLD-12, UX-27: a pessoa só vê o nome Bedrock UI Manager. A varredura lê as strings do código pela árvore
// sintática: identificadores técnicos, como window.studio, VariableStudio e STUDIO_TEST, ficam de fora (D27).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import * as acorn from 'acorn';

const {titleMessageBoxes}=createRequire(import.meta.url)('../dialog-title.cjs');
const oldName=/\bStudio\b|Bedrock[- ]UI[- ]Studio|STUDIO_MENU|bedrock-ui-studio|studio_ui\.json|studio-palette\.gpl|\.studio-texture\.json/;
// Identificadores preservados por D27, que aparecem dentro de strings.
const preserved=[/^bedrock-ui-studio$/];
const parser={ecmaVersion:'latest',sourceType:'module',allowHashBang:true};

async function files(folder,extension){
 const entries=await fs.readdir(folder,{recursive:true,withFileTypes:true});
 return entries.filter(entry=>entry.isFile()&&extension.test(entry.name)).map(entry=>path.join(entry.parentPath,entry.name));
}
function stringsIn(text){
 const rows=[];
 const walk=node=>{
  if(!node||typeof node.type!=='string')return;
  if(node.type==='Literal'&&typeof node.value==='string')rows.push(node.value);
  if(node.type==='TemplateElement')rows.push(node.value.cooked??node.value.raw);
  for(const value of Object.values(node)){
   if(Array.isArray(value))value.forEach(walk);
   else if(value&&typeof value==='object')walk(value);
  }
 };
 walk(acorn.parse(text,parser));
 return rows;
}
const offenders=rows=>rows.filter(text=>oldName.test(text)&&!preserved.some(rule=>rule.test(text)));

test('nenhuma string do código mostra o nome antigo',async()=>{
 const report={};
 const sources=[...await files('src',/\.js$/),...(await fs.readdir('.')).filter(name=>/\.(?:cjs|mjs)$/.test(name))];
 for(const file of sources){
  const found=offenders(stringsIn(await fs.readFile(file,'utf8')));
  if(found.length)report[file]=found.map(text=>text.slice(0,90));
 }
 assert.deepEqual(report,{});
});

test('documento novo não nasce com o namespace antigo',async()=>{
 for(const file of await files('src',/\.js$/))assert.doesNotMatch(await fs.readFile(file,'utf8'),/namespace: 'studio'/,file);
});

test('os dicionários de texto não têm o nome antigo, nem na chave',async()=>{
 const report={};
 for(const file of await files('src/i18n',/\.json$/)){
  const text=await fs.readFile(file,'utf8');
  const found=text.split(/\r?\n/).filter(line=>oldName.test(line));
  if(found.length)report[file]=found.map(line=>line.trim().slice(0,90));
 }
 assert.deepEqual(report,{});
});

test('a página, os recursos gráficos e a documentação de quem usa têm o nome atual',async()=>{
 const report={};
 const targets=['index.html','README.md','DESIGN.md','CHANGELOG.md','public/site.webmanifest','public/branding/app-icon.svg',...await files('docs',/\.md$/).then(rows=>rows.filter(file=>path.dirname(file)==='docs'))];
 for(const file of targets){
  const lines=(await fs.readFile(file,'utf8')).split(/\r?\n/);
  // Identificadores preservados por D27 podem ser citados: o que não pode é o nome antigo como nome.
  const found=lines.filter(line=>/\bStudio\b|STUDIO_MENU/.test(line)&&!/antes chamado Bedrock UI Studio/.test(line));
  if(found.length)report[file]=found.map(line=>line.trim().slice(0,90));
 }
 assert.deepEqual(report,{});
});

test('as fontes de identidade continuam as mesmas: mudar perderia o perfil de quem já usa (D27)',async()=>{
 const manifest=JSON.parse(await fs.readFile('package.json','utf8'));
 assert.equal(manifest.name,'bedrock-ui-studio');
 assert.equal(manifest.build.appId,'local.bedrock.ui.studio');
 assert.equal(manifest.build.productName,'Bedrock UI Manager');
 const main=await fs.readFile('main.cjs','utf8');
 assert.match(main,/app\.setName\('bedrock-ui-studio'\)/);
 assert.match(main,/setAppUserModelId\('local\.bedrock\.ui\.studio'\)/);
});

test('diálogo sem título recebe o nome do produto, sem trocar o título que já veio',async()=>{
 const calls=[];
 const fake={showMessageBox(...args){calls.push(args);return 'box';},showMessageBoxSync(...args){calls.push(args);return 'sync';}};
 titleMessageBoxes(fake);
 const window={};
 assert.equal(fake.showMessageBox(window,{message:'a'}),'box');
 assert.equal(fake.showMessageBox({message:'b'}),'box');
 assert.equal(fake.showMessageBox(window,{message:'c',title:'Outro'}),'box');
 assert.equal(fake.showMessageBoxSync(window,{message:'d'}),'sync');
 assert.deepEqual(calls,[
  [window,{title:'Bedrock UI Manager',message:'a'}],
  [{title:'Bedrock UI Manager',message:'b'}],
  [window,{title:'Outro',message:'c'}],
  [window,{title:'Bedrock UI Manager',message:'d'}],
 ]);
});

test('o manifest exportado leva o nome atual',async()=>{
 assert.match(await fs.readFile('export-entries.mjs','utf8'),/UI exportada pelo Bedrock UI Manager/);
});
