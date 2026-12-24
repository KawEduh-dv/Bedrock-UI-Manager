// BLD-03, BLD-16: o aplicativo roda de um app.asar só com build.files e dependencies, como no executável.
// Repete artifacts/audit/build/05-pack-sim.mjs exigindo que todo módulo do processo principal carregue.
import {_electron} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {strToU8,zipSync} from 'fflate';
import {stageApp} from './package-stage.js';

const require=createRequire(import.meta.url);
const asar=require('../scripts/electron-asar.cjs').electronAsar();
const {findProprietaryFonts}=require('../scripts/font-guard.cjs');

const temp=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'studio-packaged-')));
const stage=path.join(temp,'app'),archive=path.join(temp,'app.asar');
assert.deepEqual(await findProprietaryFonts('dist'),[],'rode pnpm build sem BEDROCK_UI_EMBED_FONTS antes deste teste');
const packages=await stageApp(stage);
assert.deepEqual(packages.sort(),['fflate','jsonc-parser']);
await asar.createPackage(stage,archive);
const entries=asar.listPackage(archive).map(entry=>entry.replaceAll('\\','/'));
for(const hidden of ['/src/','/test/','/scripts/','/public/'])assert(!entries.some(entry=>entry.startsWith(hidden)),hidden);
assert(!entries.some(entry=>/Minecraft|Mojang/i.test(entry)),'nenhum arquivo com o nome do jogo no pacote');
assert(entries.some(entry=>/^\/dist\/assets\/NotoSans-Regular-.+\.woff2$/.test(entry)),'a Noto Sans precisa estar no pacote');

const env={...process.env,STUDIO_TEST:'1'};delete env.ELECTRON_RUN_AS_NODE;
const app=await _electron.launch({args:[archive,'--user-data-dir='+path.join(temp,'perfil')],env,cwd:temp,timeout:60000});
try{
 const p=await app.firstWindow(),logs=[];
 p.on('console',message=>{if(message.type()==='error')logs.push(message.text().slice(0,300));});
 p.on('pageerror',error=>logs.push('pageerror: '+error.message));
 await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});

 // Sem src/fonts, o pacote cai em Noto Sans com aviso, sem depender de nenhuma variável.
 assert.equal(await p.locator('#game-fonts-warning').count(),1);
 assert.deepEqual(await p.evaluate(()=>[...document.fonts].filter(face=>face.status==='loaded').map(face=>face.family.replace(/"/g,''))),['MinecraftNoto']);

 const pack=path.join(temp,'pack');
 await fs.mkdir(path.join(pack,'ui'),{recursive:true});await fs.mkdir(path.join(pack,'textures/ui'),{recursive:true});
 const manifest=JSON.stringify({format_version:2,header:{name:'sim',uuid:'11111111-1111-4111-8111-111111111111',version:[1,0,0]},modules:[{type:'resources',uuid:'11111111-1111-4111-8111-111111111112',version:[1,0,0]}]});
 await fs.writeFile(path.join(pack,'manifest.json'),manifest);
 await fs.writeFile(path.join(pack,'ui/a.json'),JSON.stringify({namespace:'a',main:{type:'panel',size:[10,10]}}));
 await fs.writeFile(path.join(pack,'ui/_ui_defs.json'),JSON.stringify({ui_defs:['ui/a.json']}));
 const tga=Buffer.alloc(18+4*3);tga[2]=2;tga.writeUInt16LE(2,12);tga.writeUInt16LE(2,14);tga[16]=24;
 await fs.writeFile(path.join(pack,'textures/ui/t.tga'),tga);
 const zipFile=path.join(temp,'pack.mcpack');
 await fs.writeFile(zipFile,zipSync({'manifest.json':strToU8(manifest),'ui/a.json':strToU8('{"namespace":"a","main":{"type":"panel"}}')}));

 const stubOpen=value=>app.evaluate(({dialog},value)=>{dialog.showOpenDialog=async()=>value;},value);
 const stubSave=value=>app.evaluate(({dialog},value)=>{dialog.showSaveDialog=async()=>value;},value);
 await app.evaluate(({shell})=>{globalThis.__opened=[];shell.openExternal=async url=>{globalThis.__opened.push(url);};});
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

 await stubOpen({canceled:false,filePaths:[pack]});
 const folder=await p.evaluate(()=>window.studio.folder().then(f=>({files:f.files.length,links:Object.keys(f.packLinks||{}).length})));
 assert(folder.files>=3,'pack-linker e varredura');
 assert.match(await p.evaluate(file=>window.studio.image(file),path.join(pack,'textures/ui/t.tga')),/^data:image\/png/,'tga.cjs');

 await stubOpen({canceled:false,filePaths:[zipFile]});
 assert.equal(await p.evaluate(()=>window.studio.archive().then(f=>f.role)),'archive','archive-worker');

 await p.evaluate(()=>window.studio.documentation('size'));
 assert.match(await app.evaluate(()=>globalThis.__opened.at(-1)),/^https:/,'documentation.mjs');
 await p.evaluate(()=>window.studio.paletteResource({action:'browse'}));
 assert.match(await app.evaluate(()=>globalThis.__opened.at(-1)),/lospec/,'palette-source.mjs');

 await stubOpen({canceled:false,filePaths:[pack]});
 await p.evaluate(()=>window.studio.folder());
 const derived=await p.evaluate(([png,root])=>window.studio.derivedTexture({png,root,relative:'textures/ui/derived_sim'}).then(r=>r?.texture),[png,pack]);
 assert.equal(derived,'textures/ui/derived_sim','derived-texture e texture-output-path');
 await p.evaluate(root=>window.studio.copyResources({project:root,files:[],dryRun:true}),pack);

 await stubOpen({canceled:false,filePaths:[temp]});
 const exported=await p.evaluate(root=>window.studio.exportFolder({project:root,files:[],changes:[],uiFiles:['ui/a.json'],title:'sim'}).then(r=>!!r?.path),pack);
 assert.equal(exported,true,'folder-export');
 await stubSave({canceled:false,filePath:path.join(temp,'saida.zip')});
 await p.evaluate(root=>window.studio.exportZip({project:root,changes:[]}),pack);
 assert((await fs.stat(path.join(temp,'saida.zip'))).size>0,'exportZip');

 await stubOpen({canceled:false,filePaths:[pack]});
 await p.evaluate(()=>window.studio.vanillaLibrary({action:'import',kind:'folder'}));
 let library;
 for(let attempt=0;attempt<80&&!['completed','failed'].includes(library?.phase);attempt++){
  library=await p.evaluate(()=>window.studio.vanillaLibrary({action:'status'}));
  await new Promise(resolve=>setTimeout(resolve,250));
 }
 assert.equal(library.phase,'completed','vanilla-worker: '+library.error);

 assert(await p.evaluate(root=>window.studio.registerUi({project:root,text:'{"ui_defs":["ui/a.json"]}',expected:'{"ui_defs":["ui/a.json"]}'}).then(r=>!!r?.path),pack),'jsonc-parser');
 assert.match(await p.evaluate(()=>window.studio.externalTexture({action:'open',token:'x'}).catch(error=>error.message)),/.+/,'external-texture-editor');

 // Os avisos de licença abrem de dentro do asar.
 await p.evaluate(()=>document.getElementById('settings').click());
 await p.getByRole('button',{name:'Licenças de terceiros',exact:true}).click();
 const notices=p.getByRole('dialog',{name:'Licenças de terceiros',exact:true});
 await notices.waitFor();
 assert.match(await notices.locator('pre').textContent(),/SIL OPEN FONT LICENSE[\s\S]*Noto|Noto Sans 2\.000 \(OFL-1\.1\)/);
 assert.match(await notices.locator('pre').textContent(),/- jsonc-parser /);
 await notices.getByRole('button',{name:'Fechar',exact:true}).click();
 await p.keyboard.press('Escape');

 // O Monaco e os workers dele carregam de dentro do asar.
 await p.evaluate(()=>document.getElementById('code').click());
 await p.waitForSelector('.monaco-editor',{state:'attached',timeout:20000});
 assert.deepEqual(logs.filter(line=>!/Failed to load resource/.test(line)),[]);
 console.log('packaged-app-ui ok',{entries:entries.length,asarBytes:(await fs.stat(archive)).size});
}finally{
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(window=>window.destroy())).catch(()=>{});
 await app.close().catch(()=>{});
 await fs.rm(temp,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
}
