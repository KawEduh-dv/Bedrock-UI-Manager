import {launchTestApp} from './launch-test-app.js';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
// REV2-animacoes-2: uma animação nova com o mesmo nome curto de uma chave `nome@base` do arquivo não pode
// gravar por cima dessa definição. O diálogo recusa o nome, e um segmento novo não cai nessa chave.
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-anim-collision-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const doc={namespace:'m',base_panel:{type:'panel',size:[20,20]},'fade@m.base_panel':{size:[40,40]},'fade_x_segment_2@m.base_panel':{size:[50,50]},
  main:{type:'panel',size:[300,180],controls:[{alvo:{type:'image',texture:'textures/ui/white',size:[30,30],offset:[10,0]}}]}};
 await p.evaluate(doc=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'m.json',text:JSON.stringify(doc)});const n=t.getScene().items.find(n=>n.runtimeName==='alvo');t.selectItem(n);t.animationTools.open(n);},doc);
 await p.locator('#animation-list').getByRole('button',{name:/Nova animação/}).click();
 const dialog=p.locator('dialog.animation-create-dialog');
 await dialog.getByLabel('Propriedade animada').selectOption('alpha');
 // ANIM-26: o nome fica em 'Eventos e opções avançadas', fechado ao abrir o diálogo.
 await dialog.locator('summary',{hasText:'Eventos e opções avançadas'}).click();
 await dialog.getByLabel('Nome',{exact:true}).fill('fade');
 await dialog.getByRole('button',{name:'Criar e aplicar'}).click();
 let d=await p.evaluate(()=>JSON.parse(window.studioTest.getDocument().text));
 assert.deepEqual(d['fade@m.base_panel'],{size:[40,40]},'a definição fade@m.base_panel foi sobrescrita: '+JSON.stringify(d['fade@m.base_panel']));
 assert.ok(!Object.hasOwn(d,'fade'),'o diálogo aceitou um nome que já existe como fade@m.base_panel');
 assert.ok(await dialog.isVisible(),'o diálogo fechou sem recusar o nome repetido');
 // Com um nome livre, uma cadeia de 3 keyframes não pode usar a chave fade_x_segment_2@m.base_panel.
 await dialog.getByLabel('Nome',{exact:true}).fill('fade_x');
 await dialog.getByRole('button',{name:'Criar e aplicar'}).click();
 await p.evaluate(()=>{const a=window.studioTest.animationTools,t=a.track,pts=t.model.points;
  t.model={...t.model,points:[pts[0],{...pts.at(-1),id:'meio',time:pts.at(-1).time/2},pts.at(-1)]};a.commit();});
 d=await p.evaluate(()=>JSON.parse(window.studioTest.getDocument().text));
 assert.deepEqual(d['fade_x_segment_2@m.base_panel'],{size:[50,50]},'um segmento novo caiu em fade_x_segment_2@m.base_panel');
 const chain=Object.entries(d).filter(([,v])=>v?.anim_type==='alpha').map(([k])=>k);
 assert.equal(chain.length,2,'cadeia esperada com 2 segmentos: '+chain.join(', '));
 assert.ok(chain.every(k=>!k.includes('@')),'segmento gravado numa chave com herança: '+chain.join(', '));
 assert.deepEqual(errors,[]);
 console.log('PASS nome repetido recusado e cadeia nova em '+chain.join(', ')+', sem tocar nas chaves com herança.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
