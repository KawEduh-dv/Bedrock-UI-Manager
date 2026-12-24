// BLD-17: a tela de bibliotecas mostra quanto ocupam e exclui a versão antiga, com confirmação.
import {_electron} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const temp=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'studio-library-delete-')));
const profile=path.join(temp,'perfil'),libraries=path.join(profile,'vanilla');
const env={...process.env,STUDIO_TEST:'1',STUDIO_SAMPLES:''};delete env.ELECTRON_RUN_AS_NODE;
const id=number=>'library-'+String(number).padStart(8,'0')+'-0000-4000-8000-000000000000';
async function library(number,label,bytes){
 const root=path.join(libraries,id(number));
 await fs.mkdir(path.join(root,'ui'),{recursive:true});
 await fs.writeFile(path.join(root,'ui/_ui_defs.json'),'{"ui_defs":["ui/a.json"]}');
 await fs.writeFile(path.join(root,'ui/a.json'),'{"namespace":"a","main":{"type":"panel"}}');
 await fs.writeFile(path.join(root,'library-index.json'),JSON.stringify({id:id(number),label,bytes,ui:1,textures:0,created:new Date().toISOString(),files:[{relative:'ui/_ui_defs.json'},{relative:'ui/a.json'}]}));
 return root;
}
const old=await library(1,'Versão antiga',300*1048576),current=await library(2,'Versão atual',100*1048576);
// Instalação interrompida há dois dias: some sozinha ao abrir.
const interrupted=path.join(libraries,id(3));
await fs.mkdir(interrupted);
const past=new Date(Date.now()-48*3600000);await fs.utimes(interrupted,past,past);
await fs.writeFile(path.join(profile,'resource-sources.json'),JSON.stringify({sources:[],vanillaId:id(2)}));

const app=await _electron.launch({args:['.','--user-data-dir='+profile],env});
try{
 const page=await app.firstWindow();
 await page.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
 const exists=file=>fs.stat(file).then(()=>true,()=>false);
 for(let attempt=0;attempt<40&&await exists(interrupted);attempt++)await page.waitForTimeout(100);
 assert.equal(await exists(interrupted),false,'instalação interrompida deveria sair ao iniciar');

 await app.evaluate(({dialog})=>{globalThis.__boxes=[];globalThis.__answer=1;dialog.showMessageBox=async(_window,options)=>{globalThis.__boxes.push(options);return{response:globalThis.__answer};};});
 await page.evaluate(()=>[...document.querySelectorAll('#resource-dialog button')].find(button=>button.textContent.includes('Biblioteca Vanilla')).click());
 const panel=page.getByRole('dialog',{name:'Biblioteca Vanilla',exact:true});
 await panel.waitFor();
 await panel.getByRole('tab',{name:'Versões da biblioteca',exact:true}).click();
 assert.match(await panel.locator('.vanilla-library-usage').textContent(),/2 bibliotecas ocupam 400 MiB/);
 const select=panel.getByRole('combobox',{name:'Versão vanilla instalada',exact:true});
 const remove=panel.getByRole('button',{name:'Excluir versão selecionada',exact:true});

 // A biblioteca ativa não sai: a prévia depende dela.
 await select.selectOption(id(2));
 await remove.click();
 await panel.locator('.vanilla-library-status').filter({hasText:'ativa'}).waitFor();
 assert.match(await panel.locator('.vanilla-library-status').textContent(),/Ative outra antes de excluir/);
 assert.equal(await exists(current),true);
 assert.deepEqual(await app.evaluate(()=>globalThis.__boxes.length),0);

 // Cancelar a confirmação não apaga nada, e a confirmação diz quanto libera.
 await select.selectOption(id(1));
 await remove.click();
 for(let attempt=0;attempt<40&&!await app.evaluate(()=>globalThis.__boxes.length);attempt++)await page.waitForTimeout(100);
 const box=await app.evaluate(()=>globalThis.__boxes.at(-1));
 assert.match(box.message,/Excluir a biblioteca Versão antiga/);
 assert.match(box.detail,/Libera 300 MiB/);
 assert.match(box.detail,/packs não são afetados/);
 assert.equal(await exists(old),true);

 // Confirmar apaga, atualiza a lista e o total.
 await app.evaluate(()=>{globalThis.__answer=0;});
 await select.selectOption(id(1));
 await remove.click();
 await panel.locator('.vanilla-library-status').filter({hasText:'Biblioteca excluída'}).waitFor();
 assert.equal(await exists(old),false);
 assert.equal(await exists(current),true);
 assert.deepEqual(await select.locator('option').evaluateAll(options=>options.map(option=>option.value)),[id(2)]);
 assert.match(await panel.locator('.vanilla-library-usage').textContent(),/1 biblioteca ocupa 100 MiB/);
 console.log('vanilla-library-delete-ui ok');
}finally{
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(window=>window.destroy())).catch(()=>{});
 await app.close().catch(()=>{});
 await fs.rm(temp,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
}
