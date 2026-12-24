// BLD-02, TEX-13, UX-19, FID-17: a base vanilla é achada com Documentos redirecionado
// e, sem base nenhuma, o app explica e oferece escolher a pasta ou instalar a biblioteca.
import {_electron} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const temp=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'studio-vanilla-base-')));
const documents=path.join(temp,'OneDrive','Documentos'),home=path.join(temp,'casa'),profile=path.join(temp,'perfil');
await fs.mkdir(documents,{recursive:true});await fs.mkdir(home,{recursive:true});

// Base sintética: o teste não pode depender dos samples da máquina.
async function fixture(name,count){
 const root=path.join(temp,name),pack=path.join(root,'bedrock-samples-main','bedrock-samples-main','resource_pack'),ui=path.join(pack,'ui');
 await fs.mkdir(ui,{recursive:true});
 const files=[...['ui_common','hud_screen','inventory_screen','start_screen'].map(name=>`ui/${name}.json`),...Array.from({length:count},(_,i)=>`ui/teste_${i}.json`)];
 await fs.writeFile(path.join(ui,'_ui_defs.json'),JSON.stringify({ui_defs:files}));
 await Promise.all(files.map((file,i)=>fs.writeFile(path.join(pack,file),JSON.stringify({namespace:'teste_'+i,main:{type:'panel',size:[10,10]}}))));
 return root;
}
const environment=extra=>{
 const env={...process.env,STUDIO_TEST:'1',STUDIO_TEST_DOCUMENTS:documents,USERPROFILE:home,HOME:home,...extra};
 for(const name of ['ELECTRON_RUN_AS_NODE','OneDrive','OneDriveConsumer','OneDriveCommercial'])delete env[name];
 if(!extra?.STUDIO_SAMPLES)delete env.STUDIO_SAMPLES;
 return env;
};
async function open(env){
 const app=await _electron.launch({args:['test/redirected-documents-main.cjs','--user-data-dir='+profile],env});
 const page=await app.firstWindow();
 await page.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
 return {app,page};
}
const closing=async app=>{await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy())).catch(()=>{});await app.close();};
const stubFolder=(app,folder)=>app.evaluate(({dialog},value)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[value]});},folder);
const fileCount=page=>page.evaluate(()=>window.studioTest.assets.files.length);
const toast=page=>page.locator('#toast').textContent();

let run;
try{
 // Documentos vazio e STUDIO_SAMPLES definido: a base vem da variável.
 const variable=await fixture('variavel',120);
 run=await open(environment({STUDIO_SAMPLES:variable}));
 assert(await fileCount(run.page)>100,'STUDIO_SAMPLES deveria carregar a base ao iniciar');
 assert.equal(await run.page.locator('#vanilla-base-notice').count(),0);
 assert.doesNotMatch(await toast(run.page),/não encontrad|ENOENT/);
 await closing(run.app);run=null;

 // Documentos redirecionado e samples em homedir/Documents.
 const local=path.join(home,'Documents');
 await fs.cp(path.join(variable,'bedrock-samples-main'),path.join(local,'bedrock-samples-main'),{recursive:true});
 run=await open(environment());
 assert(await fileCount(run.page)>100,'homedir/Documents deveria ser procurado depois dos Documentos do sistema');
 assert.equal(await run.page.locator('#vanilla-base-notice').count(),0);
 await closing(run.app);run=null;
 await fs.rm(local,{recursive:true,force:true});

 // Sem base: o aviso explica, oferece as ações e nada de erro técnico cru.
 run=await open(environment());
 const {app,page}=run,notice=page.locator('#vanilla-base-notice');
 assert.equal(await fileCount(page),0);
 await notice.waitFor({state:'attached'});
 assert.equal(await notice.getAttribute('role'),'alert');
 assert.match(await notice.textContent(),/Base vanilla não encontrada/);
 assert.match(await notice.textContent(),/Escolha a pasta bedrock-samples neste computador ou instale a biblioteca oficial/);
 assert.equal(await notice.getByRole('button',{name:'Escolher pasta',exact:true}).count(),1);
 assert.equal(await notice.getByRole('button',{name:'Instalar biblioteca',exact:true}).count(),1);
 assert.match(await notice.locator('details').textContent(),/Documentos/);
 assert.doesNotMatch(await toast(page),/ENOENT/);

 // Recursos > Exemplos Bedrock não pode mostrar ENOENT: reabre o mesmo aviso.
 await notice.getByRole('button',{name:'Agora não',exact:true}).evaluate(node=>node.click());
 await page.waitForFunction(()=>!document.querySelector('#vanilla-base-notice'));
 await page.evaluate(()=>document.getElementById('samples').click());
 await notice.waitFor({state:'attached'});
 assert.doesNotMatch(await toast(page),/ENOENT|realpath/);

 // Instalar biblioteca abre o painel certo.
 await notice.getByRole('button',{name:'Instalar biblioteca',exact:true}).evaluate(node=>node.click());
 const library=page.getByRole('dialog',{name:'Biblioteca Vanilla',exact:true});
 await library.waitFor({state:'attached'});
 await page.evaluate(()=>document.querySelector('.vanilla-library-dialog').close());
 assert.equal(await notice.count(),1,'O aviso continua até haver base');

 // Pasta errada explica o que escolher e não salva nada.
 await stubFolder(app,temp);
 await notice.getByRole('button',{name:'Escolher pasta',exact:true}).evaluate(node=>node.click());
 await page.locator('.vanilla-base-failure').filter({hasText:'Essa pasta não tem os recursos do Minecraft'}).waitFor({state:'attached'});
 assert.equal(await fileCount(page),0);

 // O pack da pessoa também tem ui/_ui_defs.json. Aceito, ele viraria referência protegida para sempre.
 const own=path.join(temp,'meu_pack');
 await fs.mkdir(path.join(own,'ui'),{recursive:true});
 await fs.writeFile(path.join(own,'ui','_ui_defs.json'),'{"ui_defs":["ui/meu.json"]}');
 await fs.writeFile(path.join(own,'ui','meu.json'),'{"namespace":"meu","main":{"type":"panel"}}');
 await stubFolder(app,own);
 await page.locator('.vanilla-base-failure').evaluate(node=>{node.hidden=true;node.textContent='';});
 await notice.getByRole('button',{name:'Escolher pasta',exact:true}).evaluate(node=>node.click());
 await page.locator('.vanilla-base-failure').filter({hasText:'Essa pasta não tem os recursos do Minecraft'}).waitFor({state:'attached'});
 assert.equal(await fileCount(page),0);
 await assert.rejects(fs.stat(path.join(profile,'resource-sources.json')),{code:'ENOENT'},'A escolha errada não pode ficar salva');

 // Pasta certa carrega a base, some o aviso e a escolha fica salva.
 const chosen=await fixture('escolhida',110);
 await stubFolder(app,chosen);
 await notice.getByRole('button',{name:'Escolher pasta',exact:true}).evaluate(node=>node.click());
 await page.waitForFunction(()=>!document.querySelector('#vanilla-base-notice'));
 assert(await fileCount(page)>100,'A pasta escolhida deveria carregar');
 await closing(app);run=null;
 const saved=JSON.parse(await fs.readFile(path.join(profile,'resource-sources.json'),'utf8'));
 assert.equal(saved.vanillaPath,await fs.realpath(path.join(chosen,'bedrock-samples-main','bedrock-samples-main','resource_pack')));

 // Reabrir usa o caminho salvo, sem aviso.
 run=await open(environment());
 assert(await fileCount(run.page)>100,'O caminho salvo deveria valer na próxima abertura');
 assert.equal(await run.page.locator('#vanilla-base-notice').count(),0);
 const sample=await run.page.evaluate(()=>window.studioTest.assets.files[0].path);
 assert.equal((await run.page.evaluate(file=>window.studio.read(file),sample)).readOnly,true,'A base escolhida é referência protegida');
 await closing(run.app);run=null;
 // Documentos fora do ar: o aplicativo abre, explica a base e salvar ainda sugere uma pasta.
 run=await open(environment({STUDIO_TEST_DOCUMENTS:''}));
 assert.equal(await run.page.evaluate(()=>window.studioTest.ready),true);
 const defaultPath=await run.app.evaluate(async({dialog})=>{let path;dialog.showSaveDialog=async(_window,options)=>{path=options.defaultPath;return{canceled:true};};globalThis.__path=()=>path;return true;}).then(()=>run.page.evaluate(()=>window.studio.save({text:'{}'}))).then(()=>run.app.evaluate(()=>globalThis.__path()));
 assert.match(defaultPath,/minha_ui\.json$/);
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
 await run.page.evaluate(data=>window.studio.renderExport({format:'png',data}),png);
 assert.match(await run.app.evaluate(()=>globalThis.__path()),/ui-render\.png$/,'Imagens fora do ar também não impede exportar');
 await closing(run.app);run=null;
 console.log('vanilla-base-ui: OK');
}finally{
 if(run)await closing(run.app);
 await fs.rm(temp,{recursive:true,force:true,maxRetries:5});
}
