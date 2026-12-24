import test from 'node:test';import assert from 'node:assert/strict';import {progressPreset,progressTargets} from '../src/progress-presets.js';import {Registry} from '../src/model.js';import {layout} from '../src/layout.js';import {clippedRect} from '../src/preview-state.js';
test('reusable progress presets work in independent UIs and preview overrides do not change their JSON',()=>{
 for(const id of ['boss','experience','custom']){const p=progressPreset(id),data={namespace:'arbitrary',root:{type:'panel',controls:[{[p.name]:p.value}]}},json=JSON.stringify(data),registry=new Registry();registry.set([data]);const scene=layout(data,'root',registry,480,270),fill=scene.items.find(n=>n.runtimeName==='fill');assert.equal(clippedRect(fill).w,fill.w*.5);const selected=scene.items.find(n=>n.runtimeName===p.name).key;assert.equal(progressTargets(scene,selected).length,1);
 for(const value of [0,.25,.5,1]){const scene=layout(data,'root',registry,480,270,{}, {nodeOverrides:new Map([[fill.key,{clip_ratio:1-value}]])});const current=scene.items.find(n=>n.runtimeName==='fill');assert.equal(clippedRect(current).w,current.w*value);}
 assert.equal(JSON.stringify(data),json);}
});

test('a dynamic bindings reference on another control cannot break the Inspector',()=>{
 const root={key:'root'},bar={key:'bar',parent:root,value:{clip_ratio:.5}},dynamic={key:'other',value:{bindings:'$dynamic_bindings'},raw:{bindings:'$dynamic_bindings'}};assert.deepEqual(progressTargets({items:[dynamic,bar]},'root'),[bar]);
});
