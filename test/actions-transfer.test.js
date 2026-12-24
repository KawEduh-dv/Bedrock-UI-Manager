import test from 'node:test';import assert from 'node:assert/strict';
import {Document,Registry} from '../src/model.js';import {layout} from '../src/layout.js';
import {conditionExpression,conditionBinding,actionMapping,bindingConnection,replaceCondition} from '../src/actions.js';
import {captureControls,pasteControls,cutControls} from '../src/control-transfer.js';
import {transformSceneMany} from '../src/drag.js';
import {missingTemplateVariables,templateRequirementChanges} from '../src/export-validation.js';

test('native condition tree serializes booleans, comparisons, and/or/not and scoped control connections',()=>{
 const condition={kind:'all',children:[{kind:'compare',operator:'>=',left:{kind:'symbol',name:'#level'},right:{kind:'literal',value:3}},{kind:'not',child:{kind:'symbol',name:'#disabled'}}]};
 assert.equal(conditionExpression(condition),'((#level >= 3) and (not #disabled))');
 const compiled=conditionBinding(condition,'#visible');assert.equal(compiled[0].binding_name,'#level');assert.equal(compiled.at(-1).binding_type,'view');assert.equal(compiled.at(-1).target_property_name,'#visible');
 assert.equal(conditionBinding(condition,'#enabled',{sourceControl:'switch'})[0].source_control_name,'switch');
 const bindings=replaceCondition([{binding_name:'#other'},{binding_type:'view',target_property_name:'#visible',source_property_name:'false'}],condition,'#visible');assert(bindings.some(b=>b.binding_name==='#other'));assert.equal(bindings.filter(b=>b.target_property_name==='#visible').length,1);
 assert.throws(()=>actionMapping('button.menu_select','run arbitrary js()'),/válidos/);
 assert.deepEqual(bindingConnection({type:'collection',source:'#name',target:'#text',collection:'unknown_rows'}),{binding_type:'collection',binding_name:'#name',binding_name_override:'#text',binding_collection_name:'unknown_rows'});
});

test('transitive copy across namespaces includes definitions and animations, avoids conflicts, and retains runtime inputs',()=>{
 const source=new Document({text:JSON.stringify({namespace:'alien',fade:{anim_type:'alpha',from:0,to:1,duration:.5},caption:{type:'label',text:'#runtime_text',size:[60,12],anims:['@fade']},button:{type:'button',size:[80,20],controls:[{'text@caption':{}}]},root:{type:'panel',controls:[{'a@alien.button':{offset:[-40,0]}},{'b@alien.button':{offset:[40,0]}}]}})}),target=new Document({text:JSON.stringify({namespace:'dest',alien_button:{type:'panel'},root:{type:'panel',size:[300,200],controls:[{a:{type:'image',size:[8,8]}}]}})}),r=new Registry();r.set([source.data,target.data]);
 const scene=layout(source.data,'root',r,480,270,{}, {overrides:{'#runtime_text':'SIMULATED'}}),nodes=scene.items.filter(n=>n.value.type==='button'),original=source.text,clip=captureControls(source,[...nodes,nodes[0].kids[0]],r);
 assert.equal(clip.entries.length,2);assert.equal(clip.graph.definitions.size,3);assert(!JSON.stringify(clip.entries.map(e=>e.value)).includes('SIMULATED'));
 const parent=layout(target.data,'root',r,480,270).items[0],result=pasteControls(target,parent,clip,r);target.editMany(result.patches);assert.equal(source.text,original);assert.equal(target.data.root.controls.length,3);assert(Object.hasOwn(target.data,'alien_button_2'));
 const reopened=new Document({text:target.text});r.set([reopened.data]);const copied=layout(reopened.data,'root',r,480,270,{}, {overrides:{'#runtime_text':'NOW'}});assert.equal(copied.items.filter(n=>n.value.text==='NOW').length,2);assert(!copied.warnings.some(w=>w.startsWith('Referência não resolvida')));assert(target.text.includes('@dest.alien_fade'));
 target.undo();assert.equal(target.data.root.controls.length,1);target.redo();assert.equal(target.data.root.controls.length,3);
});

test('cut multiple siblings is one reversible structural edit and a partial copy keeps its declared layout option',()=>{
 const d=new Document({text:JSON.stringify({namespace:'test',root:{type:'panel',controls:['a','b','c'].map(name=>({[name]:{type:'label',text:name,size:['50%',12]}}))}})}),r=new Registry();r.set([d.data]);const scene=layout(d.data,'root',r,480,270),nodes=scene.items.filter(n=>['a','c'].includes(n.runtimeName)),before=d.text;
 const clip=captureControls(d,nodes,r);d.editMany(cutControls(d,nodes));assert.deepEqual(d.data.root.controls.map(e=>Object.keys(e)[0]),['b']);d.undo();assert.equal(d.text,before);
 const result=pasteControls(d,scene.items[0],clip,r,{geometry:'declared'});d.editMany(result.patches);assert.deepEqual(Object.values(d.data.root.controls.at(-1))[0].size,['50%',12]);
});
test('copy resolves both parameterized template branches without rewriting literal caption text or dynamic reference syntax',()=>{
 const d=new Document({text:JSON.stringify({namespace:'alien',one:{type:'label',text:'ONE'},two:{type:'label',text:'TWO'},template:{type:'panel',size:[80,30],controls:[{'content@$content':{}},{literal:{type:'label',text:'$caption'}}]},root:{type:'panel',controls:[{'a@alien.template':{$content:'one',$caption:'one'}},{'b@alien.template':{$content:'two',$caption:'one'}}]}})}),t=new Document({text:JSON.stringify({namespace:'other',root:{type:'panel'}})}),r=new Registry();r.set([d.data,t.data]);const scene=layout(d.data,'root',r,480,270),clip=captureControls(d,scene.items.filter(n=>['a','b'].includes(n.runtimeName)),r);assert(clip.graph.definitions.has('alien.one'));assert(clip.graph.definitions.has('alien.two'));
 const result=pasteControls(t,layout(t.data,'root',r,480,270).items[0],clip,r);t.editMany(result.patches);assert(t.text.includes('content@$content'));assert(!t.text.includes('@alien.$'));r.set([t.data]);const copied=layout(t.data,'root',r,480,270);assert(copied.items.some(n=>n.value.text==='ONE'));assert(copied.items.some(n=>n.value.text==='TWO'));assert.equal(copied.items.filter(n=>n.value.text==='one').length,2);
});

test('live multi drag projects every selected subtree, with shared original parents and unchanged siblings',()=>{
 const data={namespace:'test',root:{type:'panel',controls:[{a:{type:'panel',size:[30,20],offset:[-50,0],controls:[{caption:{type:'label',text:'A'}}]}},{b:{type:'label',text:'B',offset:[40,0]}},{other:{type:'image'}}]}},r=new Registry();r.set([data]);const scene=layout(data,'root',r,480,270),a=scene.items.find(n=>n.name==='a'),b=scene.items.find(n=>n.name==='b'),out=transformSceneMany(scene,[{item:a,dx:13,dy:9},{item:b,dx:13,dy:9}]);
 for(const name of ['a','caption','b']){const old=scene.items.find(n=>n.name===name),next=out.items.find(n=>n.name===name);assert.equal(next.x,old.x+13);assert.equal(next.y,old.y+9);}
 assert.equal(out.items.find(n=>n.name==='other').x,scene.items.find(n=>n.name==='other').x);assert.equal(out.items.find(n=>n.name==='caption').parent,out.items.find(n=>n.name==='a'));
});

test('template audits respect child scopes and distinguish pre-existing requirements from new regressions',()=>{
 const parent={key:'p',name:'p',vars:{},raw:{controls:[{child:{'$local':'ok',text:'$local'}}]}},child={key:'c',runtimeName:'child',vars:{$local:'ok'},raw:{$local:'ok',text:'$local'}};
 assert.deepEqual(missingTemplateVariables([parent,child]),[]);
 const missing={key:'b',runtimeName:'button',vars:{},raw:{text:'$old'}};const extra={key:'new',runtimeName:'checkbox',vars:{},raw:{toggle_name:'$toggle_name'}};
 assert.deepEqual(templateRequirementChanges([missing,extra],[missing]).map(i=>[i.name,i.introduced]),[['$old',false],['$toggle_name',true]]);
});
