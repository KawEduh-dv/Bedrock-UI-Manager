import test from 'node:test';import assert from 'node:assert/strict';import {ViewportCalibration} from '../src/viewport-model.js';
test('explicit physical viewport retains exact inputs per document and follows logical resizing at the chosen factor',()=>{
 const profiles=new ViewportCalibration(),a={},b={};assert.deepEqual(profiles.read(a,480,270).physical,{width:1920,height:1080});
 profiles.apply(a,1366,768,3);const profile=profiles.read(a,455,256);assert.deepEqual(profile.physical,{width:1366,height:768});assert.equal(profile.guiScale,3);
 profile.physical.width=10;assert.equal(profiles.read(a,455,256).physical.width,1366);
 assert.deepEqual(profiles.read(a,270,480).physical,{width:810,height:1440});assert.equal(profiles.read(b,270,480).guiScale,4);
 assert.throws(()=>profiles.apply(a,0,1080,3));assert.equal(profiles.read(a,455,256).guiScale,3);
});
