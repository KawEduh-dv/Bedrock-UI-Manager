// Contrato de test/environment.js e de scripts/run-all-ui-tests.mjs: teste bloqueado
// sai com 77 e motivo, o runner separa os quatro resultados e bloqueado não reprova.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';

const environment=fileURLToPath(new URL('./environment.js',import.meta.url));
const runner=fileURLToPath(new URL('../scripts/run-all-ui-tests.mjs',import.meta.url));
const clean=extra=>{
 const env={...process.env,...extra};
 for(const name of ['STUDIO_RESOURCE_PACKS','STUDIO_REAL_ADDONS','STUDIO_ATTACHMENTS','NODE_TEST_CONTEXT'])if(!extra?.[name])delete env[name];
 // Sem a pasta do usuário, o OneDrive também não pode apontar para a base real.
 if(extra?.USERPROFILE)for(const name of ['OneDrive','OneDriveConsumer','OneDriveCommercial'])delete env[name];
 return env;
};
const script=(body,env,cwd)=>spawnSync(process.execPath,['--input-type=module','-e',`import * as e from ${JSON.stringify(pathToFileURL(environment).href)};${body}`],{encoding:'utf8',env:clean(env),cwd});
async function workspace(t){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'studio-env-'));
 t.after(()=>fs.rm(root,{recursive:true,force:true,maxRetries:5}));
 return root;
}

test('blockTest sai com 77 e registra o motivo mesmo em pipe',()=>{
 const run=script("e.blockTest('sem recurso');console.log('continuou');");
 assert.equal(run.status,77);
 assert.equal(run.stdout.trim(),'BLOQUEADO PELO AMBIENTE: sem recurso');
});

test('pack ausente bloqueia dizendo o arquivo e a variável; pack presente devolve o caminho',async t=>{
 const root=await workspace(t),missing=script("console.log(e.requirePack('OreUI_API_RP/ui/server_form.json'));",{STUDIO_RESOURCE_PACKS:root});
 assert.equal(missing.status,77);
 assert.match(missing.stdout,/OreUI_API_RP\/ui\/server_form\.json/);
 assert.match(missing.stdout,/STUDIO_RESOURCE_PACKS/);
 const file=path.join(root,'Pack','ui','a.json');
 await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,'{}');
 const found=script("console.log(e.requirePack('Pack/ui/a.json'));",{STUDIO_RESOURCE_PACKS:root});
 assert.equal(found.status,0);
 assert.equal(found.stdout.trim(),file);
});

test('recurso sem variável definida bloqueia em vez de cair num caminho pessoal',()=>{
 const addon=script("e.requireAddon('BR_RP.zip');"),attachment=script("e.requireAttachment('a/Texto colado.txt');");
 assert.equal(addon.status,77);
 assert.match(addon.stdout,/STUDIO_REAL_ADDONS/);
 assert.equal(attachment.status,77);
 assert.match(attachment.stdout,/STUDIO_ATTACHMENTS/);
});

test('sem base vanilla o teste sai bloqueado e explica o que falta',async t=>{
 const home=await workspace(t),env={USERPROFILE:home,HOME:home,STUDIO_SAMPLES:''},run=script("await e.requireVanillaBase();console.log('continuou');",env);
 assert.equal(run.status,77);
 assert.match(run.stdout,/Base vanilla não encontrada/);
 assert.match(run.stdout,/STUDIO_SAMPLES/);
});

test('teste unitário recebe o motivo para usar em skip',()=>{
 const run=script("console.log(JSON.stringify([e.skipUnlessPack('nada/x.json'),e.skipUnlessAddon('x.zip')]));",{STUDIO_RESOURCE_PACKS:os.tmpdir()});
 const [pack,addon]=JSON.parse(run.stdout);
 assert.match(pack,/Pack de terceiros ausente: nada\/x\.json/);
 assert.match(addon,/Arquivo real de add-on ausente: x\.zip/);
});

test('serveBuild serve o build em porta própria e não sai da pasta',async t=>{
 const root=await workspace(t),{serveBuild}=await import(pathToFileURL(environment).href);
 await fs.writeFile(path.join(root,'index.html'),'<h1>ok</h1>');
 const web=await serveBuild(root);t.after(()=>web.close());
 assert.match(await (await fetch(web.url)).text(),/ok/);
 assert.equal((await fetch(web.url+'nada.js')).status,404);
 assert.notEqual((await fetch(web.url+'..%2f..%2fpackage.json')).status,200);
});

test('o runner separa aprovados, reprovados, tempo esgotado e bloqueados',async t=>{
 const root=await workspace(t),out=path.join(root,'out');
 await fs.mkdir(path.join(root,'test'));await fs.mkdir(out);
 await fs.writeFile(path.join(root,'test','aprovado-ui.js'),"console.log('ok');");
 await fs.writeFile(path.join(root,'test','reprovado-ui.js'),"throw new Error('quebrou');");
 await fs.writeFile(path.join(root,'test','bloqueado-ui.js'),"console.log('BLOQUEADO PELO AMBIENTE: falta o pack X');process.exit(77);");
 await fs.writeFile(path.join(root,'test','mudo-ui.js'),"process.exit(77);");
 await fs.writeFile(path.join(root,'test','demorado-ui.js'),"console.log('nunca roda');");
 // O limite mínimo do runner é 10 s: o tempo esgotado entra como rodada anterior, retomada com --resume (BLD-25).
 await fs.writeFile(path.join(out,'results.json'),JSON.stringify({results:[{name:'demorado-ui.js',status:'timeout',code:null,elapsedMs:180000,firstError:''}]}));
 const run=spawnSync(process.execPath,[runner,'--resume','--concurrency=2','--out=out'],{cwd:root,encoding:'utf8',env:clean()});
 const {summary,results}=JSON.parse(await fs.readFile(path.join(out,'results.json'),'utf8')),row=name=>results.find(item=>item.name===name);
 assert.deepEqual(summary,{total:5,finished:5,pass:1,fail:1,timeout:1,blocked:2});
 assert.equal(row('bloqueado-ui.js').status,'blocked');
 assert.equal(row('bloqueado-ui.js').reason,'falta o pack X');
 assert.match(row('mudo-ui.js').reason,/sem informar o motivo/);
 assert.equal(row('reprovado-ui.js').reason,undefined);
 assert.match(run.stdout,/TOTAL 5 \| APROVADOS 1 \| REPROVADOS 1 \| TEMPO ESGOTADO 1 \| BLOQUEADOS 2/);
 assert.equal(run.status,1,'Reprovado e tempo esgotado deixam a execução vermelha');
});

test('--fresh ignora a rodada anterior: teste que quebrou depois reprova',async t=>{
 const root=await workspace(t),file=path.join(root,'test','agora-ui.js');
 await fs.mkdir(path.join(root,'test'));
 await fs.writeFile(file,"console.log('ok');");
 const first=spawnSync(process.execPath,[runner,'--out=out'],{cwd:root,encoding:'utf8',env:clean()});
 assert.equal(first.status,0,first.stdout+first.stderr);
 await fs.writeFile(file,"throw new Error('quebrou');");
 const again=spawnSync(process.execPath,[runner,'--fresh','--out=out'],{cwd:root,encoding:'utf8',env:clean()});
 assert.equal(again.status,1,again.stdout+again.stderr);
 assert.match(again.stdout,/REPROVADOS 1/);
});

test('o portão e test:ui:all nunca reaproveitam resultado antigo',async()=>{
 const manifest=JSON.parse(await fs.readFile(new URL('../package.json',import.meta.url),'utf8'));
 assert.match(manifest.scripts['test:ui:all'],/--fresh/);
 assert.match(await fs.readFile(new URL('../scripts/verify.mjs',import.meta.url),'utf8'),/'--fresh'/);
});

test('bloqueado não deixa a execução vermelha',async t=>{
 const root=await workspace(t);
 await fs.mkdir(path.join(root,'test'));
 await fs.writeFile(path.join(root,'test','bloqueado-ui.js'),"console.log('BLOQUEADO PELO AMBIENTE: sem chrome');process.exit(77);");
 const run=spawnSync(process.execPath,[runner,'--out=out'],{cwd:root,encoding:'utf8',env:clean()});
 assert.equal(run.status,0,run.stdout+run.stderr);
 assert.match(run.stdout,/BLOCKED .*sem chrome/);
});
