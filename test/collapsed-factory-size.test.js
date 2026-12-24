import test from 'node:test';import assert from 'node:assert/strict';import {Registry} from '../src/model.js';import {layout} from '../src/layout.js';
test('zero-size factory warns for a collapsed percent target without inflating geometry',()=>{
 const data={namespace:'test',main:{type:'panel',size:[0,0],controls:[{spawn:{type:'factory',control_ids:{form:'@test.form'}}}]},form:{type:'panel',size:['100%','100%']}},r=new Registry();r.set([data]);const original=JSON.stringify(data),options={overrides:{'#form_type':'form'}};
 const before=layout(data,'main',r,480,270,{},options);assert.equal(before.items.find(n=>n.runtimeName==='form_0').w,0);assert(before.warnings.some(w=>w.includes('Tamanho percentual colapsado')));assert.equal(JSON.stringify(data),original);
 data.form.size=[225,200];r.set([{...data}]);const after=layout(data,'main',r,480,270,{},options);assert.equal(after.items.find(n=>n.runtimeName==='form_0').w,225);assert(!after.warnings.some(w=>w.includes('Tamanho percentual colapsado')));
});
