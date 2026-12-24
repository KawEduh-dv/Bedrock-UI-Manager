import test from 'node:test';
import assert from 'node:assert/strict';
import {Registry} from '../src/model.js';
import {applyAnimations,animationResetMatches} from '../src/animations.js';
import {beginAnimationEventSession,dispatchAnimationEvents} from '../src/animation-event-clock.js';
import {advanceTimeline} from '../src/animation-timeline.js';
import {PlaybackDocumentState} from '../src/playback-document-state.js';
import {layout} from '../src/layout.js';
import {updatePaintAnimations} from '../src/animations.js';
import {runtimeAnimationProperties} from '../src/animation-projection.js';

test('event clocks isolate concurrent properties, replay only the matching event and order resets',()=>{
 const data={namespace:'clock',move:{anim_type:'offset',from:[0,0],to:[100,0],duration:1,play_event:'button.move',reset_event:'button.reset'},fade:{anim_type:'alpha',from:1,to:0,duration:1,play_event:'button.fade'}};
 const registry=new Registry();registry.set([data]);
 const playback={enabled:true,running:true,time:0,speed:1,loop:true,duration:1};
 const sample=()=>applyAnimations({offset:'@clock.move',alpha:'@clock.fade'},data,{},registry,playback,new Set());
 beginAnimationEventSession(playback);assert.deepEqual(sample().offset,[0,0]);assert.equal(sample().alpha,1);dispatchAnimationEvents(playback,['button.move']);
 advanceTimeline(playback,.4);assert.deepEqual(sample().offset,[40,0]);
 dispatchAnimationEvents(playback,['button.fade']);advanceTimeline(playback,.2);
 assert(Math.abs(sample().offset[0]-60)<1e-8);assert(Math.abs(sample().alpha-.8)<1e-8);
 dispatchAnimationEvents(playback,['button.move']);assert.deepEqual(sample().offset,[0,0]);assert(Math.abs(sample().alpha-.8)<1e-8);
 dispatchAnimationEvents(playback,['button.reset']);assert.deepEqual(sample().offset,[0,0]);
 advanceTimeline(playback,.3);assert.deepEqual(sample().offset,[0,0]);
 dispatchAnimationEvents(playback,['button.move']);assert(!animationResetMatches(data.move,playback));
 advanceTimeline(playback,.5);assert(Math.abs(sample().offset[0]-50)<1e-8);
 assert(playback.time>1,'event transport stays monotonic despite authoring loop');
});

test('document clocks clone independently and a new session clears old events without changing authoring mode',()=>{
 const playback={enabled:true,running:false,time:0,event:'screen.enter'},documents=new PlaybackDocumentState(playback),a={},b={};
 documents.setDocument(a);beginAnimationEventSession(playback);dispatchAnimationEvents(playback,['button.a']);
 playback.time=2;documents.setDocument(b);assert.equal(playback.eventClocks,undefined);
 documents.setDocument(a);assert.equal(playback.time,2);assert(playback.eventClocks.events['button.a']);
 beginAnimationEventSession(playback);assert.equal(playback.time,0);assert.equal(playback.eventClocks.events['button.a'],undefined);
 delete playback.eventClocks;playback.time=8;dispatchAnimationEvents(playback,['button.authoring']);assert.equal(playback.time,0);
});

test('latest event owns a shared property regardless of array order in layout and incremental paint/projection',()=>{
 const data={namespace:'conflict',open:{anim_type:'offset',from:[-100,0],to:[0,0],duration:1,play_event:'button.open'},close:{anim_type:'offset',from:[0,0],to:[-100,0],duration:1,play_event:'button.close'},show:{anim_type:'alpha',from:0,to:1,duration:1,play_event:'button.open'},hide:{anim_type:'alpha',from:1,to:0,duration:1,play_event:'button.close'},main:{type:'image',texture:'textures/ui/white',size:[100,100],anims:['@conflict.open','@conflict.close','@conflict.show','@conflict.hide']}};
 const registry=new Registry();registry.set([data]);const playback={enabled:true,time:0,running:true,speed:1};beginAnimationEventSession(playback);
 dispatchAnimationEvents(playback,['button.open']);advanceTimeline(playback,1);dispatchAnimationEvents(playback,['button.close']);advanceTimeline(playback,1);dispatchAnimationEvents(playback,['button.open']);advanceTimeline(playback,.25);
 const scene=layout(data,'main',registry,320,180,{}, {playback});const root=scene.items.find(n=>n.runtimeName==='main');
 assert.deepEqual(root.value.offset,[-75,0]);assert.equal(root.alpha,.25);
 advanceTimeline(playback,.25);assert.deepEqual(runtimeAnimationProperties(scene,registry,playback).get(root.key).offset,[-50,0]);
 updatePaintAnimations(scene,registry,playback);assert.equal(root.alpha,.5);
});
