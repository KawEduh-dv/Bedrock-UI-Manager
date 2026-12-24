import test from 'node:test';
import assert from 'node:assert/strict';
import {containerProfile} from '../src/container-profile.js';
import {Registry} from '../src/model.js';
import {layout} from '../src/layout.js';

test('container scenario picks one row flag and keeps explicit controller flags authoritative',()=>{
 const data={namespace:'data_driven_container'};
 for(const count of [1,3,9,10,27,36,54]){
  const profile=containerProfile(data,{$container_size:count});
  const flags=Object.entries(profile).filter(([key,value])=>key.startsWith('$container_rows_')&&value);
  assert.deepEqual(flags.map(([key])=>key),['$container_rows_'+Math.ceil(count/9)]);
 }
 assert.equal(containerProfile(data,{'#container_items':[{},{}]}).$container_size,2);
 assert.equal(containerProfile(data,{$container_size:3,$container_rows_4:true}).$container_rows_4,true);
 assert.equal(containerProfile(data,{$container_size:3,$container_rows_4:true}).$container_rows_1,false);
 assert.deepEqual(containerProfile({namespace:'unrelated'}),{});
});

test('derived container dimensions register source dependencies for cached preview invalidation',()=>{
 const data={namespace:'data_driven_container',main:{type:'panel',variables:[
  {requires:'$container_rows_1',$root_size:[176,166]},
  {requires:'$container_rows_4',$root_size:[176,184]}
 ],size:'$root_size'}};
 const r=new Registry();r.set([data]);
 const before=JSON.stringify(data),a=layout(data,'main',r,480,270,{}, {overrides:{$container_size:3}});
 const b=layout(data,'main',r,480,270,{}, {overrides:{$container_size:36}});
 assert.equal(a.items[0].h,166);assert.equal(b.items[0].h,184);
 assert(a.dependencies.has('$container_size'));assert(a.dependencies.has('#container_items'));
 assert.equal(JSON.stringify(data),before);
});
