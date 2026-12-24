import test from 'node:test';import assert from 'node:assert/strict';
import {nativeHoverProperties,nativeHoverPanels,nativeHoverConfiguration} from '../src/native-hover.js';
import {Document,Registry} from '../src/model.js';import {layout} from '../src/layout.js';
const common={namespace:'common',hover_text:{type:'custom',renderer:'hover_text_renderer',allow_clipping:false,layer:5,'$hover_text_max_width|default':0,hover_text_max_width:'$hover_text_max_width'}};
test('native hover emits the user template and a view binding while preserving button state textures and responses',()=>{
 const value={type:'button','$pressed_button_name':'button.test','$default_button_texture':'textures/default','$hover_button_texture':'textures/hover','$pressed_button_texture':'textures/pressed',size:[35,35],controls:[{icon:{type:'image',texture:'textures/icon'}}]};
 const node={context:{namespace:'test'},value},props=nativeHoverProperties(node,{text:'texthere',width:120});
 assert.equal(props.controls[0].icon.texture,'textures/icon');assert.deepEqual(props.controls[1]['hover@common.hover_text'].bindings,[{binding_type:'view',source_property_name:'texthere',target_property_name:'#hover_text'}]);
 assert.equal(props.controls[1]['hover@common.hover_text'].$hover_text_max_width,120);
 assert.equal(value.$pressed_button_name,'button.test');assert.equal(value.controls.length,1);assert(!Object.hasOwn(props,'hover_control'));
 const next=nativeHoverProperties({...node,value:{...value,...props}},{text:'#description',source:'expression'});
 assert.equal(next.controls.length,2);assert.equal(next.controls[1]['hover@common.hover_text'].bindings[0].source_property_name,'#description');
});
test('editing native hover preserves existing child identity, other bindings and dynamic width parameters',()=>{
 const node={context:{namespace:'test'},value:{type:'button',controls:[{hover:{type:'image',texture:'textures/hover'}},{'tip@common.hover_text':{'$hover_text_max_width':'$max_width',bindings:[{binding_type:'global',binding_name:'#other'},{binding_type:'view',source_property_name:'old',target_property_name:'#hover_text'}]}}]}};
 assert.equal(nativeHoverConfiguration(node).width,'$max_width');
 const props=nativeHoverProperties(node,{text:'new',width:'$max_width'}),tip=props.controls[1]['tip@common.hover_text'];
 assert.equal(props.controls[0].hover.texture,'textures/hover');assert.equal(tip.$hover_text_max_width,'$max_width');assert.equal(tip.bindings[0].binding_name,'#other');assert.equal(tip.bindings[1].source_property_name,'new');
});
test('native tooltip bindings evaluate after reopen and overlay follows hover without modifying the JSON',()=>{
 const d=new Document({text:JSON.stringify({namespace:'test',main:{type:'button',size:[35,35]}})}),r=new Registry();r.set([d.data,common]);
 const node=layout(d.data,'main',r,200,100).items[0],props=nativeHoverProperties(node,{text:'#description',source:'expression',width:80}),before=d.text;
 d.edit(['main','controls'],props.controls);const reopened=new Document({text:d.text});r.set([reopened.data,common]);
 const states=new Map(),scene=layout(reopened.data,'main',r,200,100,{}, {interactions:{states},overrides:{'#description':'Descrição dinâmica'}}),child=scene.items.find(n=>n.value.renderer==='hover_text_renderer'),owner=scene.items[0];
 assert.equal(child.vars['#hover_text'],'Descrição dinâmica');assert.equal(nativeHoverPanels(scene.items,states,{x:0,y:0,w:200,h:100}).length,0);
 states.set(owner.key,{hover:true});const panels=nativeHoverPanels(scene.items,states,{x:0,y:0,w:200,h:100},{x:198,y:1});assert.equal(panels.length,1);assert.equal(panels[0].text,'Descrição dinâmica');assert(panels[0].x>=0&&panels[0].x+panels[0].w<=200);assert(panels[0].y>=0&&panels[0].y+panels[0].h<=100);
 assert.equal(reopened.text,d.text);d.undo();assert.equal(d.text,before);
});
test('native mode refuses dynamic controls and ambiguous overrides and does not pretend to localize',()=>{
 const node={context:{namespace:'test'},value:{type:'button',controls:'$dynamic'}};
 assert.throws(()=>nativeHoverProperties(node),/dinâmicos/);
 node.value.controls=[];assert.throws(()=>nativeHoverProperties(node,{localize:true}),/LANG/);
 assert.throws(()=>nativeHoverProperties(node,{width:-1}),/Largura/);
 const literal=nativeHoverProperties(node,{text:'#literal'}).controls[0]['hover@common.hover_text'];assert.equal(literal.bindings[0].source_property_name,"('#literal')");
 node.value.controls=[{'hover@common.hover_text':{bindings:'$bindings'}}];assert.throws(()=>nativeHoverProperties(node),/dinâmico/);
});
