import {testResults,requireVanillaBase} from './environment.js';
import {_electron} from 'playwright';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
await requireVanillaBase();
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'bui-hud-'));
const env={...process.env,STUDIO_TEST:'1'};delete env.ELECTRON_RUN_AS_NODE;
const app=await _electron.launch({executablePath:process.env.STUDIO_EXECUTABLE,args:[...(process.env.STUDIO_EXECUTABLE?[]:['.']),'--user-data-dir='+path.join(temp,'profile')],env});
try {
 const p=await app.firstWindow();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
 await p.evaluate(async()=>{const t=window.studioTest,f=t.assets.files.find(f=>f.relative==='ui/hud_screen.json');t.addDocument(await window.studio.read(f.path));});
 const source=await p.evaluate(()=>window.studioTest.getDocument().text);await p.locator('#fit').click();await p.locator('#simulation-tab').click();await p.getByText('HUD · elementos temporários',{exact:true}).click();
 for(const label of ['Chat','Paperdoll','Barra de pulo','Efeitos'])await p.getByRole('checkbox',{name:'HUD '+label,exact:true}).check();
 await p.waitForFunction(()=>{const s=window.studioTest.getScene();return s.items.some(n=>n.value.text==='<Jogador> Mensagem de exemplo')&&s.items.some(n=>n.value.renderer==='hud_player_renderer')&&s.items.some(n=>n.value.renderer==='mob_effects_renderer');});
 await p.waitForFunction(()=>window.studioTest.assets.images.get('textures/entity/steve')?.naturalWidth>0);
 if(!process.env.STUDIO_EXECUTABLE)await p.screenshot({path:testResults+'hud-temporary.png'});
 await p.getByRole('spinbutton',{name:'HUD duração em segundos'}).fill('.2');await p.getByRole('button',{name:'Mostrar e desaparecer',exact:true}).click();
 await p.waitForFunction(()=>window.studioTest.simulator.values['#paper_doll_visible']===false&&window.studioTest.simulator.values['#status_effects_visible']===false&&window.studioTest.simulator.values['#factory.chat_item_factory']==='');
 await p.waitForFunction(()=>!window.studioTest.getScene().items.some(n=>n.value.renderer==='hud_player_renderer'||n.value.text==='<Jogador> Mensagem de exemplo'));
 assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text),source);assert.deepEqual(errors,[]);console.log('PASS HUD chat factory, 2D paperdoll, jump/effect state toggles and timed disappearance without JSON edits');
}finally{await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy())).catch(()=>{});await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:4,retryDelay:500});}
