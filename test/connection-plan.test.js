import test from 'node:test';import assert from 'node:assert/strict';
import {planConnection,connectionEvents} from '../src/connection-plan.js';import {Document,Registry} from '../src/model.js';import {layout} from '../src/layout.js';
function fixture(){const d=new Document({text:JSON.stringify({namespace:'links',move:{anim_type:'offset',from:[0,0],to:[20,0],duration:1,play_event:'button.move'},base:{type:'image',size:[20,20],texture:'textures/ui/white'},main:{type:'panel',size:[300,180],controls:[{toggle:{type:'toggle',size:[20,20]}},{button:{type:'button',size:[40,20],button_mappings:[{from_button_id:'button.menu_select',to_button_id:'button.move',mapping_type:'pressed'}]}},{'a@links.base':{offset:[10,0]}},{'b@links.base':{offset:[30,0]}},{text:{type:'label',text:'Hello'}},{out:{type:'label',text:'Before'}}]}})}),registry=new Registry();registry.set([d.data]);const items=layout(d.data,'main',registry,300,180).items;return{d,registry,items,find:name=>items.find(n=>n.runtimeName===name)};}
test('native view link retains destination bindings and never mutates source or shared templates',()=>{
 const f=fixture(),before=f.d.text,target=f.find('a'),plan=planConnection({...f,source:f.find('toggle'),target,kind:'toggle_visible'});
 assert(plan.canApply);assert.equal(plan.classification,'Exige binding/contexto');assert.deepEqual(plan.properties.bindings,[{binding_type:'view',source_control_name:'toggle',source_property_name:'#toggle_state',target_property_name:'#visible'}]);assert.equal(f.d.text,before);
 assert.equal(planConnection({...f,source:f.find('text'),target:f.find('out'),kind:'text'}).properties.bindings[0].target_property_name,'#text');
});
test('toggle visibility can invert checked state and combine an existing visibility rule without discarding bindings',()=>{
 const f=fixture(),source=f.find('toggle'),target=f.find('a'),binding={binding_name:'#allow_visible',binding_name_override:'#visible'},other={binding_name:'#unrelated'};target.raw.bindings=[binding,other];target.value.bindings=target.raw.bindings;const before=JSON.stringify(target.raw),plan=planConnection({...f,source,target,kind:'toggle_visible',invert:true,combineExisting:true});assert(plan.canApply);assert.equal(plan.properties.bindings.length,4);assert.equal(plan.properties.bindings[0].binding_name,'#allow_visible');assert.equal(plan.properties.bindings[0].binding_name_override,'#studio_original_visible');assert.deepEqual(plan.properties.bindings[1],other);assert.equal(plan.properties.bindings[2].source_property_name,'(not #toggle_state)');assert.equal(plan.properties.bindings[3].source_property_name,'(#studio_original_visible and #studio_toggle_visible)');assert.equal(plan.properties.bindings[3].target_property_name,'#visible');assert.equal(JSON.stringify(target.raw),before);assert(!planConnection({...f,source,target,kind:'toggle_visible'}).canApply);
});
test('button animation requires a configured matching event and preserves static design properties',()=>{
 const f=fixture(),before=f.d.text,plan=planConnection({...f,source:f.find('button'),target:f.find('a'),kind:'animation',reference:'@links.move'});assert(plan.canApply);assert.equal(plan.properties.offset,undefined);assert.deepEqual(plan.properties.anims,['@links.move']);assert.equal(plan.classification,'Estrutura JSON UI · execução Minecraft pendente');assert.equal(f.d.text,before);
 assert(!planConnection({...f,source:f.find('toggle'),target:f.find('a'),kind:'animation',reference:'@links.move'}).canApply);
 assert(!planConnection({...f,source:f.find('button'),target:f.find('a'),kind:'arbitrary_color'}).canApply);
});

test('event discovery resolves inherited button mappings and skips ignored mappings without modifying templates',()=>{
 const data={namespace:'inherited_actions',button_base:{type:'button',button_mappings:[{from_button_id:'button.menu_select',to_button_id:'$event',mapping_type:'pressed'},{from_button_id:'button.menu_select',to_button_id:'button.ignored',ignored:'$skip'},{from_button_id:'button.menu_ok',to_button_id:'button.confirm',mapping_type:'focused'}]},main:{type:'panel',controls:[{'trigger@inherited_actions.button_base':{$event:'button.open',$skip:true}}]}};
 const before=JSON.stringify(data),registry=new Registry();registry.set([data]);const items=layout(data,'main',registry,320,180).items,source=items.find(n=>n.runtimeName==='trigger');
 assert.equal(data.main.controls[0]['trigger@inherited_actions.button_base'].button_mappings,undefined);assert.deepEqual(connectionEvents(source,items),['button.open','button.confirm']);assert.equal(JSON.stringify(data),before);
});

test('adding an opposite event keeps earlier transitions and base layout; same-event conflicts cannot silently replace them',()=>{
 const f=fixture(),source=f.find('button'),target=f.find('a');
 f.d.data.close={anim_type:'offset',from:[20,0],to:[0,0],duration:.4,play_event:'button.close'};
 f.d.data.other={anim_type:'offset',from:[20,0],to:[40,0],duration:.4,play_event:'button.move'};
 f.registry=new Registry();f.registry.set([f.d.data]);target.raw.anims=['@links.close'];target.value.anims=target.raw.anims;
 const before=JSON.stringify(target.raw),p=planConnection({...f,source,target,kind:'animation',reference:'@links.move'});
 assert(p.canApply);assert.deepEqual(p.properties,{anims:['@links.close','@links.move']});assert.equal(JSON.stringify(target.raw),before);
 target.raw.anims.push('@links.other');target.value.anims=target.raw.anims;
 const conflict=planConnection({...f,source,target,kind:'animation',reference:'@links.move'});assert.equal(conflict.canApply,false);assert.match(conflict.message,/mesma propriedade/);assert.deepEqual(target.raw.offset,[10,0]);
 source.value.button_mappings[0].ignored=true;
 const ignored=planConnection({...f,source,target,kind:'animation',reference:'@links.move'});assert.equal(ignored.canApply,false);assert.match(ignored.message,/nenhum/);
});
test('connections refuse duplicate runtime names, dynamic bindings, conflicting targets and ambiguous toggle wrappers',()=>{
 const f=fixture(),source=f.find('toggle'),target=f.find('a');
 assert(!planConnection({...f,items:[...f.items,{...source,key:'other'}],source,target,kind:'toggle_visible'}).canApply);
 assert(!planConnection({...f,source,target:{...target,raw:{...target.raw,bindings:'$dynamic'}},kind:'toggle_visible'}).canApply);
 assert(!planConnection({...f,source,target:{...target,raw:{...target.raw,bindings:[{binding_name_override:'#visible'}]}},kind:'toggle_visible'}).canApply);
 const wrapper=f.find('main');assert(planConnection({...f,source:wrapper,target,kind:'toggle_visible'}).canApply);
 assert(!planConnection({...f,items:[...f.items,{...source,key:'other',runtimeName:'second'}],source:wrapper,target,kind:'toggle_visible'}).canApply);
});
