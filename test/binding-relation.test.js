import test from 'node:test';import assert from 'node:assert/strict';
import {bindingRelationProperties} from '../src/binding-relation.js';

test('editing one binding preserves expressions, other bindings, custom fields and source data',()=>{
 const row={binding_type:'view',source_control_name:'a',source_property_name:'(not #toggle_state)',target_property_name:'#visible',resolve_sibling_scope:true,ignored:'$disabled'},target={raw:{bindings:[{binding_name:'#other'},row,{binding_type:'view',source_control_name:'b',source_property_name:'#text',target_property_name:'#text'}]}},before=JSON.stringify(target);
 const result=bindingRelationProperties(target,1,row,{source_control_name:'b',source_property_name:'#toggle_state',target_property_name:'#enabled'});
 assert.deepEqual(result.bindings[0],target.raw.bindings[0]);assert.deepEqual(result.bindings[2],target.raw.bindings[2]);assert.equal(result.bindings[1].resolve_sibling_scope,true);assert.equal(result.bindings[1].ignored,'$disabled');assert.equal(result.bindings[1].target_property_name,'#enabled');assert.equal(JSON.stringify(target),before);
 const removed=bindingRelationProperties(target,1,row,null,{remove:true});assert.deepEqual(removed.bindings,[target.raw.bindings[0],target.raw.bindings[2]]);assert.equal(JSON.stringify(target),before);
});

test('stale, inherited, dynamic and non-view binding edits are refused without erasing their structures',()=>{
 const row={binding_type:'view',source_control_name:'a',source_property_name:'#toggle_state',target_property_name:'#visible'},target={raw:{bindings:[row]}};
 for(const bad of [{raw:{}},{raw:{bindings:'$bindings'}}])assert.throws(()=>bindingRelationProperties(bad,0,row,{}),/herdado ou dinâmico/);
 assert.throws(()=>bindingRelationProperties(target,0,{...row,source_control_name:'stale'},{}),/mudou/);
 assert.throws(()=>bindingRelationProperties(target,0,row,{binding_type:'global'}),/incompatível/);
 assert.throws(()=>bindingRelationProperties(target,0,row,{target_property_name:'visible'}),/#nome/);
 assert.throws(()=>bindingRelationProperties({raw:{bindings:[{binding_name:'#x'}]}},0,{binding_name:'#x'},{}),/binding de view/);
});
