import test from 'node:test';import assert from 'node:assert/strict';
import {defaultPoints,compileTimeline} from '../src/timeline.js';
import {referenceExample} from '../src/reference-book-model.js';

test('new custom movement stays at the Design offset, with independent endpoints and preserved dimension units',()=>{
 assert.deepEqual(defaultPoints('offset').map(row=>row.value),[[0,0],[0,0]]);
 for(const base of [[65,10],['25%','10% + 2px']]){
  const points=defaultPoints('offset',base);assert.deepEqual(points.map(row=>row.value),[base,base]);assert.notEqual(points[0].value,points[1].value);assert.notEqual(points[0].value,base);
  const generated=compileTimeline({namespace:'design',name:'motion',type:'offset',points});assert.deepEqual(generated.definitions.motion.from,base);assert.deepEqual(generated.definitions.motion.to,base);
  points[0].value[0]=-100;assert.deepEqual(points[1].value,base);
 }
});

test('reference animation demonstrations retain explicit visible movement independently of authoring defaults',()=>{
 const data=referenceExample({category:'easing',name:'out_quad'});assert.notDeepEqual(data.example_motion.from,data.example_motion.to);assert.equal(data.example_motion.easing,'out_quad');
});
