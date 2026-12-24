import {test} from 'node:test';import assert from 'node:assert/strict';
import {collectionName} from '../src/collection-name.js';import {Registry} from '../src/model.js';import {layout} from '../src/layout.js';import {discoverCollectionSchemas} from '../src/collection-discovery.js';

test('collection identity resolves variable aliases but never substitutes its row array',()=>{
 const vars={$rows:'#custom.rows','#custom.rows':[{'#title':'First'}]};
 assert.equal(collectionName('$rows',vars),'custom.rows');assert.equal(collectionName('#custom.rows',vars),'custom.rows');assert.equal(collectionName('custom.rows',vars),'custom.rows');
 for(const invalid of ['##rows','$missing',[],{},null])assert.equal(collectionName(invalid,vars),undefined);
});

for(const prefix of ['', '#'])test('prefixed and plain grid collections hydrate independent row labels and visibility: '+(prefix||'plain'),()=>{
 const name=prefix+'custom',data={namespace:'test',entry:{type:'panel',controls:[{text:{type:'label',text:'#title',bindings:[{binding_type:'collection',binding_collection_name:'$rows',binding_name:'#title'},{binding_type:'collection',binding_collection_name:'$rows',binding_name:'#show',binding_name_override:'#visible'}]}}]},main:{type:'grid',collection_name:'$rows',grid_dimensions:[1,2],grid_item_template:'test.entry',size:[120,60]}},before=JSON.stringify(data),registry=new Registry();registry.set([data]);
 const scene=layout(data,'main',registry,200,120,{$rows:name},{overrides:{'#custom':[{'#title':'First','#show':true},{'#title':'Second','#show':false}]}});
 assert.deepEqual(scene.items.filter(n=>n.runtimeName==='text').map(n=>n.value.text),['First']);assert(scene.items.filter(n=>n.collectionName).every(n=>n.collectionName==='custom'));
 const schema=discoverCollectionSchemas(layout(data,'main',registry,200,120,{$rows:name},{includeHidden:true}),registry);assert.equal(schema.collections.get('custom').fields.get('#title').kind,'text');assert.equal(schema.collections.get('custom').fields.get('#show').kind,'boolean');assert.equal(JSON.stringify(data),before);
});

test('prefixed factory collection uses the row list without coercing it into a string',()=>{
 const data={namespace:'test',entry:{type:'label',text:'#title'},main:{type:'panel',collection_name:'#custom',factory:{name:'rows',control_ids:{default:'test.entry'}}}},registry=new Registry();registry.set([data]);
 const scene=layout(data,'main',registry,200,120,{}, {overrides:{'#custom':[{'#title':'First'},{'#title':'Second'}]}});assert.deepEqual(scene.items.filter(n=>n.value.type==='label').map(n=>n.value.text),['First','Second']);
});
