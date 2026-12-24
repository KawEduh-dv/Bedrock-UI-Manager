import test from 'node:test';import assert from 'node:assert/strict';
import {Interactions} from '../src/interaction.js';import {interactionEventRows} from '../src/action-debugger-model.js';
test('toggle state preview events retain simulation provenance even with native-looking identifiers',()=>{
 const interactions=new Interactions(),node={key:'toggle',name:'toggle',runtimeName:'toggle',raw:{},vars:{},value:{type:'toggle',toggle_on_button:'button.open_panel',toggle_off_button:'button.close_panel',button_mappings:[{from_button_id:'button.menu_select',to_button_id:'button.layout',mapping_type:'pressed'}]}};
 assert.deepEqual(interactions.activate(node,[node]),['button.layout','button.open_panel']);assert.equal(interactions.state(node.key).checked,true);
 const first=interactionEventRows([],interactions.events);assert.equal(first[0].simulatedOnly,false);assert.equal(first[1].simulatedOnly,true);assert.equal(first[1].origin,'toggle-state-preview');
 assert.deepEqual(interactions.activate(node,[node]),['button.layout','button.close_panel']);assert.equal(interactions.state(node.key).checked,false);assert.equal(interactionEventRows([],interactions.events).at(-1).simulatedOnly,true);
});
test('configured button mappings and ordinary preview fallback remain distinct',()=>{
 const interactions=new Interactions(),button={key:'button',name:'button',raw:{},vars:{},value:{type:'button',button_mappings:[{from_button_id:'button.menu_select',to_button_id:'button.open'}]}};
 interactions.activate(button,[button]);assert.equal(interactionEventRows([],interactions.events)[0].simulatedOnly,false);
 interactions.activate({...button,key:'fallback',name:'fallback',value:{type:'button'}},[]);assert.equal(interactionEventRows([],interactions.events).at(-1).simulatedOnly,true);
});
