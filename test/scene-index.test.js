import test from 'node:test';import assert from 'node:assert/strict';
import {sceneIndex} from '../src/scene-index.js';
import {Document,Registry} from '../src/model.js';import {layout} from '../src/layout.js';
import {animationsActive,updatePaintAnimations} from '../src/animations.js';
test('same structural array reuses key/depth index while exposing current node state; new tree invalidates',()=>{
 const parent={key:'p',depth:0},child={key:'c',depth:1,hidden:false},scene={items:[child,parent]},index=sceneIndex(scene);
 assert.deepEqual(index.depth,[parent,child]);assert.equal(sceneIndex({...scene}),index);
 child.hidden=true;assert.equal(sceneIndex(scene).nodes.get('c').hidden,true);
 const replacement={...child,hidden:false};assert.notEqual(sceneIndex({items:[replacement,parent]}),index);
 scene.items.push({key:'new',depth:2});assert.notEqual(sceneIndex(scene),index);assert(sceneIndex(scene).nodes.has('new'));
});
test('animation state and paint updates remain live with a reused scene index',()=>{
 const d=new Document({text:JSON.stringify({namespace:'indexed',fade:{anim_type:'alpha',from:0,to:1,duration:1},main:{type:'label',text:'Fade',size:[80,20],alpha:'@indexed.fade'}})}),r=new Registry();r.set([d.data]);
 const playback={enabled:true,time:.2,event:'screen.enter'},scene=layout(d.data,'main',r,300,180,{}, {playback}),index=sceneIndex(scene),node=scene.items.find(n=>n.runtimeName==='main');
 assert(animationsActive(scene,r,playback));node.hidden=true;assert.equal(animationsActive(scene,r,playback),false);node.hidden=false;
 playback.time=.7;assert(updatePaintAnimations(scene,r,playback));assert.equal(node.value.alpha,.7);assert.equal(sceneIndex(scene),index);assert(animationsActive(scene,r,playback));
 playback.time=2;assert.equal(animationsActive(scene,r,playback),false);
});
