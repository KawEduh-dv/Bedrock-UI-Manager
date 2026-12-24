import test from 'node:test';import assert from 'node:assert/strict';
import {ease,sampleAnimation} from '../src/animations.js';import {easingNames} from '../src/ui-constants.js';import {compileTimeline,timelineSampler} from '../src/timeline.js';import {Registry} from '../src/model.js';
test('documented bounce and elastic easings retain endpoints and produce their non-linear preview shape',()=>{
 for(const family of ['bounce','elastic'])for(const direction of ['in','out','in_out']){
  const name=direction+'_'+family;assert(easingNames.includes(name));assert(Math.abs(ease(name,0))<1e-9);assert(Math.abs(ease(name,1)-1)<1e-9);
  for(let i=0;i<=100;i++)assert(Number.isFinite(ease(name,i/100)),name);
 }
 assert(Math.abs(ease('out_bounce',.5)-.765625)<1e-9);assert(ease('out_elastic',.1)>1);
});
test('timeline compilation preserves native easing names and playback agrees with the timeline sampler',()=>{
 for(const name of ['out_bounce','in_elastic','in_out_bounce']){
  const points=[{time:0,value:[0,0]},{time:1,value:[100,50],easing:name}],compiled=compileTimeline({namespace:'test',name:'move',type:'offset',points}),data={namespace:'test',...compiled.definitions},r=new Registry();r.set([data]);
  assert.equal(data.move.easing,name);const sampler=timelineSampler('offset',points);
  for(const time of [.1,.4,.7])assert.deepEqual(sampleAnimation('@test.move',time,r,data).value,sampler(time));
 }
});
test('native spring remains exportable and the approximate preview reports its missing native curve',()=>{
 const data={namespace:'test',move:{anim_type:'offset',from:[0,0],to:[10,0],duration:1,easing:'spring'}},r=new Registry();r.set([data]);const warnings=new Set();assert(easingNames.includes('spring'));
 assert.deepEqual(sampleAnimation('@test.move',.5,r,data,{},warnings).value,[5,0]);assert([...warnings].some(w=>w.includes('prévia linear')));assert.equal(data.move.easing,'spring');
});
