import test from 'node:test';import assert from 'node:assert/strict';import {Resources} from '../src/resources.js';
test('missing texture reports existing same-name paths without substituting or caching stale candidates',async()=>{
 const r=new Resources();r.sources.set('fixture',{root:'fixture',role:'project',texts:[],files:[{path:'fixture/textures/generator/minute1.png',relative:'textures/generator/minute1.png',image:true,role:'project'}]});r.rebuild();
 assert.equal(await r.load('textures/ui/generator/minute1'),null);const state=r.imageStatus.get('textures/ui/generator/minute1');assert.equal(state.state,'missing');assert.deepEqual(state.candidates,['textures/generator/minute1']);assert.match(state.reason,/Mesmo nome em/);assert.equal(r.texturePath('textures/ui/generator/minute1'),undefined);
 r.sources.delete('fixture');r.rebuild();assert.equal(r.imageStatus.has('textures/ui/generator/minute1'),false);await r.load('textures/ui/generator/minute1');assert.deepEqual(r.imageStatus.get('textures/ui/generator/minute1').candidates,[]);
});
