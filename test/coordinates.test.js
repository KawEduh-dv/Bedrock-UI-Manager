import test from 'node:test';import assert from 'node:assert/strict';
import {previewCoordinates} from '../src/coordinates.js';
test('client/preview round trips at fractional zoom, scroll, CSS scale and DPR',()=>{
 for(const zoom of [.5,1,1.27,1.5,2])for(const dpr of [1,1.25,2])for(const css of [.8,1,1.2]){
  const canvas={width:Math.round(480*zoom*dpr),height:Math.round(270*zoom*dpr),getBoundingClientRect:()=>({left:-173.5,top:-82.25,width:480*zoom*css,height:270*zoom*css})};
  const t=previewCoordinates(canvas,480,270),p={x:231.75,y:102.125},client=t.toClient(p),back=t.fromClient({clientX:client.x,clientY:client.y});
  assert(Math.abs(back.x-p.x)<1e-9);assert(Math.abs(back.y-p.y)<1e-9);assert.equal(t.drawing[0],canvas.width/480);
 }
});
