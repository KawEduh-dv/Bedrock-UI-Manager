import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-property-docs-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();p.on('console',message=>{if(message.type()==='error')console.log('CONSOLE',message.text());});await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});
 await app.app.evaluate(({BrowserWindow,shell})=>{const w=BrowserWindow.getAllWindows()[0];w.show();w.webContents.setBackgroundThrottling(false);shell.openExternal=async url=>{globalThis.testDocumentationURL=url;};});
 await p.setViewportSize({width:1500,height:950});
 await p.evaluate(async()=>{
  const t=window.studioTest;
  t.addDocument({name:'property_help.json',text:'{\n  "namespace": "docs",\n  // JSONC keeps working after comments\n  "main": {\n    "type": "image",\n    "anchor_from": "center",\n    "texture": "textures/studio_",\n    "size": [100, 40]\n  }\n}'});
  const image=new Image();image.src='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==';await image.decode();
  t.assets.paths.set('textures/studio_test','fixture');t.assets.images.set('textures/studio_test',image);
 });
 await p.locator('#code').click();await p.waitForFunction(()=>window.studioTest.editor.workspace?.editor.getModel());
 const original=await p.evaluate(()=>window.studioTest.getDocument().text);
 const point=await p.evaluate(()=>{const e=window.studioTest.editor;return e.coordsAtPos(e.state.doc.toString().indexOf('anchor_from')+3);});
 console.log('POINT',point,await p.evaluate(point=>{const e=window.studioTest.editor,pos=e.posAtCoords({x:point.left+1,y:point.top+5});return{pos,line:pos===null?null:e.state.doc.lineAt(pos).text,ready:e.workspace.editor.getLayoutInfo(),owner:e.owner.name};},point));await p.mouse.move(point.left+1,point.top+5);
 const help=p.locator('.monaco-hover:not(.hidden)').first();await help.waitFor();
 assert((await help.innerText()).includes('top_left'));assert((await help.innerText()).includes('não verificada'));
 await help.getByRole('link',{name:'Abrir documentação desta propriedade',exact:true}).click();
 assert.match(await app.app.evaluate(()=>globalThis.testDocumentationURL),/wiki.bedrock.dev\/json-ui\/json-ui-documentation/);
 await p.mouse.move(10,10);
 await p.evaluate(()=>{const e=window.studioTest.editor,pos=e.state.doc.toString().indexOf('textures/studio_')+'textures/studio_'.length;e.dispatch({selection:{anchor:pos}});e.focus();});
 await p.keyboard.press('Control+Space');
 await p.locator('.suggest-widget.visible .monaco-list-row').filter({hasText:'textures/studio_test'}).waitFor();
 await p.locator('.suggest-widget.visible .monaco-list-row').filter({hasText:'textures/studio_test'}).hover();
 // Open Monaco suggestion details; image metadata resolves only when requested.
 await p.evaluate(()=>window.studioTest.editor.workspace.editor.trigger('test','toggleSuggestionDetails',{}));
 await p.locator('.suggest-details img').waitFor();
 assert.equal(await p.locator('.suggest-details img').getAttribute('alt'),'textures/studio_test');
 assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text),original);
 await p.screenshot({path:'artifacts/v08-property-docs-ui.png'});
 console.log('PASS JSONC property hover, shared choices, documentation link, lazy texture preview and read-only interaction');
}catch(error){const p=await app.firstWindow();p.on('console',message=>{if(message.type()==='error')console.log('CONSOLE',message.text());});console.log(await p.evaluate(()=>({hoverCalls:window.studioTest.editor.hoverCalls,point:window.studioTest.editor.point,owner:window.studioTest.editor.owner.name})));console.log(await p.locator('.monaco-hover,.suggest-details').allTextContents());await p.screenshot({path:'artifacts/v08-property-docs-failure.png'});throw error;}finally{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
