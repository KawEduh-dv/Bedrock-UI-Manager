// Usa a base vanilla (exemplo completo do bem_vindo.json ou common_buttons): sem ela, bloqueia (BLD-27, D29).
import {requireVanillaBase} from './environment.js';await requireVanillaBase();
import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-code-caret-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].show());await p.evaluate(()=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'library.json',text:JSON.stringify({namespace:'shared',base:{type:'panel',size:[100,60],controls:[{background:{type:'image',texture:'textures/ui/white',size:[60,20]}}]}},null,2)});t.addDocument({name:'context.json',text:JSON.stringify({namespace:'context',main:{type:'panel',size:[200,100],controls:[{'instance@shared.base':{}}]}},null,2)});const node=t.getScene().items.find(n=>n.runtimeName==='background');t.selectItem(node);document.getElementById('split').click();const text=t.editor.state.doc.toString(),at=text.indexOf('"background"')+2;if(at<2)throw Error('fixture source not selected');t.editor.dispatch({selection:{anchor:at}});t.editor.focus();window.caretContext=t.getDocument().text;});
 await p.keyboard.type('renamed_',{delay:340});await p.waitForTimeout(500);const result=await p.evaluate(()=>({name:window.studioTest.getEditDocument().name,line:window.studioTest.editor.state.doc.lineAt(window.studioTest.editor.state.selection.main.head).number,text:window.studioTest.editor.state.doc.toString(),contextIntact:window.studioTest.getDocument().text===window.caretContext}));console.log(JSON.stringify(result));assert.equal(result.name,'library.json');assert(result.text.includes('brenamed_ackground'));assert(result.line>3);assert(result.contextIntact);
 await p.keyboard.press('Control+End');await p.keyboard.type('!');await p.waitForTimeout(450);
 assert.equal(await p.evaluate(()=>window.studioTest.getEditDocument().name),'library.json');
 assert.equal(await p.evaluate(()=>window.studioTest.getEditDocument().valid),false);
 await p.keyboard.press('Control+z');await p.waitForTimeout(450);
 assert.equal(await p.evaluate(()=>window.studioTest.getEditDocument().text),result.text);
 await p.evaluate(()=>{const t=window.studioTest;t.selectItem(t.getScene().items.find(n=>n.runtimeName==='main'));});
 assert.equal(await p.evaluate(()=>window.studioTest.getEditDocument().name),'context.json');
 assert.equal(await p.evaluate(()=>window.studioTest.getDocument().text===window.caretContext),true);
 console.log('PASS inherited definition rename while typing keeps source document/caret and active composition unchanged.');
}finally{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
