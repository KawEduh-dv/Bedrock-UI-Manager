// Usa a base vanilla (exemplo completo do bem_vindo.json ou common_buttons): sem ela, bloqueia (BLD-27, D29).
import {requireVanillaBase} from './environment.js';await requireVanillaBase();
import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-native-hover-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});
 await app.app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.show();w.webContents.setBackgroundThrottling(false);});await p.setViewportSize({width:1500,height:950});
 await p.evaluate(()=>{const t=window.studioTest;t.addDocument({name:'native_hover.json',text:JSON.stringify({namespace:'native_hover','main@common_buttons.light_text_button':{'$button_text':'Passe o mouse','$pressed_button_name':'button.native_hover','$border_visible':false,'$default_button_texture':'','$hover_button_texture':'','$pressed_button_texture':'',size:[100,35],visible:true}},null,2)});t.selectItem(t.getScene().items[0]);});
 const before=await p.evaluate(()=>window.studioTest.getDocument().text);
 const open=async()=>{await p.getByRole('button',{name:'Adicionar → Tooltip / Painel de hover',exact:true}).click();return p.getByRole('dialog',{name:'Tooltip / Painel de hover',exact:true});};
 let dialog=await open();await dialog.getByRole('combobox',{name:'Tipo de tooltip',exact:true}).selectOption('native');
 await dialog.getByRole('textbox',{name:'Texto ou chave LANG',exact:true}).fill('texthere');await dialog.getByRole('spinbutton',{name:'Largura',exact:true}).fill('120');
 await dialog.getByRole('button',{name:'Aplicar painel',exact:true}).click();await p.getByRole('dialog').filter({hasText:'Copiar controles'}).getByRole('button',{name:'Copiar e aplicar',exact:true}).click();
 const data=await p.evaluate(()=>window.studioTest.getDocument().data['main@common_buttons.light_text_button']);
 assert.equal(data.$pressed_button_name,'button.native_hover');assert.equal(data.$hover_button_texture,'');
 assert.deepEqual(data.controls.flatMap(row=>Object.entries(row)).find(([key])=>key.endsWith('@common.hover_text'))[1].bindings,[{binding_type:'view',source_property_name:'texthere',target_property_name:'#hover_text'}]);
 const point=await p.evaluate(()=>{const t=window.studioTest,n=t.getScene().items[0];return t.getPreview().coordinates().toClient({x:n.x+n.w/2,y:n.y+n.h/2});});
 await p.mouse.move(point.x,point.y);await p.waitForFunction(()=>window.studioTest.getPreview().nativeHoverPanels?.some(p=>p.text==='texthere'));
 await p.screenshot({path:'artifacts/v08-native-hover-ui.png'});
 await p.mouse.move(0,0);await p.waitForFunction(()=>window.studioTest.getPreview().nativeHoverPanels?.length===0);
 dialog=await open();assert.equal(await dialog.getByRole('combobox',{name:'Tipo de tooltip',exact:true}).inputValue(),'native');assert.equal(await dialog.getByRole('textbox',{name:'Texto ou chave LANG',exact:true}).inputValue(),'texthere');
 await dialog.getByRole('combobox',{name:'Origem do texto de hover',exact:true}).selectOption('expression');await dialog.getByRole('textbox',{name:'Texto ou chave LANG',exact:true}).fill('#description');await dialog.getByRole('button',{name:'Aplicar painel',exact:true}).click();
 await p.evaluate(()=>{const t=window.studioTest;t.simulator.values['#description']='Texto dinâmico';t.draw();});await p.mouse.move(point.x,point.y);await p.waitForFunction(()=>window.studioTest.getPreview().nativeHoverPanels?.some(p=>p.text==='Texto dinâmico'));
 const text=await p.evaluate(()=>window.studioTest.getDocument().text);assert.equal(JSON.parse(text)['main@common_buttons.light_text_button'].controls.flatMap(row=>Object.keys(row)).filter(key=>key.endsWith('@common.hover_text')).length,1);
 await p.locator('#undo').click();await p.locator('#undo').click();assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text),before);await p.locator('#redo').click();await p.locator('#redo').click();
 const file=path.join(temp,'native_hover_saved.json');await app.app.evaluate(({dialog},file)=>dialog.showSaveDialog=async()=>({canceled:false,filePath:file}),file);const saving=p.evaluate(()=>window.studioTest.save(true));await p.getByRole('dialog',{name:'Compatibilidade da exportação',exact:true}).getByRole('button',{name:'Continuar exportação',exact:true}).click();await saving;assert.equal(await fs.readFile(file,'utf8'),text);
 await p.evaluate(async file=>window.studioTest.addDocument(await window.studio.read(file)),file);assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text),text);
 console.log('PASS native common.hover_text: easy dialog, inherited button response/textures preserved, real mouse hover, existing binding edit, dynamic text, one child, Undo/Redo, save/reopen');
}catch(error){const p=await app.firstWindow();console.log(await p.locator('dialog[open]').allTextContents());await p.screenshot({path:'artifacts/v08-native-hover-failure.png'});throw error;}finally{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
