import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// ANIM-24: Renomear pelo menu da lista abre um campo próprio (sem prompt) e renomeia de fato; pelo Inspector,
// também sobra uma só definição, com as referências do arquivo no nome novo.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-anim-rename-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const doc={namespace:'m',fade:{anim_type:'alpha',from:0,to:1,duration:1},main:{type:'panel',size:[300,180],controls:[{b:{type:'image',texture:'textures/ui/white',size:[30,30],alpha:'@m.fade'}},{c:{type:'image',texture:'textures/ui/white',size:[30,30],offset:[60,0],anims:['@m.fade']}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'m.json',text:JSON.stringify(doc)});const b=t.getScene().items.find(n=>n.runtimeName==='b');t.selectItem(b);t.animationTools.open(b);},doc);
 const entry=p.locator('#animation-list .animation-list-entry',{hasText:/^\s*fade\s*$/}).first();
 await entry.click();
 await entry.click({button:'right'});
 await p.locator('.animation-context-menu').getByRole('menuitem',{name:'Renomear',exact:true}).click();
 const dialog=p.locator('dialog[aria-label="Renomear animação"]');
 await dialog.waitFor({timeout:3000}).catch(()=>{});
 assert.equal(await dialog.count(),1,'Renomear não abriu um campo: '+(await p.evaluate(()=>window.studioTest.animationTools.status?.textContent||''))+' '+errors.join(' | '));
 await dialog.getByLabel('Novo nome da animação').fill('surgir');
 await dialog.getByRole('button',{name:'Renomear'}).click();
 let d=await p.evaluate(()=>JSON.parse(window.studioTest.getDocument().text));
 assert.ok(!('fade' in d),'a definição antiga ficou no arquivo');
 assert.deepEqual(d.surgir,doc.fade);
 assert.equal(d.main.controls[0].b.alpha,'@m.surgir');
 assert.deepEqual(d.main.controls[1].c.anims,['@m.surgir']);
 assert.equal(await p.evaluate(()=>window.studioTest.animationTools.track?.reference),'@m.surgir');
 // Inspector: campo Nome da animação.
 await p.evaluate(()=>{const a=window.studioTest.animationTools;a.inspectorTab='animation';a.renderInspector();});
 const name=p.locator('#animation-keyframe-inspector').getByLabel('Nome da animação',{exact:true});
 await name.fill('aparecer');await name.press('Enter');await name.blur();
 d=await p.evaluate(()=>JSON.parse(window.studioTest.getDocument().text));
 assert.deepEqual(Object.keys(d).filter(k=>d[k]?.anim_type),['aparecer'],'definições: '+Object.keys(d).join(', '));
 assert.equal(d.main.controls[0].b.alpha,'@m.aparecer');
 assert.deepEqual(d.main.controls[1].c.anims,['@m.aparecer']);
 // Um Ctrl+Z desfaz a renomeação inteira.
 await p.evaluate(()=>window.studioTest.getDocument().undo());
 d=await p.evaluate(()=>JSON.parse(window.studioTest.getDocument().text));
 assert.ok('surgir' in d&&!('aparecer' in d));assert.equal(d.main.controls[0].b.alpha,'@m.surgir');
 assert.deepEqual(errors,[]);
 console.log('PASS renomear pelo menu e pelo Inspector deixa uma só definição, com as referências no nome novo.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
