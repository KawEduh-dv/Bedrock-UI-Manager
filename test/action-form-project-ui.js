import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-form-project-ui-'));
const app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 await p.evaluate(()=>{const t=window.studioTest;t.settings.set('language','pt-BR');t.settings.set('preload',false);t.settings.set('autoSave',false);});
 await p.locator('#studio-menu-file>summary').click();await p.locator('[data-command-for="new-action-form"]').click();
 const dialog=p.getByRole('dialog',{name:'Action Form por título',exact:true});
 await dialog.getByRole('textbox',{name:'Título exato recebido do BP',exact:true}).first().fill('fnaf1cam');
 await dialog.getByRole('button',{name:'Adicionar formulário',exact:true}).click();
 await dialog.getByRole('textbox',{name:'Título exato recebido do BP',exact:true}).nth(1).fill('Shop');
 await dialog.getByRole('combobox',{name:'Modelo do formulário'}).nth(1).selectOption('grid');
 await p.screenshot({path:'artifacts/v08-title-form-project-dialog.png'});
 await dialog.getByRole('button',{name:'Criar conjunto de formulários',exact:true}).click();
 await p.waitForFunction(()=>window.studioTest.getDocument().data?.template_router);
 const result=await p.evaluate(()=>{const t=window.studioTest,d=t.getDocument(),out=[];for(const title of ['fnaf1cam','Shop','Other']){t.simulator.applyValues({'#title_text':title,'#form_text':'§eCorpo recebido do BP','#form_buttons':Array.from({length:9},(_,i)=>({'#form_button_text':'Opção '+(i+1),'#form_button_texture':''}))});t.draw();out.push({title,visible:t.getScene().items.filter(n=>n.depth===1&&!n.hidden&&!n.stateHidden&&n.alpha>0).map(n=>n.name),nodes:t.getScene().items.length});}return{bundle:d.formBundle,name:d.name,root:document.getElementById('root').value,forms:['fnaf1cam','shop'].map(name=>!!t.registry.lookup(name+'.menu',d.data)),out};});
 assert(result.bundle);assert.deepEqual(result.forms,[true,true]);assert.equal(result.root,'template_router');
 assert(result.out[0].visible.some(n=>n.startsWith('fnaf1cam@')));assert(result.out[1].visible.some(n=>n.startsWith('shop@')));assert(result.out[2].visible.some(n=>n.startsWith('normal@')));
 await p.evaluate(()=>{const t=window.studioTest;t.simulator.applyValues({'#title_text':'Shop'});t.draw();});
 await p.screenshot({path:'artifacts/v08-title-form-project-grid.png'});
 // Export while editing a layout, not the router: all set members must travel.
 await p.locator('#tabs button').filter({hasText:/shop\.json/}).click();
 await p.waitForFunction(()=>window.studioTest.getDocument().name==='shop.json');
 const out=path.join(temp,'export');await fs.mkdir(out);
 await app.app.evaluate(({dialog},root)=>dialog.showOpenDialog=async()=>({canceled:false,filePaths:[root]}),out);
 await p.locator('#studio-menu-file>summary').click();await p.locator('[data-command-for="export-folder"]').click();
 const compatibility=p.getByRole('dialog',{name:'Compatibilidade da exportação',exact:true});
 await compatibility.waitFor({state:'visible'});await compatibility.getByRole('button',{name:'Continuar exportação',exact:true}).click();
 let exported;for(let i=0;i<100;i++){const names=await fs.readdir(out);if(names[0]&&await fs.stat(path.join(out,names[0],'ui','server_form.json')).catch(()=>null)){exported=path.join(out,names[0]);break;}await new Promise(r=>setTimeout(r,100));}
 assert(exported,'Form set export did not create the router');
 for(const name of ['fnaf1cam.json','shop.json','server_form.json','_ui_defs.json'])assert(JSON.parse(await fs.readFile(path.join(exported,'ui',name),'utf8')));
 const defs=JSON.parse(await fs.readFile(path.join(exported,'ui/_ui_defs.json'),'utf8'));assert(defs.ui_defs.includes('ui/shop.json'));assert(defs.ui_defs.includes('ui/fnaf1cam.json'));
 // Local recovery must retain the whole set, including an already-saved router.
 await p.locator('#tabs button').filter({hasText:/server_form\.json/}).click();await p.waitForFunction(()=>window.studioTest.getDocument().name==='server_form.json');
 await p.evaluate(()=>{const t=window.studioTest;t.getDocument().saved=t.getDocument().text;t.settings.set('autoSave',true);});
 await p.locator('#tabs button').filter({hasText:/shop\.json/}).click();await p.waitForFunction(()=>window.studioTest.getDocument().name==='shop.json');
 await p.evaluate(()=>{const t=window.studioTest;t.writeNodeProperties(t.getScene().items.find(n=>n.depth===0),{alpha:.99});});
 await p.waitForFunction(()=>window.studioTest.recoveryWriter.state.phase==='saved');
 await p.reload();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});
 const drafts=p.locator('dialog.recovery-dialog');await drafts.waitFor();assert.match(await drafts.textContent(),/server_form\.json/);assert.equal(await drafts.locator('li').count(),1);
 await drafts.getByRole('button',{name:'Restaurar todos',exact:true}).click();await drafts.waitFor({state:'detached',timeout:60000});
 const recovered=await p.evaluate(()=>{const t=window.studioTest;return{bundle:t.getDocument().formBundle,router:!!t.registry.lookup('server_form.template_router',t.getDocument().data),list:!!t.registry.lookup('fnaf1cam.menu',t.getDocument().data),grid:!!t.registry.lookup('shop.menu',t.getDocument().data)};});
 assert(recovered.bundle);assert.equal(recovered.router,true);assert.equal(recovered.list,true);assert.equal(recovered.grid,true);
 assert.deepEqual(errors,[]);await fs.writeFile('artifacts/v08-title-form-project-ui.json',JSON.stringify(result,null,2));console.log('PASS menu creation: separate list/grid documents, exclusive title routing and vanilla fallback; no pack writes. Native Minecraft not asserted.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
