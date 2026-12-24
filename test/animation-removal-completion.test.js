import test from 'node:test';import assert from 'node:assert/strict';
import {Document,Registry} from '../src/model.js';
import {animationRemoval,removalChoices} from '../src/animation-removal.js';
import {createCompletionCatalog} from '../src/completion-catalog.js';

test('deleting a native animation removes recognized links atomically, preserves captions and supports Undo',()=>{
 const d=new Document({text:JSON.stringify({namespace:'a',entry:{anim_type:'offset',from:[1,2],to:[10,20],duration:1},root:{type:'panel',anims:['@a.entry','@a.other'],controls:[{child:{type:'panel',offset:'@a.entry'}},{caption:{type:'label',text:'@a.entry'}}]},other:{anim_type:'wait',duration:1,next:'@a.entry'}})}),r=new Registry();r.set([d.data]);const original=d.text,plan=animationRemoval(d,'@a.entry',r);
 assert.equal(plan.canDelete,true);assert.equal(plan.references.length,3);d.editMany(plan.patches);assert.equal(d.data.entry,undefined);assert.deepEqual(d.data.root.anims,['@a.other']);assert(!Object.hasOwn(d.data.root.controls[0].child,'offset'));assert.equal(d.data.root.controls[1].caption.text,'@a.entry');assert.equal(d.data.other.next,undefined);d.undo();assert.equal(d.text,original);
});

test('ANIM-02: removing a direct reference never writes the animation start as the base value; only the chosen value goes in',()=>{
 const data={namespace:'a',fade:{anim_type:'alpha',from:0,to:1,duration:1},main:{type:'panel',controls:[{button:{type:'button',alpha:'@a.fade'}},{listed:{type:'image',alpha:.5,anims:['@a.fade']}}]}},removal=options=>{const d=new Document({text:JSON.stringify(data)}),r=new Registry();r.set([d.data]);d.editMany(animationRemoval(d,'@a.fade',r,options).patches);return d.data.main.controls;};
 const [removed,listed]=removal();assert(!Object.hasOwn(removed.button,'alpha'));assert.equal(listed.listed.alpha,.5);assert.deepEqual(listed.listed.anims,[]);
 assert.equal(removal({value:1})[0].button.alpha,1);assert.equal(removal({value:0})[0].button.alpha,0);assert.equal(removal({value:1})[1].listed.alpha,.5);
 const points=[{time:0,value:[-40,0]},{time:.5,value:[10,0]},{time:1,value:[0,0]}],choices=removalChoices(points);
 assert.deepEqual(choices.map(row=>row.id),['remove','from','to']);assert.equal(choices[0].value,undefined);assert.deepEqual(choices[1].value,[-40,0]);assert.deepEqual(choices[2].value,[0,0]);
 assert.deepEqual(removalChoices().map(row=>row.id),['remove']);assert.deepEqual(removalChoices([{value:'$start'},{value:1}]).map(row=>row.id),['remove','to']);
});

test('animation completion catalog excludes controls, includes inherited native animations and refreshes on revisions',()=>{
 const registry=new Registry(),data={namespace:'a',move:{anim_type:'offset',from:[0,0],to:[1,1],duration:1},'variant@a.move':{duration:2},root:{type:'panel'}};registry.set([data]);
 const catalog=createCompletionCatalog({registry,assets:{},document:()=>({revision:0,text:''})});
 assert.deepEqual(catalog().animations,['a.move','a.variant']);
 registry.set([{...data,fade:{anim_type:'alpha',from:0,to:1,duration:1}}]);
 assert(catalog().animations.includes('a.fade'));assert(!catalog().animations.includes('a.root'));
});

test('runtime completion indexes literal project events, bindings, namespaces and registered files with revisions',()=>{
 const registry=new Registry(),data={namespace:'demo',anim:{anim_type:'alpha',play_event:'button.demo',reset_event:'$dynamic'},root:{type:'button',button_mappings:[{from_button_id:'button.menu_select',to_button_id:'button.demo'}],bindings:[{binding_name:'#title',binding_type:'global'}]}};registry.set([data]);
 const source={revision:0,text:'',data},assets={revision:0,preparedPaths:new Map([['defs',{result:{data:{ui_defs:['ui/demo.json']}}}]])},catalog=createCompletionCatalog({registry,assets,document:()=>source});
 assert.deepEqual(catalog().events,['button.demo','button.menu_select']);assert.deepEqual(catalog().bindings,['#title']);assert.deepEqual(catalog().namespaces,['demo']);assert.deepEqual(catalog().registeredFiles,['ui/demo.json']);
 source.data={namespace:'new',root:{play_event:'button.new'}};source.revision++;
 assert(catalog().events.includes('button.new'));assert(catalog().namespaces.includes('new'));
 assets.preparedPaths.set('more',{result:{data:{ui_defs:['ui/new.json']}}});assets.revision++;
 assert(catalog().registeredFiles.includes('ui/new.json'));assert(!catalog().events.includes('$dynamic'));
});

test('animation removal refuses shared external definitions and unresolved template parameters',()=>{
 const d=new Document({text:JSON.stringify({namespace:'a',entry:{anim_type:'alpha',from:0,to:1,duration:1},root:{type:'panel','$animation':'@a.entry'}})}),external={namespace:'b',root:{type:'panel',anims:['@a.entry']}},r=new Registry();r.set([d.data,external]);const plan=animationRemoval(d,'@a.entry',r);assert.equal(plan.canDelete,false);assert.equal(plan.ambiguous.length,1);assert.equal(plan.external.length,1);assert.equal(animationRemoval(d,'@b.entry',r).local,false);
});

test('open UI Defs edits shadow prepared files and invalidate catalog when removed',()=>{
 const registry=new Registry();registry.set([]);let rows=[{path:'defs.json',data:{ui_defs:['ui/current.json']}}];
 const catalog=createCompletionCatalog({registry,document:()=>null,registrationDocuments:()=>rows,assets:{preparedPaths:new Map([['defs.json',{result:{data:{ui_defs:['ui/stale.json']}}}]])}});
 assert.deepEqual(catalog().registeredFiles,['ui/current.json']);
 rows=[{path:'defs.json',data:{ui_defs:['ui/edited.json']}}];assert.deepEqual(catalog().registeredFiles,['ui/edited.json']);
 rows=[];assert.deepEqual(catalog().registeredFiles,['ui/stale.json']);
});

test('completion catalogs remain lazy, respect revisions and include inherited parameters',()=>{
 let reads=0;const paths={keys:()=>{reads++;return ['textures/test'][Symbol.iterator]();}},registry={revision:1,references:new Map([['base.panel',{}]])},doc={revision:1,text:'{"$local":"#binding"}'},parent={'$inherited':'#global'},node={key:'child',vars:Object.assign(Object.create(parent),{'$own':3})},catalog=createCompletionCatalog({registry,assets:{paths,languages:new Map([['en_US',{hello:'Hi'}]]),locale:'en_US'},document:()=>doc,selection:()=>node,translate:text=>'en:'+text});
 assert.equal(catalog().translate('help'),'en:help');assert.equal(reads,0);assert.deepEqual(catalog().references,['base.panel']);assert.equal(reads,0);assert(catalog().parameters.includes('$inherited'));assert(catalog().parameters.includes('#global'));assert.deepEqual(catalog().textures,['textures/test']);assert.equal(reads,1);registry.references.set('new.panel',{});registry.revision++;assert(catalog().references.includes('new.panel'));doc.text='"$changed"';doc.revision++;assert(catalog().parameters.includes('$changed'));
});
