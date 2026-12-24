import {setPreviewOption} from './ui-commands.js';
import {testResults} from './environment.js';
import {launchWebBrowser,serveBuild} from './environment.js';import assert from 'node:assert/strict';
const web=await serveBuild(),browser=await launchWebBrowser();
try{const page=await browser.newPage({viewport:{width:1700,height:1050}});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>localStorage.setItem('bedrock-onboarding-v1',JSON.stringify({dismissed:true})));await page.goto(web.url);await page.waitForFunction(()=>window.studioTest?.ready);
 const fixture={namespace:'anchor_ui',template:{type:'panel',size:[50,30],controls:[{caption:{type:'label',text:'Inherited',size:[30,10]}}]},root:{type:'panel',size:[400,240],controls:[{back:{type:'panel',anchor_from:'top_left',anchor_to:'top_left',offset:[100,70],size:[80,40],layer:1}},{front:{type:'panel',anchor_from:'top_left',anchor_to:'top_left',offset:[175,105],size:[40,40],layer:2}},{'instance@anchor_ui.template':{offset:[-130,-80]}}]}};
 for(const zoom of ['0.5','1','2']){
  await page.evaluate(data=>{const t=window.studioTest;t.addDocument({name:'handles.json',text:JSON.stringify(data)});t.select(['root']);t.render();t.selectItem(t.getScene().items.find(n=>n.runtimeName==='back'));},fixture);await setPreviewOption(page,'#zoom',zoom);
  const pt=await page.evaluate(()=>{const t=window.studioTest,n=t.getScene().items.find(n=>n.runtimeName==='back'),c=t.getPreview().canvas,r=c.getBoundingClientRect(),s=t.getPreview().options;return{x:r.left+(n.x+n.w)*r.width/s.width,y:r.top+(n.y+n.h)*r.height/s.height,dx:24*r.width/s.width,dy:16*r.height/s.height};});
  await page.locator('#canvas').scrollIntoViewIfNeeded();
  // Scroll can move the canvas: recompute the client point from its current DOM rectangle.
  const start=await page.evaluate(()=>{const t=window.studioTest,n=t.getScene().items.find(n=>n.runtimeName==='back'),r=t.getPreview().canvas.getBoundingClientRect(),s=t.getPreview().options;return{x:r.left+(n.x+n.w)*r.width/s.width,y:r.top+(n.y+n.h)*r.height/s.height};});
  // D14: Shift mantém a proporção; Ctrl desliga as guias. Ctrl antes do clique abre o laço, então entra depois.
  await page.mouse.move(start.x,start.y);assert.match(await page.locator('#canvas').evaluate(c=>c.style.cursor),/se-resize/);await page.mouse.down();await page.keyboard.down('Control');await page.mouse.move(start.x+pt.dx,start.y+pt.dy,{steps:5});await page.mouse.up();await page.keyboard.up('Control');
  const size=await page.evaluate(()=>window.studioTest.getDocument().data.root.controls[0].back.size);assert.deepEqual(size,[104,56]);assert.deepEqual(await page.evaluate(()=>window.studioTest.getDocument().data.root.controls[1].front.size),[40,40]);
  await page.locator('#undo').click();assert.deepEqual(await page.evaluate(()=>window.studioTest.getDocument().data.root.controls[0].back.size),[80,40]);
 }
 await page.evaluate(()=>{const t=window.studioTest;t.selectItem(t.getScene().items.find(n=>n.runtimeName==='caption'));});await page.getByRole('button',{name:'Âncoras · 3×3',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Editar âncoras'});await dialog.getByRole('button',{name:'Superior esquerdo · anchor_from',exact:true}).click();await dialog.getByRole('button',{name:'Inferior direito · anchor_to',exact:true}).click();
 let data=await page.evaluate(()=>window.studioTest.getDocument().data);assert.equal(data.template.controls[0].caption.anchor_from,'top_left');assert.equal(data.template.controls[0].caption.anchor_to,'bottom_right');assert.equal(data.root.controls[2]['instance@anchor_ui.template'].controls,undefined);
 await dialog.getByRole('button',{name:'Fechar',exact:true}).click();await page.locator('#undo').click();data=await page.evaluate(()=>window.studioTest.getDocument().data);assert.equal(data.template.controls[0].caption.anchor_to,undefined);assert.equal(data.template.controls[0].caption.anchor_from,'top_left');assert.equal(data.root.controls[2]['instance@anchor_ui.template'].controls,undefined);
 await page.locator('#smart-guides-settings').click();await page.getByRole('dialog').getByRole('button',{name:'Fechar',exact:true}).click();
 await page.screenshot({path:testResults+'anchors-handles-ready.png'});assert.deepEqual(errors,[]);console.log('PASS web UI: overlapping resize handle at 50/100/200%, single undo, inherited anchors written in the single-use template declaration without copying the tree, settings dialog');
}finally{await browser.close();await web.close();}
