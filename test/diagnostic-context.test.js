import test from 'node:test';import assert from 'node:assert/strict';
import {Document,Registry} from '../src/model.js';import {diagnoseDocument} from '../src/diagnostic-engine.js';
import {expressionLexicalIssue} from '../src/expression.js';

test('unquoted Minecraft formatting codes evaluate as expression string operands without changing source',()=>{
 const unsupported='(not((#bossName-§2§r)=#bossName))',quoted="(not((#bossName-'§2§r')=#bossName))",d=new Document({text:JSON.stringify({namespace:'renamed',main:{type:'panel',bindings:[{binding_type:'view',source_property_name:unsupported,target_property_name:'#visible'},{binding_type:'view',source_property_name:quoted,target_property_name:'#enabled'}]}})}),r=new Registry();r.set([d.data]);const before=d.text;
 const issues=diagnoseDocument(d,r).filter(issue=>issue.code==='preview.expression-token');assert.equal(issues.length,0);assert.equal(d.text,before);
 assert.equal(expressionLexicalIssue(quoted),null);assert.equal(expressionLexicalIssue('(1 + 2)   '),null);assert.equal(expressionLexicalIssue(unsupported),null);
});
test('diagnostics resolve child template parameters in the parent scope instead of reporting false unknown types',()=>{
 const base={namespace:'base',button:{type:'button','$state_panel|default':'base.image'},image:{type:'image',texture:'textures/good'}},d=new Document({text:JSON.stringify({namespace:'custom','main@base.button':{controls:[{'hover@$state_panel':{}}]}})}),r=new Registry();r.set([d.data,base]);
 const before=d.text,issues=diagnoseDocument(d,r,{paths:new Map([['textures/good','file']])});
 assert(!issues.some(i=>i.severity==='error'||/tipo não resolvido|Referência não resolvida|Textura não encontrada/.test(i.message)),JSON.stringify(issues));assert.equal(d.text,before);
});
test('empty and dynamic textures are preserved without false missing-file warnings while real missing paths remain actionable',()=>{
 const d=new Document({text:JSON.stringify({namespace:'test',root:{type:'panel',controls:[{empty:{type:'image',texture:''}},{dynamic:{type:'image',texture:'#texture'}},{expression:{type:'image',texture:"(#texture + '/icon')"}},{missing:{type:'image',texture:'textures/missing'}}]}})}),r=new Registry();r.set([d.data]);
 const missing=diagnoseDocument(d,r,{paths:new Map()}).filter(i=>/Textura não encontrada/.test(i.message));assert.equal(missing.length,1);assert(missing[0].message.includes('textures/missing'));
});
test('abstract runtime types are informational but missing static dependencies and unsupported explicit types stay visible',()=>{
 const d=new Document({text:JSON.stringify({namespace:'test',abstract:{'$size':[10,10]},'dependent@$runtime_template':{},'missing@other.absent':{},future:{type:'new_engine_type'}})}),r=new Registry();r.set([d.data]);const issues=diagnoseDocument(d,r);
 assert(issues.some(i=>i.path[0]==='abstract'&&i.severity==='info'));assert(!issues.some(i=>i.path[0]==='dependent@$runtime_template'&&i.severity==='warning'));
 assert(issues.some(i=>/Referência não resolvida: other.absent/.test(i.message)));assert(issues.some(i=>i.path[0]==='future'&&i.category==='compatibility'&&i.severity==='warning'));
});
