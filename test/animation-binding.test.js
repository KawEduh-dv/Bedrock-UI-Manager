import test from 'node:test';import assert from 'node:assert/strict';
import {animationAttachmentProperties,animationDetachmentProperties,animationReferences,detachEventAnimationProperties,referencedProperties,writtenOnControl} from '../src/animation-binding.js';import {applyAnimations} from '../src/animations.js';import {Document,Registry} from '../src/model.js';import {layout} from '../src/layout.js';import {localPropertiesPatch} from '../src/local-property.js';import {compileTimeline,timelineFromReference} from '../src/timeline.js';
test('new links of alpha, offset, size, color and clip go to anims and keep the literal; the uv channel stays on the property',()=>{
 for(const [type,property,literal]of [['offset','offset',[1,2]],['size','size',[20,30]],['alpha','alpha',.5],['color','color',[1,1,1]],['clip','clip_ratio',.3]]){
  const raw={[property]:literal},target={raw,value:raw};const values=animationAttachmentProperties(target,'@test.anim',type);
  assert.deepEqual(values,{anims:['@test.anim']});assert.deepEqual(raw[property],literal);
 }
 for(const type of ['uv','flip_book','aseprite_flip_book']){
  const raw={uv:[0,0]},values=animationAttachmentProperties({raw,value:raw},'@test.anim',type);
  assert.deepEqual(values,{uv:'@test.anim'});assert.deepEqual(raw.uv,[0,0]);
 }
});
test('attachment keeps same-property animations, other channels and unknown references (ANIM-08)',()=>{
 const data={namespace:'test',move:{anim_type:'offset'},fade:{anim_type:'alpha'}},registry=new Registry();registry.set([data]);const raw={offset:[2,3],anims:['@test.move','@test.fade','@test.unknown']};
 const values=animationAttachmentProperties({raw,context:data},'@test.new','offset',{registry});assert.deepEqual(values,{anims:['@test.move','@test.fade','@test.unknown','@test.new']});
 assert.deepEqual(animationAttachmentProperties({raw:{anims:['@test.move']},context:data},'@test.new','offset',{registry}),{anims:['@test.move','@test.new']});
 assert.deepEqual(animationAttachmentProperties({raw:{offset:[2,3]}},'@test.pause','wait'),{anims:['@test.pause']});
 assert.throws(()=>animationAttachmentProperties({raw:{anims:'$runtime'}},'@test.new','offset'),/dinâmico/);
 const direct={offset:'@test.move',anims:['@test.fade']};
 assert.deepEqual(animationAttachmentProperties({raw:direct,context:data},'@test.new','offset',{registry}),{anims:['@test.fade','@test.new']});
});
test('inherited static values stay in the template, the instance only gains anims, siblings do not change and Undo restores the text',()=>{
 const d=new Document({text:JSON.stringify({namespace:'test',base:{type:'image',size:[20,30],offset:[10,20]},main:{type:'panel',controls:[{'a@test.base':{}},{'b@test.base':{}}]}})}),r=new Registry();r.set([d.data]);const node=layout(d.data,'main',r,300,200).items.find(n=>n.runtimeName==='a'),before=d.text;
 d.editMany(localPropertiesPatch(d,node,animationAttachmentProperties(node,'@test.move','offset',{registry:r})));
 assert.deepEqual(d.data.base.offset,[10,20]);assert.deepEqual(d.data.main.controls[0]['a@test.base'],{anims:['@test.move']});assert.deepEqual(d.data.main.controls[1]['b@test.base'],{});d.undo();assert.equal(d.text,before);d.redo();assert.deepEqual(d.data.main.controls[0]['a@test.base'].anims,['@test.move']);
});
test('ANIM-01: a reference already on the control does not move: same reference writes nothing, a new one takes the same place',()=>{
 const data={namespace:'test',a:{anim_type:'offset'},b:{anim_type:'offset',play_event:'button.b'},fade:{anim_type:'alpha'}},registry=new Registry();registry.set([data]);
 const listed={offset:[100,30],anims:['@test.fade','@test.a','@test.b']},direct={offset:'@test.a',anims:['@test.fade']},link=(raw,reference,options)=>animationAttachmentProperties({raw,context:data},reference,'offset',{registry,...options});
 assert.deepEqual(link(listed,'@test.a',{oldReference:'@test.a'}),{});
 assert.deepEqual(link(direct,'@test.a',{oldReference:'@test.a'}),{});
 assert.deepEqual(link(listed,'@test.a'),{});
 assert.deepEqual(link(listed,'@test.c',{oldReference:'@test.a'}),{anims:['@test.fade','@test.c','@test.b']});
 assert.deepEqual(link(direct,'@test.c',{oldReference:'@test.a'}),{offset:'@test.c'});
 assert.deepEqual(link({uv:'@test.a'},'@test.c',{oldReference:'@test.a'}),{uv:'@test.c'});
 assert.deepEqual(link({offset:'@test.a',anims:['@test.a']},'@test.c',{oldReference:'@test.a'}),{offset:'@test.c',anims:[]});
 assert.deepEqual(link({anims:['@test.a','@test.c']},'@test.c',{oldReference:'@test.a'}),{anims:['@test.c']});
 assert.deepEqual(link({offset:'@test.a'},'@test.copy',{oldReference:'@test.copy',replacesReference:'@test.a'}),{offset:'@test.copy'});
 assert.deepEqual(animationAttachmentProperties({raw:{offset:'@test.pause'}},'@test.next','wait',{oldReference:'@test.pause'}),{offset:'@test.next'});
 const parameter={anims:['$animation'],'$animation':'@test.a'};assert.deepEqual(animationAttachmentProperties({raw:parameter,vars:{'$animation':'@test.a'}},'@test.c','offset',{registry,oldReference:'@test.a'}),{anims:['@test.c']});
});
test('both forms keep being read: discovery, preview and timeline see anims and a direct property the same way',()=>{
 const data={namespace:'test',move:{anim_type:'offset',from:[0,0],to:[10,0],duration:1},fade:{anim_type:'alpha',from:0,to:1,duration:1},main:{type:'panel',size:[100,100],controls:[{direct:{type:'image',offset:'@test.move',anims:['@test.fade']}},{listed:{type:'image',offset:[50,5],anims:['@test.move']}}]}},r=new Registry();r.set([data]);
 assert.deepEqual(animationReferences({offset:'@test.move',anims:['@test.fade'],alpha:.5}),['@test.fade','@test.move']);
 assert.deepEqual(animationReferences({anims:['$a'],uv:'$b'},{'$a':'@test.a','$b':'@test.b'}),['@test.a','@test.b']);
 const scene=layout(data,'main',r,100,100,{}, {playback:{enabled:true,time:.5,event:'screen.enter'}}),node=name=>scene.items.find(n=>n.runtimeName===name);
 for(const name of ['direct','listed']){assert(animationReferences(node(name).raw,node(name).vars).includes('@test.move'));assert.deepEqual(node(name).value.offset,[5,0]);}
 assert.equal(node('direct').value.alpha,.5);
 assert.deepEqual(referencedProperties(node('direct'),'@test.move'),['offset']);assert.deepEqual(referencedProperties(node('listed'),'@test.move'),[]);
 assert.deepEqual(timelineFromReference('@test.move',r,data).points.map(p=>p.value),[[0,0],[10,0]]);
 assert.deepEqual(applyAnimations({offset:[50,5],anims:['@test.move']},data,{},r,{enabled:false},new Set()).offset,[50,5]);
});
test('ANIM-02: unlinking leaves the base literal, and a direct reference only gets the value the person chose',()=>{
 const data={namespace:'test',move:{anim_type:'offset',from:[0,0],to:[10,0],duration:1},base:{type:'image',offset:'@test.move'},main:{type:'panel',size:[100,100],controls:[{listed:{type:'image',offset:[50,5],anims:['@test.fade','@test.move']}},{direct:{type:'image',offset:'@test.move',anims:['@test.fade']}},{'child@test.base':{}}]}},r=new Registry();r.set([data]);
 const scene=layout(data,'main',r,100,100,{}),node=name=>scene.items.find(n=>n.runtimeName===name);
 assert.deepEqual(animationDetachmentProperties(node('listed'),'@test.move'),{anims:['@test.fade']});
 assert.deepEqual(animationDetachmentProperties(node('direct'),'@test.move'),{offset:undefined});
 assert.deepEqual(animationDetachmentProperties(node('direct'),'@test.move',[10,0]),{offset:[10,0]});
 assert(writtenOnControl(node('direct'),'offset'));assert(!writtenOnControl(node('child'),'offset'));
 assert.deepEqual(detachEventAnimationProperties(node('direct'),'@test.move',r,{endpoint:'remove'}),{offset:undefined});
 assert.throws(()=>detachEventAnimationProperties(node('child'),'@test.move',r,{endpoint:'remove'}),/herdada/);
 assert.deepEqual(detachEventAnimationProperties(node('child'),'@test.move',r,{endpoint:'to'}),{offset:[10,0]});
 assert.throws(()=>animationDetachmentProperties({raw:{anims:'$runtime'}},'@test.move'),/dinâmico/);
 assert.deepEqual(animationAttachmentProperties({raw:{offset:'@test.move',anims:'$runtime'}},'@test.move','offset'),{});
});
test('clearing play/reset/end events removes native metadata copied from the original animation',()=>{
 const data={namespace:'test',move:{anim_type:'offset',from:[0,0],to:[10,0],duration:1,play_event:'screen.enter',reset_event:'reset',end_event:'done',custom_native_field:17}},r=new Registry();r.set([data]);
 const model=timelineFromReference('@test.move',r,data);const value=compileTimeline({namespace:'test',name:'move',...model,play_event:'',reset_event:'',end_event:''}).definitions.move;
 for(const key of ['play_event','reset_event','end_event'])assert(!Object.hasOwn(value,key));assert.equal(value.custom_native_field,17);
 const flip=compileTimeline({namespace:'test',name:'flip',type:'flip_book',flipbook:{frame_count:2,fps:10,play_event:'screen.enter'},play_event:''}).definitions.flip;assert(!Object.hasOwn(flip,'play_event'));
 assert.equal(compileTimeline({namespace:'test',name:'move',...model}).definitions.move.play_event,'screen.enter');
});
