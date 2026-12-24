import {test} from 'node:test';import assert from 'node:assert/strict';
import {keyframeEasing} from '../src/animation-easing-picker.js';import {compileTimeline,sampleTimeline} from '../src/timeline.js';
test('first keyframe curve edits the first real interval and compiles to native easing',()=>{
 const points=[{id:'a',time:0,value:0},{id:'b',time:1,value:1},{id:'c',time:2,value:0}];const next=keyframeEasing(points,new Set(['a']),'in_quad');
 assert.equal(next[1].easing,'in_quad');assert.equal(next[2].easing,undefined);assert.equal(points[1].easing,undefined);
 assert.equal(sampleTimeline('alpha',next,.5),.25);const result=compileTimeline({namespace:'curves',name:'fade',type:'alpha',points:next});assert.equal(result.definitions.fade.easing,'in_quad');
});
test('multi-selection updates only destination intervals and rejects editor-only curves',()=>{
 const points=[{id:'a',time:0,value:0},{id:'b',time:1,value:1},{id:'c',time:2,value:0}];const next=keyframeEasing(points,new Set(['b','c']),'out_cubic');assert.equal(next[1].easing,'out_cubic');assert.equal(next[2].easing,'out_cubic');assert.throws(()=>keyframeEasing(points,new Set(['a']),'bezier-custom'));assert.throws(()=>keyframeEasing(points,new Set(),'linear'));
});
