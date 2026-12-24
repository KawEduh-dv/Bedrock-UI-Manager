import test from 'node:test';
import assert from 'node:assert/strict';
import {EditorState} from '@codemirror/state';
import {CompletionContext} from '@codemirror/autocomplete';
import {completionSource,propertyHelp as completionHelp} from '../src/completion.js';
import {controlProperties as inspectorProperties,allowedControlProperty} from '../src/control-properties.js';
import {controlProperties,propertyHelp,propertyEnums,propertyMetadata} from '../src/ui-schema.js';
import {Document,Registry} from '../src/model.js';
import {diagnoseDocument} from '../src/diagnostic-engine.js';
import {json} from '@codemirror/lang-json';
import {propertyTokenAt} from '../src/property-documentation.js';
import {createCompletionCatalog} from '../src/completion-catalog.js';

const source=completionSource(()=>({references:['a.move','a.fade'],parameters:['$caption'],textures:['textures/example'],languages:['demo.title']}));
function complete(marked,explicit=false){const pos=marked.indexOf('|'),text=marked.replace('|','');return source(new CompletionContext(EditorState.create({doc:text}),pos,explicit));}

test('Inspector and completion share the property metadata and enum choices',()=>{
 assert.equal(inspectorProperties,controlProperties);assert.equal(completionHelp,propertyHelp);
 for(const property of ['anchor_from','anchor_to','font_size','text_alignment','orientation']){
  assert.equal(inspectorProperties[property].choices,propertyEnums[property]);
  const result=complete('{"root":{"'+property+'":"|"}}');
  assert.deepEqual(result.options.filter(o=>!o.snippet).map(o=>o.label),propertyEnums[property]);
 }
 const metadata=propertyMetadata('size','future');assert.deepEqual(metadata.authoringDefault,[100,30]);
 assert.deepEqual(metadata.documentedDefault,['default','default']);assert.equal(metadata.compatibility.status,'unknown');
 assert.match(metadata.source,/wiki.bedrock.dev/);assert.equal(propertyMetadata('addon_field'),null);
});

test('image, label, button and grid property suggestions agree with Inspector type filtering',()=>{
 for(const type of ['image','label','button','grid','edit_box']){
  const node={value:{type}},options=complete('{"root":{"type":"'+type+'","|"}}',true).options;
  const names=new Set(options.map(o=>o.label));
  for(const property of Object.keys(controlProperties).filter(p=>p!=='grid_position'))
   assert.equal(names.has(property),allowedControlProperty(property,node),type+':'+property);
 }
 for(const property of ['bilinear','keep_ratio']){
  assert(complete('{"root":{"type":"image","|"}}',true).options.some(o=>o.label===property));
  assert(!complete('{"root":{"type":"label","|"}}',true).options.some(o=>o.label===property));
 }
});

test('diagnostics accept all catalog anchors, report invalid literals and preserve expressions',()=>{
 for(const anchor of [...propertyEnums.anchor_from,'$runtime_anchor','(expression)']){
  const d=new Document({text:JSON.stringify({namespace:'test',root:{type:'image',anchor_from:anchor}})}),r=new Registry();r.set([d.data]);
  assert(!diagnoseDocument(d,r).some(i=>i.code==='structure.anchor_from'),anchor);
 }
 const d=new Document({text:'{"namespace":"test","root":{"type":"label","anchor_from":"other"}}'}),r=new Registry();r.set([d.data]);
 assert(diagnoseDocument(d,r).some(i=>i.code==='structure.anchor_from'));
});

test('animation arrays offer native @references and animation objects retain their own vocabulary',()=>{
 assert.deepEqual(complete('{"root":{"anims":["|", "@a.fade"]}}').options.map(o=>o.label),['@a.move','@a.fade']);
 assert.deepEqual(complete('{"root":{"anims":["@a.fade", "@a.m|"]}}').options.map(o=>o.label),['@a.move']);
 assert.deepEqual(complete('{"anim":{"anim_type":"|"}}').options.filter(o=>!o.snippet).map(o=>o.label),propertyEnums.anim_type);
 assert.deepEqual(complete('{"anim":{"easing":"|"}}').options.filter(o=>!o.snippet).map(o=>o.label),propertyEnums.easing);
 const names=complete('{"anim":{"anim_type":"offset","|"}}',true).options.map(o=>o.label);
 assert(names.includes('duration'));assert(!names.includes('texture'));
 assert.equal(complete('{"root":{"type":"image",|}}'),null);
});

test('property help uses incremental syntax context and ignores captions and comments',()=>{
 const text='{"root":{"type":"label", "text":"texture", /* "texture": fake */ "anchor_from":"center"}}';
 const state=EditorState.create({doc:text,extensions:[json()]});
 const tree=new Document({text}).tree;
 assert.equal(propertyTokenAt(state,text.indexOf('anchor_from')+3,tree).name,'anchor_from');
 assert.equal(propertyTokenAt(state,text.indexOf('texture')+3,tree),null);
 assert.equal(propertyTokenAt(state,text.lastIndexOf('texture')+3,tree),null);
 const key=propertyTokenAt(state,text.indexOf('text"')+2);assert.equal(key.name,'text');
});

test('binding enums are not mistaken for binding symbols and project values keep their contexts',()=>{
 const run=completionSource(()=>({parameters:['$value'],bindings:['#title'],events:['button.project'],namespaces:['project'],registeredFiles:['ui/project.json'],references:[],animations:[],textures:[],languages:[]}));
 const get=marked=>{const pos=marked.indexOf('|');return run(new CompletionContext(EditorState.create({doc:marked.replace('|','')}),pos,false)).options.map(o=>o.label);};
 assert.deepEqual(get('{"root":{"bindings":[{"binding_type":"|"}]}}'),propertyEnums.binding_type);
 assert.deepEqual(get('{"root":{"bindings":[{"binding_condition":"|"}]}}'),propertyEnums.binding_condition);
 assert.equal(get('{"root":{"bindings":[{"binding_name":"#|"}]}}')[0],'#title');
 assert.equal(get('{"anim":{"play_event":"|"}}')[0],'button.project');
 assert.deepEqual(get('{"namespace":"|"}'),['project']);
 assert.deepEqual(get('{"ui_defs":["|"]}'),['ui/project.json']);
});

test('property suggestions infer inherited types and parent template parameters from the actual edited path',()=>{
 const data={namespace:'test',image:{type:'image'},base:{type:'panel','$child_template|default':'test.image'},'main@test.base':{controls:[{'child@$child_template':{}}]}},registry=new Registry();registry.set([data]);
 const catalog=createCompletionCatalog({registry,assets:{},document:()=>({data})}),run=completionSource(catalog),marked='{"namespace":"test","image":{"type":"image"},"base":{"type":"panel","$child_template|default":"test.image"},"main@test.base":{"controls":[{"child@$child_template":{"|"}}]}}',pos=marked.indexOf('|"}}]');
 const text=marked.slice(0,pos)+marked.slice(pos+1),options=run(new CompletionContext(EditorState.create({doc:text}),pos,true)).options.map(o=>o.label);
 assert(options.includes('texture'));assert(!options.includes('text'));assert(!options.includes('grid_dimensions'));
});
