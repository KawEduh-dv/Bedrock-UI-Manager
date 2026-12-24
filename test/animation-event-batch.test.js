import test from 'node:test';import assert from 'node:assert/strict';import {Registry} from '../src/model.js';import {applyAnimations} from '../src/animations.js';
test('one activation can start animations associated with every emitted event, without stale batches leaking into explicit playback',()=>{const data={namespace:'a',first:{anim_type:'alpha',from:0,to:1,duration:1,play_event:'button.native'},second:{anim_type:'offset',from:[0,0],to:[80,0],duration:1,play_event:'toggle.on'}},r=new Registry();r.set([data]);const playback={enabled:true,time:.5,event:'button.native',eventBatch:{primary:'button.native',events:['button.native','toggle.on']}};
 assert.equal(applyAnimations({alpha:'@a.first'},data,{},r,playback,new Set()).alpha,.5);
 assert.deepEqual(applyAnimations({offset:'@a.second'},data,{},r,playback,new Set()).offset,[40,0]);
 assert.deepEqual(applyAnimations({offset:'@a.second'},data,{},r,{...playback,event:'screen.enter'},new Set()).offset,[80,0]);
});

import {Interactions} from '../src/interaction.js';
test('activation batches contain only mappings for the actual input and skip ignored mappings',()=>{const n={key:'a',runtimeName:'a',raw:{},vars:{$skip:true},value:{type:'button',button_mappings:[{from_button_id:'button.menu_select',to_button_id:'button.mouse',mapping_type:'pressed'},{from_button_id:'button.menu_ok',to_button_id:'button.gamepad',mapping_type:'focused'},{from_button_id:'button.menu_select',to_button_id:'button.ignored',ignored:'$skip'}]}};const i=new Interactions();assert.deepEqual(i.activate(n,[n]),['button.mouse']);assert.deepEqual(i.activate(n,[n],{input:'button.menu_ok'}),['button.gamepad']);});
