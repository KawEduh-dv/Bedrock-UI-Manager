import test from 'node:test';
import assert from 'node:assert/strict';
import {drawModel,playerGeometry} from '../src/entity-model.js';
const context=()=>new Proxy({clips:[]},{get(target,key){if(key==='rect')return(...rect)=>target.clips.push(rect);return key in target?target[key]:()=>{};}});
const rect={x:20,y:30,w:80,h:100};
test('cursor rotation preserves camera scale and origin while projected geometry changes',()=>{
 const geometry={bones:[{name:'body',cubes:[{origin:[-5,0,-15],size:[10,30,30],uv:[0,0]}]}]},fixedCamera={yaw:180,pitch:0,pose:{}};
 const rows=[-45,-20,0,20,45].map(delta=>drawModel(context(),geometry,null,rect,{yaw:180+delta,pitch:delta/3,framing:'width',fixedCamera}));
 for(const row of rows){assert.equal(row.scale,rows[0].scale);assert.deepEqual(row.camera,rows[0].camera);assert.equal(row.faces,6);}
 assert.notDeepEqual(rows[0].bounds,rows[2].bounds);
 const auto=[180,220].map(yaw=>drawModel(context(),geometry,null,rect,{yaw,pitch:0,framing:'width'}));assert.notEqual(auto[0].scale,auto[1].scale);
});
test('head pose cannot zoom the player camera; viewport resize still updates framing and clip',()=>{
 const geometry=playerGeometry(),fixedCamera={yaw:180,pitch:0,pose:{}},ctx=context();
 const base=drawModel(ctx,geometry,null,rect,{yaw:180,pitch:0,fixedCamera});
 const moved=drawModel(ctx,geometry,null,rect,{yaw:180,pitch:0,pose:{head:[20,45,0]},fixedCamera});
 assert.equal(base.scale,moved.scale);assert.deepEqual(base.camera,moved.camera);assert.deepEqual(ctx.clips,[[20,30,80,100],[20,30,80,100]]);
 const resized=drawModel(context(),geometry,null,{...rect,w:160,h:200},{yaw:180,pitch:0,fixedCamera});assert.equal(resized.scale,base.scale*2);
 const altered=drawModel(context(),geometry,null,rect,{yaw:180,pitch:0,fixedCamera:{...fixedCamera,pitch:60}});assert.notEqual(altered.scale,base.scale);
});


import {EntityStudio} from '../src/entity-studio.js';
test('cursor updates do not redraw models after yaw/pitch reach the same limits',()=>{
 const studio=Object.create(EntityStudio.prototype),horse={x:0,y:0,w:16,h:16,value:{renderer:'live_horse_renderer'}};
 assert.equal(studio.updatePointer([horse],{x:100,y:100}),true);let changed=0;for(let i=0;i<100;i++)if(studio.updatePointer([horse],{x:200+i,y:200+i}))changed++;assert.equal(changed,0);
 assert.equal(studio.updatePointer([horse],{x:8,y:8}),true);assert.equal(studio.updatePointer([horse],{x:8,y:8}),false);
 const disabled={...horse,value:{...horse.value,property_bag:{'#look_at_cursor':false}}};assert.equal(studio.updatePointer([disabled],{x:2,y:2}),false);
});
