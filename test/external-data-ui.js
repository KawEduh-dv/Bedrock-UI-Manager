import {runCommand} from './ui-commands.js';
import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-external-data-')),bp=path.join(temp,'Renamed_BP');await fs.mkdir(path.join(bp,'scripts'),{recursive:true});
await fs.writeFile(path.join(bp,'manifest.json'),JSON.stringify({header:{uuid:'bp-test'},modules:[{type:'script',entry:'scripts/custom.js'}]}));
await fs.writeFile(path.join(bp,'scripts/custom.js'),"globalThis.ADDON_EXECUTED=true;throw Error('must never run');function delivery(user,msg){user.onScreenDisplay.setTitle(msg);}delivery(player,'amount:75');");
const app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});
 await p.evaluate(()=>{const t=window.studioTest;t.addDocument({name:'renamed_hud.json',text:JSON.stringify({namespace:'renamed_hud',main:{type:'image',texture:'textures/ui/white',size:[180,20],bindings:[{binding_type:'global',binding_name:'#hud_title_text_string'},{binding_type:'view',source_property_name:"((0 + (#hud_title_text_string - 'amount:')) / 100)",target_property_name:'#clip_ratio'}]}})});});
 const original=await p.evaluate(()=>window.studioTest.getDocument().text);await app.app.evaluate(({dialog},bp)=>dialog.showOpenDialog=async()=>({canceled:false,filePaths:[bp]}),bp);
 await runCommand(p,'external-data');const panel=p.getByRole('dialog',{name:'Dados externos / BP',exact:true});await panel.getByRole('button',{name:'Analisar Behavior Pack…',exact:true}).click();
 await panel.getByRole('option').filter({hasText:'amount:75'}).waitFor();await panel.getByLabel('Mensagens detectadas no BP',{exact:true}).selectOption({label:'title · scripts/custom.js:1 · amount:75'});
 await panel.getByRole('button',{name:'Simular mensagem',exact:true}).click();
 await p.waitForFunction(()=>window.studioTest.getScene().items.find(n=>n.runtimeName==='main').value.clip_ratio===.75);
 await panel.getByLabel('Mensagem de teste',{exact:true}).fill('amount:35');await p.waitForFunction(()=>window.studioTest.getScene().items.find(n=>n.runtimeName==='main').value.clip_ratio===.35);
 await panel.getByLabel('Filtrar canais e mensagens',{exact:true}).fill('no_matching_message');assert.equal(await panel.getByLabel('Mensagens detectadas no BP',{exact:true}).locator('option').count(),0);assert.equal(await panel.getByRole('button',{name:'Simular mensagem',exact:true}).isDisabled(),true);
 await panel.getByLabel('Filtrar canais e mensagens',{exact:true}).fill('amount:75');assert.equal(await panel.getByLabel('Mensagem de teste',{exact:true}).inputValue(),'amount:75');assert.equal(await p.evaluate(()=>window.studioTest.getScene().items.find(n=>n.runtimeName==='main').value.clip_ratio),.35);
 assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text),original);assert.equal(await p.evaluate(()=>globalThis.ADDON_EXECUTED),undefined);assert.equal(await app.app.evaluate(()=>globalThis.ADDON_EXECUTED),undefined);
 await panel.getByText('Ver bindings',{exact:true}).click();assert((await panel.innerText()).includes('#hud_title_text_string'));await p.screenshot({path:'artifacts/v08-external-data-ui.png'});
 await panel.getByRole('button',{name:'Fechar',exact:true}).click();assert.equal(await p.getByRole('dialog',{name:'Dados externos / BP',exact:true}).count(),0);
 console.log('PASS BP folder static analysis in worker, wrapper-derived literal message, source/binding evidence, live simulation and numeric conversion, original JSON preserved; addon code never executed in renderer/main');
}catch(error){const p=await app.firstWindow();console.log(await p.getByRole('dialog').allTextContents());await p.screenshot({path:'artifacts/v08-external-data-failure.png'});throw error;}finally{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
