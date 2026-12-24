import test from 'node:test';import assert from 'node:assert/strict';import {evaluate} from '../src/expression.js';import {resolveBindings} from '../src/reactive.js';
test('string precision counts UTF8 bytes rather than UTF16 units and never leaves a partial glyph',()=>{
 for(const [text,count,result] of [['abcdef',3,'abc'],['§eTime: 06:00',7,'§eTime'],['áéZ',3,'á'],['áéZ',4,'áé'],['界Z',2,''],['界Z',3,'界'],['😀Z',3,''],['😀Z',4,'😀'],['😀Z',5,'😀Z'],['a\u0301b',2,'a'],['a\u0301b',3,'a\u0301'],['anything',0,'']])assert.equal(evaluate("('%."+count+"s' * #input)",{'#input':text}),result,JSON.stringify({text,count}));
});
test('formatted form extraction preserves exact byte-limited prefixes and dependent suffixes',()=>{
 const vars={'#form_text':'§eTime: 06:00 AM §bPower: 100'},updates=resolveBindings({bindings:[{binding_type:'view',source_property_name:"('%.28s' * #form_text)",target_property_name:'#prefix'},{binding_type:'view',source_property_name:'(#form_text - #prefix)',target_property_name:'#suffix'},{binding_type:'view',source_property_name:"(#suffix + '%')",target_property_name:'#text'}]},vars,{},new Set());
 assert.equal(vars['#prefix'],'§eTime: 06:00 AM §bPower: ');assert.equal(vars['#suffix'],'100');assert.equal(updates.text,'100%');assert.equal(vars['#form_text'],'§eTime: 06:00 AM §bPower: 100');
});
test('unrecognized formats remain unresolved instead of inventing output',()=>{for(const format of ['%q','%.2f','%.2s trailing']){const expression='('+JSON.stringify(format)+' * #input)';assert.equal(evaluate(expression,{'#input':'áé'}),expression);}});
