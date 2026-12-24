import test from 'node:test';import assert from 'node:assert/strict';import {Registry} from '../src/model.js';import {layout,relayoutScene} from '../src/layout.js';
test('content-height grid preserves template height and generates once when a factory is also declared',()=>{
 const data={namespace:'grid',cell:{type:'panel',size:['33.333%',36]},main:{type:'grid',size:[300,'100%c'],grid_dimensions:[3,3],grid_rescaling_type:'horizontal',grid_item_template:'grid.cell',factory:{name:'buttons',control_name:'grid.cell'},collection_name:'form_buttons'}};
 const r=new Registry();r.set([data]);const options={bindings:{'#form_buttons':Array.from({length:9},(_,i)=>({'#form_button_text':'Button '+i}))}};
 const before=JSON.stringify(data),scene=layout(data,'main',r,480,270,{},options),root=scene.items.find(n=>n.depth===0);assert.equal(root.kids.length,9);assert.equal(root.h,108);
 for(let i=0;i<9;i++){const n=root.kids[i];assert.equal(n.h,36);assert(Math.abs(n.w-100)<.01);assert.equal(n.y-root.y,Math.floor(i/3)*36);assert.equal(n.vars['#form_button_text'],'Button '+i);}
 const re=relayoutScene(scene,270,480,options);assert.equal(re.items.find(n=>n.depth===0).h,108);assert.equal(JSON.stringify(data),before);
});
