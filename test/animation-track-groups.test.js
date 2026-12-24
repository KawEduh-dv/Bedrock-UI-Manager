import {test} from 'node:test';import assert from 'node:assert/strict';
import {animationTrackGroups,animationChannels,groupKeyframes} from '../src/animation-track-groups.js';
test('group by instance identity, preserving same-named controls and native tracks',()=>{
 const tracks=[{id:'a',target:{key:'one',runtimeName:'panel'},model:{points:[{time:0},{time:1}]}},{id:'b',target:{key:'one',runtimeName:'panel'},model:{points:[{time:0},{time:.5}]}},{id:'c',target:{key:'two',runtimeName:'panel'},model:{points:[{time:2}]}}];
 const before=JSON.stringify(tracks),groups=animationTrackGroups(tracks);assert.deepEqual(groups.map(g=>g.tracks.map(t=>t.id)),[['a','b'],['c']]);
 assert.deepEqual(groupKeyframes(groups[0],0,.75).map(p=>[p.time,p.count]),[[0,2],[.5,1]]);assert.equal(JSON.stringify(tracks),before);
});
test('grouping retains tracks beyond 64 and exposes alpha channel for RGBA keyframes',()=>{
 const tracks=Array.from({length:90},(_,i)=>({id:String(i),target:{key:'target'},model:{points:[]}}));assert.equal(animationTrackGroups(tracks)[0].tracks.length,90);
 assert.deepEqual(animationChannels('color',[{value:[1,0,0,.4]}]),['R','G','B','A']);assert.deepEqual(animationChannels('color',[{value:[1,0,0]}]),['R','G','B']);
});
