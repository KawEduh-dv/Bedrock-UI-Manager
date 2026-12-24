import test from 'node:test';import assert from 'node:assert/strict';
import {Registry} from '../src/model.js';import {layout} from '../src/layout.js';
import {canProjectRuntimeAnimations} from '../src/animation-projection.js';
test('control bindings provided through a parameter resolve source-control text in the same way as literal arrays',()=>{
 const data={namespace:'param',main:{type:'panel',size:[300,180],controls:[{source:{type:'label',text:'Hello',size:[80,20]}},{target:{type:'label',text:'Before',size:[80,20],'$rows':[{binding_type:'view',source_control_name:'source',source_property_name:'#text',target_property_name:'#text'}],bindings:'$rows'}}]}},r=new Registry();r.set([data]);const original=JSON.stringify(data),scene=layout(data,'main',r,300,180);
 assert.equal(scene.items.find(n=>n.runtimeName==='target').value.text,'Hello');assert.equal(JSON.stringify(data),original);
 const target=data.main.controls[1].target;target.$source='source';target.$expression='$inner';target.$inner='#text';target.$rows[0].source_control_name='$source';target.$rows[0].source_property_name='$expression';r.set([data]);
 assert.equal(layout(data,'main',r,300,180).items.find(n=>n.runtimeName==='target').value.text,'Hello');
});
test('geometry dependency guard sees parameterized binding lists and expression aliases',()=>{
 const raw={bindings:'$bindings'},vars={$bindings:[{source_control_name:'$source',source_property_name:'$expression'}],$source:'moving',$expression:'(#width + 2)'},r=new Registry();r.set([]);
 const scene={items:[],bindingNodes:[{raw,vars}],animationTracks:[{ref:'@test.move'}]};assert.equal(canProjectRuntimeAnimations(scene,r),false);
 const paintOnly={...scene,bindingNodes:[{raw,vars:{...vars,$expression:'#text'}}]};assert.equal(canProjectRuntimeAnimations(paintOnly,r),true);
});
