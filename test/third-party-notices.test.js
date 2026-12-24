// BLD-13: todo componente que entra no pacote leva aviso de licença, com o texto, e o projeto diz a própria licença.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {describePackage,packageFolder,renderNotices} from '../scripts/third-party-notices.mjs';
import {distProblems,requiredNotices} from '../scripts/verify-dist.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
async function folder(t){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'studio-notices-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 return dir;
}
async function fakePackage(dir,name,files={}){
 const target=path.join(dir,name);
 await fs.mkdir(target,{recursive:true});
 await fs.writeFile(path.join(target,'package.json'),JSON.stringify({name,version:'1.2.3',license:'MIT',repository:{url:'git+https://example.test/x.git'}}));
 for(const [file,text] of Object.entries(files))await fs.writeFile(path.join(target,file),text);
 return target;
}

test('acha o pacote pelo caminho do módulo no layout do pnpm',()=>{
 assert.equal(packageFolder('E:/app/node_modules/.pnpm/crelt@1.0.7/node_modules/crelt/index.js'),'E:/app/node_modules/.pnpm/crelt@1.0.7/node_modules/crelt');
 assert.equal(packageFolder('E:\\app\\node_modules\\.pnpm\\@lezer+common@1\\node_modules\\@lezer\\common\\dist\\index.js?v=1'),'E:/app/node_modules/.pnpm/@lezer+common@1/node_modules/@lezer/common');
 assert.equal(packageFolder('\0vite/preload-helper.js'),null);
 assert.equal(packageFolder('E:/app/src/app.js'),null);
});

test('usa o arquivo de licença do pacote e, sem ele, o texto de public/licenses',async t=>{
 const dir=await folder(t),licenses=path.join(dir,'licenses');
 await fs.mkdir(licenses);
 await fs.writeFile(path.join(licenses,'sem-licenca-MIT.txt'),'texto local');
 const own=await describePackage(await fakePackage(dir,'com-licenca',{'LICENSE.md':'texto do pacote','NOTICE':'aviso extra'}),{licenses});
 assert.deepEqual(own,{name:'com-licenca',version:'1.2.3',license:'MIT',repository:'https://example.test/x',texts:['texto do pacote','aviso extra']});
 const local=await describePackage(await fakePackage(dir,'sem-licenca'),{licenses});
 assert.deepEqual(local.texts,['texto local']);
});

test('pacote sem texto de licença reprova o build e diz onde colocar',async t=>{
 const dir=await folder(t);
 await assert.rejects(describePackage(await fakePackage(dir,'nada'),{licenses:path.join(dir,'vazio')}),/nada entrou no pacote sem texto de licença.*public\/licenses\/nada-LICENSE\.txt/);
});

test('o arquivo gerado lista os componentes e traz cada texto',()=>{
 const text=renderNotices([{name:'b',version:'2',license:'MIT',repository:'https://b',texts:['Texto de b']},{name:'a',version:'1',license:'ISC',repository:'',texts:['Texto de a']}]);
 assert(text.indexOf('- a 1 (ISC)')<text.indexOf('- b 2 (MIT)'));
 assert.match(text,/Licença: MIT\nOrigem: https:\/\/b\n-+\nTexto de b/);
});

test('dist sem aviso, com pacote faltando ou com fonte proibida é reprovado',async t=>{
 const dist=await folder(t);
 assert.deepEqual(await distProblems(path.join(dist,'sem-build'),{root,env:{}}),['Falta a pasta dist. Rode pnpm build.']);
 await fs.mkdir(path.join(dist,'assets'));await fs.mkdir(path.join(dist,'licenses'));
 assert.deepEqual(await distProblems(dist,{root,env:{}}),['Falta licenses/THIRD_PARTY_NOTICES.txt no dist.','Falta a Noto Sans em assets: sem ela, a prévia cai na fonte do sistema.']);
 const required=await requiredNotices(root);
 for(const name of ['fflate','jsonc-parser','acorn','gifenc','monaco-editor','codemirror','@codemirror/view','Noto Sans'])assert(required.includes(name),name);
 const complete=required.map(name=>`- ${name} 1.0.0 (MIT)`).join('\n');
 await fs.writeFile(path.join(dist,'licenses/THIRD_PARTY_NOTICES.txt'),'\n'+complete.replace('- fflate 1.0.0 (MIT)\n','')+'\nSIL OPEN FONT LICENSE');
 assert((await distProblems(dist,{root,env:{}})).includes('Falta o aviso de licença de fflate.'));
 await fs.writeFile(path.join(dist,'licenses/THIRD_PARTY_NOTICES.txt'),'\n'+complete+'\nSIL OPEN FONT LICENSE');
 await fs.copyFile(path.join(root,'src/fonts/NotoSans-Regular.woff2'),path.join(dist,'assets/NotoSans-Regular-x.woff2'));
 assert.deepEqual(await distProblems(dist,{root,env:{}}),[]);
 await fs.writeFile(path.join(dist,'assets/Minecraft-Seven-x.woff2'),'qualquer coisa');
 assert.match((await distProblems(dist,{root,env:{}})).join('\n'),/Minecraft-Seven-x\.woff2: fonte que não pode ser distribuída/);
 assert.deepEqual(await distProblems(dist,{root,env:{BEDROCK_UI_EMBED_FONTS:'1'}}),[]);
});

const built=await fs.stat(path.join(root,'dist/index.html')).then(()=>true,()=>false);
test('o dist desta cópia tem aviso para tudo que entrou nele',{skip:built?false:'Sem dist: rode pnpm build.'},async()=>{
 assert.deepEqual(await distProblems(path.join(root,'dist'),{root,env:{}}),[]);
 const text=await fs.readFile(path.join(root,'dist/licenses/THIRD_PARTY_NOTICES.txt'),'utf8');
 for(const name of ['@lezer/common','style-mod','crelt','w3c-keyname','ColorBrewer'])assert(text.includes(`\n- ${name} `),name);
 assert.match(text,/Permission is hereby granted/);
});

test('Configurações leva aos avisos, porque dentro do app.asar a pessoa não chega sozinha',async()=>{
 assert.match(await fs.readFile(path.join(root,'src/settings.js'),'utf8'),/Licenças de terceiros/);
 assert.match(await fs.readFile(path.join(root,'main.cjs'),'utf8'),/'thirdPartyNotices'/);
 assert.match(await fs.readFile(path.join(root,'preload.cjs'),'utf8'),/'thirdPartyNotices'/);
 assert.match(await fs.readFile(path.join(root,'src/browser-platform.js'),'utf8'),/thirdPartyNotices:/);
});

test('o projeto declara a própria licença e não pode ser publicado por engano',async()=>{
 const manifest=JSON.parse(await fs.readFile(path.join(root,'package.json'),'utf8'));
 assert.equal(manifest.license,'UNLICENSED');
 assert.equal(manifest.private,true);
 assert.match(await fs.readFile(path.join(root,'LICENSE'),'utf8'),/Todos os direitos reservados/);
});
