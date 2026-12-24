import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
const {findResourcePack,resolveVanillaBase,vanillaBaseCandidates}=createRequire(import.meta.url)('../vanilla-base.cjs');

const baseFiles=['_ui_defs.json','ui_common.json','hud_screen.json','inventory_screen.json','start_screen.json'];
async function workspace(t){
 const root=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'vanilla-base-')));
 t.after(()=>fs.rm(root,{recursive:true,force:true,maxRetries:5}));
 return root;
}
async function samples(folder,...layout){
 const pack=path.join(folder,...layout);
 await fs.mkdir(path.join(pack,'ui'),{recursive:true});
 for(const name of baseFiles)await fs.writeFile(path.join(pack,'ui',name),'{"ui_defs":[]}');
 return pack;
}
const zipLayout=['bedrock-samples-main','bedrock-samples-main','resource_pack'];

test('a busca segue a ordem de D26: salvo, STUDIO_SAMPLES, Documentos, homedir, OneDrive',()=>{
 const rows=vanillaBaseCandidates({saved:'S:/salvo',documents:'D:/docs',home:'H:/casa',env:{STUDIO_SAMPLES:'E:/variavel',OneDrive:'O:/nuvem'}});
 assert.deepEqual(rows.map(row=>row.origin),['saved','env','documents','home','onedrive','onedrive','onedrive','onedrive']);
 assert.deepEqual(rows.map(row=>row.folder.replaceAll('\\','/')),['S:/salvo','E:/variavel','D:/docs','H:/casa/Documents','O:/nuvem/Documents','O:/nuvem/Documentos','H:/casa/OneDrive/Documents','H:/casa/OneDrive/Documentos']);
});

test('Documentos redirecionado para o OneDrive não esconde a base em homedir/Documents',async t=>{
 const root=await workspace(t),home=path.join(root,'casa'),documents=path.join(home,'OneDrive','Documentos');
 await fs.mkdir(documents,{recursive:true});
 const pack=await samples(path.join(home,'Documents'),...zipLayout);
 const found=await resolveVanillaBase({documents,home,env:{}});
 assert.equal(found.root,pack);
 assert.equal(found.origin,'home');
 assert.deepEqual(found.tried,[documents]);
});

test('samples dentro da pasta Documentos do OneDrive são encontrados pelo nome traduzido',async t=>{
 const root=await workspace(t),home=path.join(root,'casa'),drive=path.join(root,'OneDrive - Empresa');
 const pack=await samples(path.join(drive,'Documentos'),...zipLayout);
 const found=await resolveVanillaBase({home,env:{OneDriveCommercial:drive}});
 assert.equal(found.root,pack);
 assert.equal(found.origin,'onedrive');
});

test('caminho salvo vence a variável, e um caminho salvo que sumiu cai no próximo',async t=>{
 const root=await workspace(t);
 const saved=await samples(path.join(root,'salvo'),'resource_pack'),variable=await samples(path.join(root,'variavel'),...zipLayout);
 const env={STUDIO_SAMPLES:path.join(root,'variavel')};
 assert.equal((await resolveVanillaBase({saved,env})).root,saved);
 const lost=await resolveVanillaBase({saved:path.join(root,'apagado'),env});
 assert.equal(lost.root,variable);
 assert.equal(lost.origin,'env');
});

test('aceita a resource_pack, a raiz do repositório e o ZIP com pasta dupla',async t=>{
 const root=await workspace(t);
 for(const [name,layout,selected] of [['direta',[],[]],['raiz',['resource_pack'],[]],['zip',zipLayout,[]],['dentro-do-zip',zipLayout,['bedrock-samples-main']],['clone',['bedrock-samples','resource_pack'],[]]]){
  const pack=await samples(path.join(root,name),...layout);
  assert.equal(await findResourcePack(path.join(root,name,...selected)),pack,name);
 }
});

test('pack da pessoa não é base vanilla, mesmo com _ui_defs.json e telas do jogo',async t=>{
 const root=await workspace(t),pack=path.join(root,'meu_pack');
 await fs.mkdir(path.join(pack,'ui'),{recursive:true});
 await fs.writeFile(path.join(pack,'manifest.json'),'{}');
 await fs.writeFile(path.join(pack,'ui','_ui_defs.json'),'{"ui_defs":["ui/hud_screen.json"]}');
 await fs.writeFile(path.join(pack,'ui','hud_screen.json'),'{"namespace":"hud"}');
 assert.equal(await findResourcePack(pack),null);
 const found=await resolveVanillaBase({saved:pack,env:{}});
 assert.equal(found.root,null,'um caminho salvo por engano não protege o pack da pessoa');
});

test('pasta sem _ui_defs.json não é base vanilla',async t=>{
 const root=await workspace(t),empty=path.join(root,'pack','ui');
 await fs.mkdir(empty,{recursive:true});
 await fs.writeFile(path.join(empty,'hud_screen.json'),'{}');
 assert.equal(await findResourcePack(path.join(root,'pack')),null);
 assert.equal(await findResourcePack(path.join(root,'nada')),null);
 assert.equal(await findResourcePack(undefined),null);
});

test('sem base devolve as pastas verificadas, sem repetir a mesma pasta',async t=>{
 const root=await workspace(t),home=path.join(root,'casa'),documents=path.join(home,'Documents');
 const found=await resolveVanillaBase({documents,home,env:{}});
 assert.equal(found.root,null);
 assert.equal(found.origin,null);
 assert.deepEqual(found.tried,[documents,path.join(home,'OneDrive','Documents'),path.join(home,'OneDrive','Documentos')]);
});
