import {nineSlices} from '../src/nineslice.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Document,Registry,keyOf} from '../src/model.js';
import {layout} from '../src/layout.js';
import {PreviewState,hitNode,clippedRect} from '../src/preview-state.js';
test('any node can be revealed with hidden ancestors, simulated and reset without JSON writes',()=>{
  const d=new Document({text:JSON.stringify({namespace:'fixture',main:{type:'panel',visible:false,controls:[{text:{type:'label',visible:false,text:'Hi'}},{image:{type:'image',texture:'custom',bindings:[{binding_name:'#progress',binding_name_override:'#clip_ratio'}]}}]}})});
  const before=d.text,r=new Registry();r.set([d.data]);const state=new PreviewState(),options={includeHidden:true,nodeOverrides:state.forDocument(d),overrides:{'#progress':.25}};
  const catalog=layout(d.data,'main',r,480,270,{},options);assert(catalog.items.every(n=>n.hidden));const n=catalog.items.find(n=>n.value.type==='label');state.reveal(d,n);state.set(d,n.key,'text','New');
  const scene=layout(d.data,'main',r,480,270,{}, {...options,includeHidden:false});assert.equal(scene.items.find(n=>n.key===n.key&&n.value.type==='label').value.text,'New');assert(scene.items.every(n=>!n.hidden));assert.equal(scene.items.find(n=>n.value.type==='image').value.clip_ratio,.25);assert.equal(d.text,before);assert.equal(d.undoStack.length,0);
  state.forDocument(d).clear();assert.equal(layout(d.data,'main',r,480,270).items.length,0);
});
test('empty panels do not steal normal selection and remain selectable in structure mode',()=>{
 const label={key:'label',value:{type:'label',text:'x'},x:5,y:5,w:20,h:10,alpha:1},panel={key:'panel',value:{type:'panel'},x:0,y:0,w:480,h:270,alpha:1};
 assert.equal(hitNode([label,panel],{x:10,y:10}),label);assert.equal(hitNode([label,panel],{x:10,y:10},true),panel);panel.hidden=true;assert.equal(hitNode([label,panel],{x:10,y:10},true),label);
});
test('inactive button states are catalogued without being painted together',()=>{
 const d={namespace:'a',main:{type:'button',default_control:'normal',hover_control:'hover',controls:[{normal:{type:'label',text:'A'}},{hover:{type:'label',text:'B'}}]}};const r=new Registry();r.set([d]);const scene=layout(d,'main',r,480,270,{}, {includeHidden:true});assert.equal(scene.items.find(n=>n.name==='hover').hidden,true);assert.equal(scene.items.find(n=>n.name==='normal').hidden,false);
});
test('clip ratios clamp and clip original geometry instead of stretching nine slice',()=>{
 assert.deepEqual(clippedRect({x:10,y:20,w:100,h:10,value:{clip_ratio:.25}}),{x:10,y:20,w:75,h:10});assert.equal(clippedRect({x:0,y:0,w:10,h:20,value:{clip_ratio:2,clip_direction:'up'}}).h,0);
});

test('vanilla book nine-slice with meeting borders fills the complete destination',()=>{const slices=nineSlices(28,28,320,207,14,[28,28]);assert.equal(slices.length,9);assert.equal(slices.reduce((sum,s)=>sum+s.dw*s.dh,0),320*207);assert(slices.every(s=>s.sw>0&&s.sh>0));});
