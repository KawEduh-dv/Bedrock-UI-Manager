// Ambiente dos testes: o único lugar que sabe onde ficam os recursos externos e
// como marcar um teste bloqueado.
//
// Teste de interface sem o recurso chama blockTest (ou um dos require*) ANTES de
// abrir o aplicativo: o processo sai com o código 77 e o motivo, e
// scripts/run-all-ui-tests.mjs registra o status blocked. Teste unitário usa
// {skip:<motivo>}, com o motivo vindo de skipUnless*. Nada aqui enfraquece uma
// asserção: o teste roda inteiro quando o recurso existe.
//
// Variáveis de ambiente:
//   STUDIO_SAMPLES         pasta dos samples oficiais (mesma regra de main.cjs)
//   STUDIO_RESOURCE_PACKS  pasta com os packs de terceiros (OreUI_API_RP, spire_of_echoes...)
//   STUDIO_REAL_ADDONS     pasta com os arquivos reais (BR_RP.zip, Bedrock Ui+ Beta V0.5.zip...)
//   STUDIO_OLD_ARTIFACTS   pasta com a evidência antiga de artifacts/ (real-addons, recovery-91790615...)
//   STUDIO_ATTACHMENTS     pasta com os textos anexados às sessões antigas
//   STUDIO_BROWSER_CHANNEL canal do navegador nos testes web (chrome ou msedge)
import {createRequire} from 'node:module';
import {existsSync,mkdirSync,writeSync} from 'node:fs';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const require=createRequire(import.meta.url);
const {resolveVanillaBase}=require('../vanilla-base.cjs');
export const BLOCKED_EXIT_CODE=77;
export const BLOCKED_PREFIX='BLOQUEADO PELO AMBIENTE: ';
export const repositoryRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
// Capturas e relatórios de teste ficam fora do que o git acompanha. Teste nenhum
// grava em test/: resultado ao lado do código sujava o repositório a cada execução.
export const testResults=path.join(repositoryRoot,'artifacts','test-results')+path.sep;
for(const folder of ['addon-compat','critical','entities','inspection','overhaul','performance'])mkdirSync(testResults+folder,{recursive:true});

export function blockTest(reason){
 // process.exit descarta o que estiver na fila de um pipe no Windows.
 const line=BLOCKED_PREFIX+reason+'\n';
 try{writeSync(1,line);}catch{console.log(line);}
 process.exit(BLOCKED_EXIT_CODE);
}

const missingBase='Base vanilla não encontrada. Defina STUDIO_SAMPLES com a pasta bedrock-samples ou coloque-a em Documentos.';
export const vanillaBase=async(env=process.env)=>(await resolveVanillaBase({env,home:os.homedir()})).root;
export async function requireVanillaBase(){return await vanillaBase()||blockTest(missingBase);}
export const skipUnlessVanillaBase=async()=>await vanillaBase()?false:missingBase;

const sources={
 packs:{variable:'STUDIO_RESOURCE_PACKS',fallback:path.resolve(repositoryRoot,'..','development_resource_packs'),label:'Pack de terceiros ausente'},
 addons:{variable:'STUDIO_REAL_ADDONS',label:'Arquivo real de add-on ausente'},
 artifacts:{variable:'STUDIO_OLD_ARTIFACTS',fallback:path.join(repositoryRoot,'artifacts'),label:'Evidência antiga ausente'},
 attachments:{variable:'STUDIO_ATTACHMENTS',label:'Anexo de sessão antiga ausente'},
};
function locate(kind,relative){
 const source=sources[kind],root=process.env[source.variable]||source.fallback,file=root?path.join(root,relative):null;
 return {file,available:!!file&&existsSync(file),reason:`${source.label}: ${relative||'pasta inteira'}. Defina ${source.variable} com a pasta que contém esse arquivo.`};
}
const need=(kind,relative)=>{const row=locate(kind,relative);return row.available?row.file:blockTest(row.reason);};
const skip=(kind,relative)=>{const row=locate(kind,relative);return row.available?false:row.reason;};
export const packPath=relative=>locate('packs',relative).file;
export const requirePack=relative=>need('packs',relative);
export const skipUnlessPack=relative=>skip('packs',relative);
export const addonPath=relative=>locate('addons',relative).file;
export const requireAddon=relative=>need('addons',relative);
export const skipUnlessAddon=relative=>skip('addons',relative);
export const oldArtifactPath=relative=>locate('artifacts',relative).file;
export const requireOldArtifact=relative=>need('artifacts',relative);
export const skipUnlessOldArtifact=relative=>skip('artifacts',relative);
export const requireAttachment=relative=>need('attachments',relative);
export function requireEnvironmentVariable(name,purpose){return process.env[name]||blockTest(`Defina ${name} com ${purpose}.`);}

// O build publicado não tem window.studioTest: quem liga os ganchos é o próprio teste,
// antes de a página carregar. browser.newPage passa por newContext.
function exposeTestApi(browser){
 const newContext=browser.newContext.bind(browser);
 browser.newContext=async(...args)=>{
  const context=await newContext(...args);
  await context.addInitScript(()=>{window.STUDIO_TEST=true;});
  return context;
 };
 return browser;
}

// Testes do aplicativo web. O navegador é só o executor, então vale qualquer
// Chromium do sistema: Chrome primeiro, Edge se ele não existir.
export async function launchWebBrowser(options={}){
 const {chromium}=await import('playwright');
 const channels=process.env.STUDIO_BROWSER_CHANNEL?[process.env.STUDIO_BROWSER_CHANNEL]:['chrome','msedge'];
 const failures=[];
 for(const channel of channels){
  try{return exposeTestApi(await chromium.launch({channel,headless:true,...options}));}
  catch(error){failures.push(channel+': '+error.message.split('\n')[0]);}
 }
 return blockTest('Nenhum navegador Chromium instalado para os testes web. '+failures.join(' | '));
}

const types={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.woff2':'font/woff2','.ttf':'font/ttf','.wasm':'application/wasm'};
// Serve o build em porta própria: dois testes em paralelo não disputam a porta e
// nenhum depende de um servidor aberto à mão.
export async function serveBuild(root=path.join(repositoryRoot,'dist')){
 if(!existsSync(path.join(root,'index.html')))throw Error('dist/index.html não existe. Rode pnpm build antes dos testes web.');
 const server=http.createServer(async(request,response)=>{
  const relative=decodeURIComponent(new URL(request.url,'http://localhost').pathname);
  const file=path.join(root,relative.endsWith('/')?relative+'index.html':relative);
  if(file!==root&&!file.startsWith(root+path.sep)){response.writeHead(403).end();return;}
  try{const body=await fs.readFile(file);response.writeHead(200,{'content-type':types[path.extname(file).toLowerCase()]||'application/octet-stream'}).end(body);}
  catch{response.writeHead(404).end();}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 return {url:`http://127.0.0.1:${server.address().port}/`,close:()=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);})};
}
