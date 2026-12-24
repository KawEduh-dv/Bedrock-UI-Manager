import test from 'node:test';import assert from 'node:assert/strict';
import {actionTrainingDocument,actionTrainingTasks} from '../src/action-training.js';
import {buttonAnimationConnection} from '../src/button-animation-connection.js';
import {Registry,Document} from '../src/model.js';import {layout} from '../src/layout.js';
import {LearningCenter} from '../src/learning-center.js';

test('temporary action exercises localize captions while retaining stable control and animation identifiers',()=>{
 const data=actionTrainingDocument('action-transitions',{english:true});
 assert.equal(data.main.controls[0].botao_abrir.controls.at(-1).caption.text,'Open menu');assert.equal(data.main.controls[2].botao_fechar.controls.at(-1).caption.text,'Close menu');assert.equal(data.main.controls[1].painel_menu.controls.at(-1).caption.text,'Training panel');assert.equal(data.entrada.anim_type,'offset');
 assert.equal(actionTrainingDocument('action-toggle',{english:true}).main.controls[0].toggle_menu.controls.at(-1).caption.text,'Show panel');
 assert.equal(actionTrainingDocument('action-transitions').main.controls[2].botao_fechar.controls.at(-1).caption.text,'Fechar menu');
});

test('transition exercise requires two actual opposite event connections and an ordered repeated preview cycle',()=>{
 const data=actionTrainingDocument('action-transitions');assert.equal(data.main.controls[1].painel_menu.anims,undefined);
 assert.deepEqual(actionTrainingTasks(data,'action-transitions').map(t=>t.done),[true,false,false,false]);
 const connect=(name,ref)=>{const document=new Document({text:JSON.stringify(data)}),registry=new Registry();registry.set([document.data]);const items=layout(document.data,'main',registry,320,180).items,source=items.find(n=>n.runtimeName===name),target=items.find(n=>n.runtimeName==='painel_menu'),plan=buttonAnimationConnection(document,source,target,ref,registry);Object.assign(data,plan.definitions);Object.assign(data.main.controls.find(row=>row[name])[name],plan.buttonProperties);Object.assign(data.main.controls[1].painel_menu,plan.targetProperties);return plan;};
 const open=connect('botao_abrir','studio_actions_training.entrada');assert.deepEqual(actionTrainingTasks(data,'action-transitions').map(t=>t.done),[true,true,false,false]);
 const close=connect('botao_fechar','studio_actions_training.saida');assert.notEqual(open.event,close.event);assert.equal(data.main.controls[1].painel_menu.anims.length,2);
 assert.deepEqual(actionTrainingTasks(data,'action-transitions',{events:[{event:open.event},{event:open.event},{event:close.event}]}).map(t=>t.done),[true,true,true,false]);
 assert(actionTrainingTasks(data,'action-transitions',{events:[open.event,close.event,'unrelated.event',open.event,close.event].map(event=>({event}))}).every(t=>t.done));
 data[close.animationName].to=[65,10];assert.equal(actionTrainingTasks(data,'action-transitions',{events:[open.event,close.event,open.event,close.event].map(event=>({event}))})[3].done,false);
 assert.deepEqual(data.main.controls[1].painel_menu.offset,[65,10]);assert.equal(data.entrada.play_event,undefined);assert.equal(data.saida.play_event,undefined);
});
test('guided action lessons require an actual connection and repeated events, not merely opening the assistant',()=>{
 const data=actionTrainingDocument('action-animation'),steps=new Set();assert.deepEqual(actionTrainingTasks(data,'action-animation',{steps}).map(t=>t.done),[true,false,false,false]);
 data.main.controls[0].botao_abrir.$pressed_button_name='button.test';data.main.controls[1].painel_menu.anims=['@studio_actions_training.motion'];data.motion={anim_type:'offset',from:[0,0],to:[20,0],play_event:'button.other'};assert.equal(actionTrainingTasks(data,'action-animation',{steps})[1].done,false);
 data.motion.play_event='button.test';data.motion.to=[0,0];assert.equal(actionTrainingTasks(data,'action-animation',{steps,events:[{event:'button.test'},{event:'button.test'}]})[1].done,false);data.motion.to=[20,0];assert(actionTrainingTasks(data,'action-animation',{steps,events:[{event:'button.test'},{event:'button.test'}]}).every(t=>t.done));
 const direct=structuredClone(data);direct.main.controls[1].painel_menu.offset=direct.main.controls[1].painel_menu.anims[0];delete direct.main.controls[1].painel_menu.anims;assert(actionTrainingTasks(direct,'action-animation',{events:[{event:'button.test'},{event:'button.test'}]}).every(t=>t.done));
 const toggle=actionTrainingDocument('action-toggle'),toggleSteps=new Set();toggle.main.controls[1].painel_menu.bindings=[{binding_type:'view',source_control_name:'toggle_menu',source_property_name:'#toggle_state',target_property_name:'#visible'}];assert.equal(actionTrainingTasks(toggle,'action-toggle',{steps:toggleSteps,checked:false})[3].done,false);actionTrainingTasks(toggle,'action-toggle',{steps:toggleSteps,checked:true});assert(actionTrainingTasks(toggle,'action-toggle',{steps:toggleSteps,checked:false}).every(t=>t.done));
});


test('advanced exercise requires compatible channels, retained mappings, binding cycle and receiver inspection',()=>{
 const data=actionTrainingDocument('action-advanced'),steps=new Set(),initial=actionTrainingTasks(data,'action-advanced',{steps});assert.deepEqual(initial.map(t=>t.done),[true,false,false,false,false,false]);
 data.revelar={anim_type:'alpha',from:0,to:1,duration:.4};
 for(const ref of ['deslizar','revelar']){const doc=new Document({text:JSON.stringify(data)}),registry=new Registry();registry.set([doc.data]);const items=layout(doc.data,'main',registry,320,180).items,plan=buttonAnimationConnection(doc,items.find(n=>n.runtimeName==='botao_abrir'),items.find(n=>n.runtimeName==='painel_menu'),'studio_actions_training.'+ref,registry);Object.assign(data,plan.definitions);Object.assign(data.main.controls[0].botao_abrir,plan.buttonProperties);Object.assign(data.main.controls[1].painel_menu,plan.targetProperties);}
 const event=data.main.controls[0].botao_abrir.$pressed_button_name;assert.equal(event,'button.training_advanced');const target=data.main.controls[1].painel_menu;target.bindings=[{binding_type:'view',source_control_name:'toggle_menu',source_property_name:'#toggle_state',target_property_name:'#visible'}];
 const events=[{event},{event}];assert(!actionTrainingTasks(data,'action-advanced',{events,checked:true,steps,debugged:true}).every(t=>t.done));actionTrainingTasks(data,'action-advanced',{events,checked:false,steps});assert(actionTrainingTasks(data,'action-advanced',{events,checked:true,steps,debugged:true}).every(t=>t.done));assert.equal(actionTrainingTasks(data,'action-advanced',{events,checked:true,steps:new Set(),debugged:false})[5].done,false);
 const broken=structuredClone(data);broken.main.controls[0].botao_abrir.button_mappings[0].to_button_id='button.other';assert.equal(actionTrainingTasks(broken,'action-advanced',{events,checked:true,steps,debugged:true})[1].done,false);
 const conflict=structuredClone(data);conflict.conflict={anim_type:'offset',from:[0,0],to:[10,0],play_event:event};conflict.main.controls[1].painel_menu.anims.push('@studio_actions_training.conflict');assert.equal(actionTrainingTasks(conflict,'action-advanced',{events,checked:true,steps,debugged:true})[1].done,false);
 delete data.main.controls[1].painel_menu.bindings;assert.equal(actionTrainingTasks(data,'action-advanced',{events,checked:true,steps,debugged:true})[5].done,false);
});

test('tutorial records rapid toggle transitions before its deferred visual refresh without counting another document',()=>{
 const data=actionTrainingDocument('action-toggle');data.main.controls[1].painel_menu.bindings=[{binding_type:'view',source_control_name:'toggle_menu',source_property_name:'#toggle_state',target_property_name:'#visible'}];
 const owner={data},other={data:structuredClone(data)},state={checked:false};let active=owner;
 const lesson={current:{exercise:'action-toggle'},training:{document:owner},steps:new Set(),host:{document:()=>active,interactions:{state:()=>state}}},item={key:'local-toggle',runtimeName:'toggle_menu'};
 active=other;state.checked=true;LearningCenter.prototype.recordActivation.call(lesson,item);assert.equal(lesson.steps.size,0);
 active=owner;LearningCenter.prototype.recordActivation.call(lesson,{...item,runtimeName:'unrelated_toggle'});assert.equal(lesson.steps.size,0);
 LearningCenter.prototype.recordActivation.call(lesson,item);state.checked=false;LearningCenter.prototype.recordActivation.call(lesson,item);
 assert(actionTrainingTasks(data,'action-toggle',{steps:lesson.steps,checked:false}).every(task=>task.done));
});
