// BLD-08: abrir o aplicativo não chama o PowerShell. O jogo só é procurado no primeiro som que a pessoa
// pede, e sem o jogo o clique da prévia fica em silêncio. Nada aqui executa o PowerShell de verdade.
import {_electron} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {repositoryRoot,requireVanillaBase} from './environment.js';

const samples=await requireVanillaBase();
const temp=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'bui-startup-sound-')));
const fixture=path.join(repositoryRoot,'test/fixtures/execfile-recorder-main.cjs');
const demo={namespace:'som',main:{type:'panel',size:[100,100],controls:[{press:{type:'button',size:[40,20]}}]}};

async function withApp(name,gameRoot,run,extra={}){
 const env={...process.env,STUDIO_TEST:'1',STUDIO_SAMPLES:samples,STUDIO_TEST_MAIN:path.join(repositoryRoot,'main.cjs'),STUDIO_TEST_GAME_ROOT:gameRoot,...extra};
 delete env.ELECTRON_RUN_AS_NODE;
 if(extra.USERPROFILE)for(const key of ['OneDrive','OneDriveConsumer','OneDriveCommercial'])delete env[key];
 const app=await _electron.launch({args:[fixture,'--user-data-dir='+path.join(temp,name)],env,cwd:repositoryRoot,timeout:60000});
 try{
  const p=await app.firstWindow();
  await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
  await p.evaluate(demo=>{const t=window.studioTest;t.addDocument({name:'som.json',text:JSON.stringify(demo)});t.render();},demo);
  const calls=()=>app.evaluate(()=>globalThis.__execCalls);
  // O clique simulado da prévia, igual ao do botão na tela In Game.
  const press=async()=>{
   await p.evaluate(()=>{const t=window.studioTest;t.activateControl(t.getScene().items.find(item=>item.runtimeName==='press'));});
   await p.waitForTimeout(400);
  };
  const askForSound=async()=>{
   await p.evaluate(()=>[...document.querySelectorAll('#game-controls button')].find(button=>button.textContent==='Usar sons vanilla').click());
   await p.waitForTimeout(400);
  };
  const status=()=>p.locator('#status').textContent();
  await run({p,calls,press,askForSound,status});
 }finally{
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(window=>window.destroy())).catch(()=>{});
  await app.close().catch(()=>{});
 }
}

try{
 await withApp('sem-jogo','',async({p,calls,press,askForSound,status})=>{
  // A auditoria viu a chamada cerca de 0,9 s depois do início.
  await p.waitForTimeout(2500);
  assert.deepEqual(await calls(),[],'abrir o aplicativo não pode chamar o PowerShell');

  await p.evaluate(()=>{document.getElementById('preview-sound').checked=false;});
  await press();
  assert.deepEqual(await calls(),[],'com o som desligado, o clique não procura o jogo');

  await p.evaluate(()=>{document.getElementById('preview-sound').checked=true;});
  await press();
  let rows=await calls();
  assert.equal(rows.length,1,'o primeiro som procura o jogo uma vez');
  assert.equal(rows[0].file,'powershell.exe');
  assert.match(rows[0].args.join(' '),/Get-AppxPackage Microsoft\.MinecraftUWP/);
  assert.doesNotMatch(await status(),/indisponível|ENOENT/,'sem o jogo, o clique da prévia fica em silêncio');

  await press();
  assert.equal((await calls()).length,1,'a procura vale para a sessão inteira');

  await askForSound();
  assert.equal((await calls()).length,1);
  assert.match(await status(),/Som vanilla indisponível: .*Minecraft/,'quem pede o som por botão recebe a explicação');
 });

 // Pasta que faz o papel do jogo: o som existe, e o decodificador roda uma vez só.
 const game=path.join(temp,'jogo');
 const definitions=JSON.parse(await fs.readFile(path.join(samples,'sounds/sound_definitions.json'),'utf8'));
 const row=(definitions.sound_definitions||definitions)['random.click'].sounds[0];
 const sound=path.join(game,'data/resource_packs/vanilla',(typeof row==='string'?row:row.name)+'.fsb');
 await fs.mkdir(path.dirname(sound),{recursive:true});
 await fs.writeFile(sound,'');
 await withApp('com-jogo',game,async({p,calls,press,status})=>{
  await p.waitForTimeout(1500);
  assert.deepEqual(await calls(),[],'com o jogo instalado, abrir o aplicativo também não chama nada');
  await press();
  let rows=await calls();
  assert.equal(rows.length,2,'o primeiro som procura o jogo e decodifica');
  assert(rows[1].args.includes('-File'));
  assert.doesNotMatch(await status(),/indisponível/);
  await press();
  assert.equal((await calls()).length,2,'o som decodificado fica guardado');
 });
 // Só a biblioteca, sem samples: ela é base vanilla como os samples e traz as definições de som.
 const id='library-00000001-0000-4000-8000-000000000000',root=path.join(temp,'biblioteca','vanilla',id);
 await fs.mkdir(path.join(root,'sounds'),{recursive:true});
 await fs.mkdir(path.join(root,'ui'),{recursive:true});
 await fs.writeFile(path.join(root,'sounds/sound_definitions.json'),JSON.stringify({sound_definitions:{'random.click':{sounds:[row]}}}));
 await fs.writeFile(path.join(root,'ui/_ui_defs.json'),'{"ui_defs":[]}');
 await fs.mkdir(path.join(root,'models/entity'),{recursive:true});
 await fs.writeFile(path.join(root,'models/entity/horse_v3.geo.json'),'{"format_version":"1.12.0"}');
 await fs.writeFile(path.join(root,'library-index.json'),JSON.stringify({id,label:'Biblioteca',bytes:1,files:[{relative:'ui/_ui_defs.json'}]}));
 await fs.writeFile(path.join(temp,'biblioteca','resource-sources.json'),JSON.stringify({sources:[],vanillaId:id}));
 const empty=path.join(temp,'sem-samples');await fs.mkdir(empty);
 await withApp('biblioteca',game,async({p,calls,askForSound,status})=>{
  await askForSound();
  assert.equal((await calls()).length,2,'com a biblioteca ativa, o som procura o jogo e decodifica');
  assert.doesNotMatch(await status(),/indisponível/);
  assert.equal((await p.evaluate(()=>window.studio.entityDefaults())).source,'models/entity/horse_v3.geo.json','o modelo do cavalo também vem da biblioteca');
 },{STUDIO_SAMPLES:'',STUDIO_TEST_MAIN:path.join(repositoryRoot,'test/redirected-documents-main.cjs'),STUDIO_TEST_DOCUMENTS:empty,USERPROFILE:empty,HOME:empty});
 console.log('startup-sound-ui ok');
}finally{
 await fs.rm(temp,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
}
