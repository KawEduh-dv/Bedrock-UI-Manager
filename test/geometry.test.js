import test from 'node:test';
import assert from 'node:assert/strict';
import {candidatesAt,componentFor,drawingRect,resizedComponent} from '../src/geometry.js';
const node=(key,type,parent=null)=>({key,name:key,runtimeName:key,value:{type},raw:{},x:10,y:10,w:149,h:28,alpha:1,parent,kids:[]});
test('dragging a button visual selects its interactive ancestor, explicit child mode remains available',()=>{
 const button=node('button','button'),panel=node('content','panel',button),image=node('$button_image@$button_image','image',panel);button.kids=[panel];panel.kids=[image];
 assert.equal(componentFor(image),button);assert.equal(candidatesAt([button,panel,image],{x:20,y:20})[0],button);
 assert.equal(candidatesAt([button,panel,image],{x:20,y:20},{components:false})[0],image);
});
test('screen sized native renderers never capture a slot click without draw geometry',()=>{
 const slot=node('result','input_panel');slot.raw={'$cell_image_size|default':[18,18]};slot.w=slot.h=18;
 const image=node('background','image',slot);image.w=image.h=18;slot.kids=[image];
 const flying=node('flying','custom');flying.value.renderer='flying_item_renderer';flying.w=480;flying.h=270;
 assert.equal(drawingRect(flying),null);assert.equal(candidatesAt([slot,image,flying],{x:15,y:15})[0],slot);
 assert.deepEqual(resizedComponent(slot,slot.raw,[36,36]).$item_renderer_size,[34,34]);
});

test('bounds selection includes empty and transparent controls but respects clips and hidden layers',()=>{
 const empty=node('empty','panel'),image=node('image','image');image.alpha=0;
 const flying=node('flying','custom');flying.value.renderer='flying_item_renderer';flying.w=480;flying.h=270;
 assert.deepEqual(candidatesAt([empty,image,flying],{x:20,y:20},{bounds:true,components:false,painted:()=>false}).map(n=>n.key),['image','empty']);
 image.editorHidden=true;assert.deepEqual(candidatesAt([empty,image],{x:20,y:20},{bounds:true,components:false}).map(n=>n.key),['empty']);
 empty.clip={x:0,y:0,w:5,h:5};assert.deepEqual(candidatesAt([empty],{x:20,y:20},{bounds:true}),[]);
});
