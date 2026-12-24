import test from 'node:test';import assert from 'node:assert/strict';
import {guideCandidates,snapRect} from '../src/smart-guides.js';
test('snap uses screen pixel sensitivity at different zoom levels and Shift bypasses it',()=>{
 const rect={x:8,y:20,w:20,h:10},c=[{x:[10],y:[]}];
 assert.equal(snapRect(rect,c,{zoom:2,threshold:5}).rect.x,10);
 assert.equal(snapRect(rect,c,{zoom:3,threshold:5}).rect.x,8);
 assert.equal(snapRect(rect,c,{disabled:true}).rect,rect);
});
test('resize changes only the dragged edges; proportional images stay proportional',()=>{
 const rect={x:10,y:10,w:20,h:10},c=[{x:[32],y:[50]}];
 assert.equal(snapRect(rect,c,{handle:'e'}).rect.w,22);
 assert.deepEqual(snapRect(rect,c,{handle:'e',preserveRatio:true}).rect,rect);
 assert.equal(snapRect(rect,c,{handle:'w'}).rect.w,20);
});
test('drag candidates are computed from visible direct siblings and parent only',()=>{
 const parent={x:0,y:0,w:100,h:100},item={parent},visible={parent,x:2,y:3,w:4,h:5,alpha:1},hidden={...visible,hidden:true},nested={...visible,parent:visible};
 assert.equal(guideCandidates({items:[item,visible,hidden,nested]},item).length,2);
});
