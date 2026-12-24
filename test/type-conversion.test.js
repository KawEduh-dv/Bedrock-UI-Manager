import test from 'node:test';import assert from 'node:assert/strict';
import {evaluate} from '../src/expression.js';import {Document,Registry} from '../src/model.js';import {layout} from '../src/layout.js';
test('documented zero-plus numeric text conversion differs from string concatenation',()=>{
 for(const [text,number]of [['75',75],[' -12.5 ',-12.5],['0',0],['0010',10],['06',6],['6',6]])assert.equal(evaluate('(0 + #str)',{'#str':text}),number);
 assert.equal(evaluate("('Result: ' + #num)",{'#num':10}),'Result: 10');assert.equal(evaluate("('75' + 0)"),'750');
 for(const text of ['a123','10px','','Infinity','0xff'])assert.equal(evaluate('(0 + #str)',{'#str':text}),'(0 + #str)');
 assert.equal(evaluate('(0 + #missing)'),' (0 + #missing)'.trim());
});
test('boolean arithmetic and bounded float conversion retain native documented semantics',()=>{
 assert.equal(evaluate('(#yes + #no)',{'#yes':true,'#no':false}),1);
 const expression='(0 + (#float > 0) + (#float > 1) + (#float > 2) + (#float > 3) + (#float > 4) + (#float > 5) + (#float > 6) + (#float > 7) + (#float > 8) + (#float > 9))';
 // This exact > chain counts seven true comparisons for 6.7. The page's prose
 // says six; do not silently alter the expression to match that discrepancy.
 assert.equal(evaluate(expression,{'#float':6.7}),7);
 const unsupported="('Result: ' + #float)";assert.equal(evaluate(unsupported,{'#float':6.7}),unsupported);
 assert.equal(evaluate('(1 / 0)'),'(1 / 0)');
});
test('conversion flows through chained native bindings into actual label and progress geometry',()=>{
 const data={namespace:'conversion',main:{type:'panel',size:[200,100],controls:[{out:{type:'label',size:[100,20],text:'#text',property_bag:{'#encoded':'75'},bindings:[{binding_type:'view',source_property_name:'(0 + #encoded)',target_property_name:'#amount'},{binding_type:'view',source_property_name:"('Value: ' + #amount)",target_property_name:'#text'}]}},{bar:{type:'image',size:[100,10],property_bag:{'#encoded':'75'},bindings:[{binding_type:'view',source_property_name:'((0 + #encoded) / 100)',target_property_name:'#clip_ratio'}]}}]}},document=new Document({text:JSON.stringify(data)}),registry=new Registry();registry.set([document.data]);const before=document.text,scene=layout(document.data,'main',registry,200,100);
 assert.equal(scene.items.find(n=>n.runtimeName==='out').value.text,'Value: 75');assert.equal(scene.items.find(n=>n.runtimeName==='bar').value.clip_ratio,.75);assert.equal(document.text,before);
 // Renaming namespaces, controls and the channel must not change semantics.
 const renamed=JSON.parse(before.replaceAll('conversion','other').replaceAll('encoded','payload').replaceAll('out','caption'));
 registry.set([renamed]);assert.equal(layout(renamed,'main',registry,200,100).items.find(n=>n.runtimeName==='caption').value.text,'Value: 75');
});

test('leading zeros are numeric only in numeric literals or an explicit conversion',()=>{
 assert.equal(evaluate('(06 = 6)'),true);assert.equal(evaluate("(0 + '06')"),6);assert.equal(evaluate("('06' = '6')"),false);assert.equal(evaluate("('textures/clock/minute' + #minute)",{'#minute':'06'}),'textures/clock/minute06');assert.equal(evaluate("('textures/clock/minute' + (0 + #minute))",{'#minute':'06'}),'textures/clock/minute6');
});
