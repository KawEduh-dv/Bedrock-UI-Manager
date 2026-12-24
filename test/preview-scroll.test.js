import test from 'node:test';import assert from 'node:assert/strict';
import {scrollPreview} from '../src/preview-scroll.js';
test('scroll views use total stacked extent, clamp, consume boundaries and preserve source',()=>{
 const node={key:'scroll',value:{type:'scroll_view'},x:10,y:10,w:100,h:50,alpha:1,childClip:{x:10,y:10,w:100,h:50},kids:[{y:10,h:35,value:{}},{y:45,h:35,value:{}},{y:80,h:35,value:{}}]},states=new Map(),before=JSON.stringify(node);
 const result=scrollPreview([node],{x:40,y:30},60,states);assert.equal(result.max,55);assert.equal(result.value,55);assert.equal(result.changed,true);
 // Layout has moved all children by the scroll offset.
 const moved={...node,kids:node.kids.map(k=>({...k,y:k.y-55}))};assert.equal(scrollPreview([moved],{x:40,y:30},60,states).changed,false);
 assert.equal(scrollPreview([moved],{x:40,y:30},-100,states).value,0);assert.equal(JSON.stringify(node),before);
 assert.equal(scrollPreview([node],{x:0,y:0},10,states),null);
});
test('nested scroll consumes inner movement then chains to outer; clipped and hidden panels cannot intercept',()=>{
 const outer={key:'outer',value:{clips_children:true},x:0,y:0,w:200,h:100,alpha:1,childClip:{x:0,y:0,w:200,h:100},kids:[{y:0,h:400,value:{}}]},inner={...outer,key:'inner',w:80,h:50,kids:[{y:0,h:90,value:{}}]},states=new Map();
 assert.equal(scrollPreview([outer,inner],{x:20,y:20},60,states).target.key,'inner');
 assert.equal(scrollPreview([outer,{...inner,kids:[{y:-40,h:90,value:{}}]}],{x:20,y:20},60,states).target.key,'outer');
 assert.equal(scrollPreview([{...inner,hidden:true}],{x:20,y:20},20,new Map()),null);
 assert.equal(scrollPreview([{...inner,clip:{x:90,y:0,w:50,h:50}}],{x:20,y:20},20,new Map()),null);
});
