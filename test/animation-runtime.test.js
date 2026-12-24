import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleWorkspaceProperties} from '../src/animation-runtime.js';
import {compileTimeline,timelineSampler} from '../src/timeline.js';
import {sampleAnimation} from '../src/animations.js';
import {segmentGraph} from '../src/animation-graph.js';

const points = [
 {time:0, value:1}, {time:1, value:0, easing:'in_quad'}, {time:2, value:1}
];

test('alpha graph falls toward zero and rises on the next segment', () => {
 const sample = timelineSampler('alpha',points);
 const falling = segmentGraph(sample,0,1).values;
 const rising = segmentGraph(sample,1,2).values;
 assert.deepEqual([falling[0],falling.at(-1)],[1,0]);
 assert.deepEqual([rising[0],rising.at(-1)],[0,1]);
 assert.ok(falling.every((value,i) => !i || value<=falling[i-1]));
 assert.ok(rising.every((value,i) => !i || value>=rising[i-1]));
});

test('workspace and exported alpha chain agree during scrubbing, override and release', () => {
 const track={target:{key:'panel'},model:{type:'alpha',points}};
 const {definitions,reference}=compileTimeline({namespace:'demo',name:'fade',type:'alpha',points});
 const registry={lookup(id){const name=id.split('.').at(-1);return {name,value:definitions[name]};},
  resolve(name,value){return {value};}};
 const sample=(time,overrides=[])=>sampleWorkspaceProperties([track],new Set(['panel']),overrides,time).get('panel').alpha;
 for(const time of [0,.25,.5,1,1.5,2,.5,0]){
  assert.equal(sample(time),sampleAnimation(reference,time,registry,{}).value);
 }
 assert.equal(sample(.5),.75);
 assert.equal(sample(.5,[['panel',{alpha:0}]]),0);
 assert.equal(sample(.5),.75);
});
import {AnimationController} from '../src/animation-controller.js';
import {AnimationRuntime,sampleInstance} from '../src/animation-runtime.js';
import {timelineDuration,advanceTimeline} from '../src/animation-timeline.js';

test('controller clocks pause independently and interruption respects priority without partial removal',()=>{
 const c=new AnimationController(),clip={duration:2,sample:t=>({alpha:t/2})};
 c.play('background',clip,{group:'panel',priority:0,interrupt:false});
 c.play('foreground',clip,{group:'panel',priority:2,interrupt:false});
 assert.equal(c.play('rejected',clip,{group:'panel',priority:1}),false);
 assert.equal(c.layers().length,2);
 c.pause('foreground');c.advance(.5);
 assert.equal(c.instances.get('background').time,.5);assert.equal(c.instances.get('foreground').time,0);
 c.resume('foreground');c.advance(.5);
 assert.equal(c.instances.get('foreground').time,.5);
 c.play('replacement',{duration:2,sample:()=>({alpha:1})},{group:'panel',priority:2,transition:1});c.advance(.5);
 assert.equal(sampleInstance(c.instances.get('replacement')).alpha,.625);
 c.advance(2);assert.equal(c.instances.get('replacement').state,'finished');
 c.reset('replacement');assert.equal(sampleInstance(c.instances.get('replacement')).alpha,1);
 c.play('replacement',clip,{group:'panel',priority:2});c.advance(1);
 assert.equal(sampleInstance(c.instances.get('replacement')).alpha,.5);
});

test('workspace runtime invalidates edits, releases removed tracks and keeps source keyframes unchanged during sampling',()=>{
 const runtime=new AnimationRuntime(),track={id:'fade',target:{key:'image'},model:{type:'alpha',points:[{time:0,value:0},{time:1,value:1}]}};
 const nodes=new Set(['image']),read=()=>runtime.sample([track],nodes,[],.5).get('image').alpha;
 assert.equal(read(),.5);
 track.model.points[1].value=.5;track.sampler=null;
 assert.equal(read(),.25);
 const before=JSON.stringify(track.model);
 for(let i=0;i<50;i++)read();
 assert.equal(JSON.stringify(track.model),before);
 runtime.sample([],nodes,[],0);assert.equal(runtime.prepared.size,0);assert.equal(runtime.controller.instances.size,0);
});

test('timeline uses actual Aseprite frame durations and one clock honors speed, pause and loop',()=>{
 assert.equal(timelineDuration([{model:{type:'aseprite_flip_book'},frames:[{duration:100},{duration:350}]}]),.45);
 const clock={time:0,running:true,speed:2,loop:true,duration:1};
 advanceTimeline(clock,.7);assert(Math.abs(clock.time-.4)<.000001);
 clock.running=false;advanceTimeline(clock,10);assert(Math.abs(clock.time-.4)<.000001);
});

