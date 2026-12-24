import test from 'node:test';import assert from 'node:assert/strict';
import {asepriteFrames,spriteFrames,spriteFrameAt,graphicalTargets} from '../src/sprite-resource.js';
test('flip_book uses declared frame sizes, horizontal/vertical steps, rates and bounds',()=>{
 const r=spriteFrames({width:48,height:16,uvSize:[16,16],definition:{anim_type:'flip_book',frame_count:3,frame_step:16,fps:10}});assert.equal(r.frames[2].x,32);assert.equal(spriteFrameAt(r.frames,110),1);assert.equal(spriteFrameAt(r.frames,310),0);assert.equal(spriteFrameAt(r.frames,999,false),2);
 assert.throws(()=>spriteFrames({width:16,height:16,uvSize:[16,16],definition:{anim_type:'flip_book',frame_count:3,frame_step:16,fps:10}}));
});
test('Aseprite array/hash metadata preserves individual durations, trim and original canvas',()=>{
 const a={frame:{x:0,y:0,w:5,h:6},duration:175,spriteSourceSize:{x:2,y:3,w:5,h:6},sourceSize:{w:16,h:16}};const frames=asepriteFrames({frames:{a}});assert.equal(frames[0].duration,175);assert.equal(frames[0].source.x,2);assert.equal(frames[0].size.w,16);assert.deepEqual(asepriteFrames({frames:[a]}),frames);assert.throws(()=>asepriteFrames({frames:[{...a,rotated:true}]}));
});
test('block flipbooks use external metadata and keep frame order',()=>{
 const r=spriteFrames({width:16,height:48,block:{frames:[2,0,1],ticks_per_frame:2}});assert.equal(r.frames[0].y,32);assert.equal(r.frames[0].duration,100);
});
test('graphics are found by texture properties and resolved ancestry, independent of type/name',()=>{
 const button={key:'button',value:{type:'toggle'}},child={key:'child',parent:button,value:{texture:'textures/a',type:'image'}},other={key:'else',value:{texture:'textures/b',type:'flipbook'}};assert.deepEqual(graphicalTargets({items:[button,child,other]},['button']),[child]);assert.deepEqual(graphicalTargets({items:[other]},['else']),[other]);
});
