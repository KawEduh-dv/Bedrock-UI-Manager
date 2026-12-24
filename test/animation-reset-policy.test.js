import test from 'node:test';import assert from 'node:assert/strict';
import {Registry} from '../src/model.js';
import {animationResetChoices} from '../src/animation-reset-policy.js';

test('reset choices preserve an imported reset event and skip ignored/unresolved close handlers',()=>{
 const data={namespace:'reset_policy',motion:{anim_type:'alpha',from:0,to:1,duration:1,reset_event:'custom.reset'}},registry=new Registry();registry.set([data]);
 const target={key:'target',context:data,value:{animation_reset_name:'screen_animation_reset'},vars:{}},track={target,reference:'@reset_policy.motion'},scene={items:[{runtimeName:'close',value:{button_mappings:[{to_button_id:'button.menu_exit',ignored:true},{to_button_id:'button.menu_cancel',ignored:'$skip'},{to_button_id:'$missing'},{to_button_id:'button.menu_inventory_cancel'}]},vars:{$skip:true}}]};
 const before=JSON.stringify([data,target,scene]),result=animationResetChoices(track,scene,registry);
 assert.equal(result.selected,'custom.reset');assert.deepEqual(result.options.map(row=>row.event),['custom.reset','screen_animation_reset','button.menu_inventory_cancel']);assert.equal(JSON.stringify([data,target,scene]),before);
});

test('a composition without a known reset event has no invented default',()=>{
 const track={reference:'@unknown.motion',target:{key:'target',value:{},vars:{}}};
 assert.deepEqual(animationResetChoices(track,{items:[]}),{options:[],selected:''});
 track.target.value.animation_reset_name='$reset';track.target.vars.$reset='screen_animation_reset';
 assert.equal(animationResetChoices(track,{items:[]}).selected,'screen_animation_reset');
});
