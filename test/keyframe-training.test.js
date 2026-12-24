import {test} from 'node:test';import assert from 'node:assert/strict';
import {actionTrainingDocument,actionTrainingTasks} from '../src/action-training.js';
import {compileTimeline} from '../src/timeline.js';
test('keyframe lesson checks real segment chain, curve, mapping and repeated matching events',()=>{
 const data=actionTrainingDocument('action-keyframes'),target=data.main.controls[1].painel_menu,source=data.main.controls[0].botao_abrir;
 const tasks=events=>actionTrainingTasks(data,'action-keyframes',{events}).map(row=>row.done);
 assert.deepEqual(tasks([]),[true,false,false,false,false,false]);
 const compiled=compileTimeline({namespace:data.namespace,name:'motion',type:'offset',points:[{time:0,value:[65,10]},{time:.5,value:[80,10],easing:'linear'},{time:1,value:[110,10],easing:'out_quad'}]});Object.assign(data,compiled.definitions);target.anims=[compiled.reference];
 assert.deepEqual(tasks([]),[true,true,true,true,false,false]);
 source.$pressed_button_name='button.open';source.button_mappings=[{from_button_id:'button.menu_select',to_button_id:'$pressed_button_name',mapping_type:'pressed'}];data.motion.play_event='button.open';
 assert.deepEqual(tasks([{event:'button.other'},{event:'button.other'}]),[true,true,true,true,true,false]);
 assert(tasks([{event:'button.open'},{event:'button.open'}]).every(Boolean));
 delete source.button_mappings;assert.equal(tasks([{event:'button.open'},{event:'button.open'}])[5],false);
 assert.deepEqual(target.offset,[65,10]);
});
