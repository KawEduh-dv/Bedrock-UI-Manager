import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {actionFormProject} from '../src/action-form-project.js';
import {actionFormTemplateModel} from '../src/action-form-template-model.js';
import {evaluate} from '../src/expression.js';
import {Document,Registry} from '../src/model.js';
import {folderExportPlan} from '../src/folder-export-plan.js';
const {exportFolder}=createRequire(import.meta.url)('../folder-export.cjs');
const forms=[{title:'fnaf1cam',namespace:'fnaf1cam'},{title:"Shop ' special",namespace:'shop',template:'grid'},{title:'Storage',namespace:'storage'}];

test('separate title forms route exclusively, preserve vanilla/modal fallback and source template',()=>{
 const before=JSON.stringify(actionFormTemplateModel),project=actionFormProject(forms),router=project.files[0].data;
 assert.equal(router.main_screen_content.controls[0].server_form_factory.control_ids.custom_form,'@server_form.custom_form');
 for(const title of [...forms.map(f=>f.title),'Other','fnaf1cam extra']){
  const active=router.template_router.controls.filter(row=>evaluate(Object.values(row)[0].bindings[1].source_property_name,{'#template_title':title}));
  assert.equal(active.length,1);assert.equal(Object.keys(active[0])[0],forms.some(f=>f.title===title)?forms.find(f=>f.title===title).namespace+'@'+forms.find(f=>f.title===title).namespace+'.menu':'normal@server_form.long_form');
 }
 for(const file of project.files.slice(1,-1)){
  assert.equal(file.name,file.data.namespace+'.json');
  const text=JSON.stringify(file.data);assert(!text.includes('jsonui_infinity_template.'));assert(text.includes('button.form_button_click'));assert(text.includes('collection_details'));assert(text.includes('#form_button_texture'));
  assert.equal(file.data.scroll_form_panel.controls[1].buttons.collection_name,'form_buttons');
  assert(!text.includes('collection_index')); // no hard-coded response IDs or fixed list of options
 }
 assert.deepEqual(project.files.at(-1).data.ui_defs,['ui/fnaf1cam.json','ui/shop.json','ui/storage.json']);
 assert.equal(JSON.stringify(actionFormTemplateModel),before);
 for(const namespace of ['../bad','con','server_form','two words'])assert.throws(()=>actionFormProject([{title:'x',namespace}]));
 assert.throws(()=>actionFormProject([forms[0],forms[0]]),/únicos/);
});

test('export from any unsaved form includes router and sibling layouts, reopens all references without touching active pack',async t=>{
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-title-forms-'));t.after(()=>fs.rm(temp,{recursive:true,force:true}));
 const docs=actionFormProject(forms).files.map(row=>new Document({name:row.name,text:JSON.stringify(row.data),formBundle:'forms'})),registry=new Registry();registry.set(docs.map(d=>d.data));
 const resources={project:'existing-pack',sources:new Map([['existing-pack',{id:'existing-pack',files:[],texts:[]}]]),files:[],globals:{},documentSources:new WeakMap(),texturePath:()=>null};
 const plan=await folderExportPlan(docs[1],registry,resources,docs);
 assert.equal(plan.project,undefined);assert(plan.uiFiles.includes('ui/server_form.json'));assert(plan.uiFiles.includes('ui/storage.json'));
 const result=await exportFolder({parent:temp,...plan}),defs=JSON.parse(await fs.readFile(path.join(result.path,'ui/_ui_defs.json'),'utf8'));
 const reopened=await Promise.all(defs.ui_defs.map(async f=>JSON.parse(await fs.readFile(path.join(result.path,f),'utf8')))),fresh=new Registry();fresh.set(reopened);
 for(const form of forms)assert(fresh.lookup(form.namespace+'.menu',reopened[0]));
 assert.equal(reopened.find(d=>d.namespace==='server_form').template_router.controls.length,4);
 docs[2].setText('{');await assert.rejects(()=>folderExportPlan(docs[1],registry,resources,docs),/Formulário inválido/);
});
