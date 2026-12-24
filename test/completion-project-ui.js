import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-completion-project-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});
 await p.locator('#code').click();await p.waitForFunction(()=>window.studioTest.editor.workspace?.editor.getModel());
 await p.evaluate(()=>{const t=window.studioTest;
  t.addDocument({name:'completion_source.json',text:JSON.stringify({namespace:'completion_source',move:{anim_type:'offset',from:[0,0],to:[20,0],duration:1,play_event:'button.project_move'},base:{type:'image',texture:'textures/ui/white'},main:{type:'button',button_mappings:[{from_button_id:'button.menu_select',to_button_id:'button.project_move',mapping_type:'pressed'}],bindings:[{binding_name:'#project_caption',binding_type:'global'}]}})});
  t.addDocument({name:'_ui_defs.json',text:JSON.stringify({ui_defs:['ui/completion_source.json']})});
 });
 const options=p.locator('.suggest-widget.visible .monaco-list-row');
 async function suggest(data,marker,{explicit=true,empty=false}={}){
  await p.keyboard.press('Escape');
  await p.evaluate(({data,marker})=>{const t=window.studioTest;t.addDocument({name:'completion_probe.json',text:JSON.stringify(data,null,2)});const e=t.editor,pos=e.state.doc.toString().indexOf(marker)+marker.length;e.dispatch({selection:{anchor:pos}});e.focus();},{data,marker});
  if(explicit)await p.keyboard.press('Control+Space');else await p.keyboard.type('t');
  if(empty){await p.waitForTimeout(250);assert.equal(await options.count(),0);return [];}
  await options.first().waitFor();
  const labels=await options.allTextContents();console.log(JSON.stringify({marker,labels}));console.log('STATE',await p.evaluate(()=>({source:window.studioTest.getEditDocument().name,text:window.studioTest.editor.state.doc.toString(),scene:window.studioTest.registry.documents.map(d=>d.namespace)})));return labels;
 }
 const event={namespace:'probe',main:{type:'panel'},move:{anim_type:'alpha',play_event:'button.project_',from:0,to:1,duration:1}};
 let labels=await suggest(event,'button.project_');assert(labels.some(x=>x.includes('button.project_move')));assert(!labels.some(x=>x.includes('screen.enter')));
 labels=await suggest({namespace:'completion_',main:{type:'panel'}},'completion_');assert(labels.some(x=>x.includes('completion_source')));
 labels=await suggest({ui_defs:['ui/completion_']},'ui/completion_');assert(labels.some(x=>x.includes('ui/completion_source.json')));
 labels=await suggest({namespace:'probe',main:{type:'label',bindings:[{binding_name:'#project_'}]}},'#project_');assert(labels.some(x=>x.includes('#project_caption')));
 labels=await suggest({namespace:'probe',main:{type:'panel',anims:['@completion_source.']}},'@completion_source.');assert(labels.some(x=>x.includes('@completion_source.move')));assert(!labels.some(x=>x.includes('@completion_source.base')));
 // The edited instance inherits image, so image properties must be offered without a local type.
 labels=await suggest({namespace:'probe','main@completion_source.base':{keep_:'x'}},'keep_');assert(labels.some(x=>x.includes('keep_ratio')));
 labels=await suggest({namespace:'probe','main@completion_source.base':{font_:'x'}},'font_',{empty:true});assert(!labels.some(x=>x.includes('font_size')));
 labels=await suggest({namespace:'probe',main:{type:'panel',button_mappings:[{mapping_type:'p'}]}},'"mapping_type": "p');assert(labels.some(x=>x.includes('pressed')));assert(!labels.some(x=>x.includes('texture')));
 await p.keyboard.press('Escape');
 // Committing a suggestion updates JSON, and survives a save/reopen round trip.
 await suggest(event,'button.project_');await options.filter({hasText:'button.project_move'}).click();
 const written=await p.evaluate(()=>window.studioTest.getDocument().text);assert.equal(JSON.parse(written).move.play_event,'button.project_move');
 const file=path.join(temp,'completion_saved.json');await fs.writeFile(file,written);const reopened=await fs.readFile(file,'utf8');
 await p.evaluate(text=>window.studioTest.addDocument({name:'completion_reopened.json',text}),reopened);
 assert.equal(await p.evaluate(()=>window.studioTest.getDocument().data.move.play_event),'button.project_move');
 console.log('PASS project events, namespaces, registered UI paths, bindings, animation-only references, inherited image property filtering, mapping enums and suggestion save/reopen');
}catch(error){const p=await app.firstWindow();console.log(await p.locator('.suggest-widget').allTextContents());await p.screenshot({path:'artifacts/v08-completion-project-failure.png'});throw error;}
finally{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
