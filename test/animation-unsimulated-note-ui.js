import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-28: a faixa com start_event, activated, destroy_at_end ou scale_from_starting_alpha avisa que a prévia
// não simula esses campos; faixa sem eles não mostra o aviso.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-anim-note-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const doc={namespace:'m',some:{anim_type:'alpha',from:1,to:0,duration:0.5,destroy_at_end:'b',activated:'#ativo'},comum:{anim_type:'alpha',from:0,to:1,duration:1},main:{type:'panel',size:[300,180],controls:[{b:{type:'image',texture:'textures/ui/white',size:[30,30],anims:['@m.some']}},{c:{type:'image',texture:'textures/ui/white',size:[30,30],offset:[60,0],anims:['@m.comum']}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'m.json',text:JSON.stringify(doc)});const b=t.getScene().items.find(n=>n.runtimeName==='b');t.selectItem(b);t.animationTools.open(b);},doc);
 const note=async name=>{await p.locator('#animation-list .animation-list-entry',{hasText:new RegExp('^\\s*'+name+'\\s*$')}).first().click();await p.evaluate(()=>{const a=window.studioTest.animationTools;a.inspectorTab='animation';a.renderInspector();});return p.locator('#animation-keyframe-inspector .animation-preview-note').allTextContents();};
 const some=await note('some');
 assert.equal(some.length,1,'sem aviso para destroy_at_end e activated');
 assert.match(some[0],/activated, destroy_at_end/);
 assert.deepEqual(await note('comum'),[]);
 // O aviso não muda o arquivo.
 const d=await p.evaluate(()=>JSON.parse(window.studioTest.getDocument().text));
 assert.deepEqual(d.some,doc.some);
 assert.deepEqual(errors,[]);
 console.log('PASS aviso de campos não simulados em some, nenhum em comum.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
