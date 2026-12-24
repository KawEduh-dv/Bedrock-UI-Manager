import test from 'node:test';import assert from 'node:assert/strict';
import {Document,Registry} from '../src/model.js';
import {trailingCommaDiagnostics,diagnoseDocument,applyQuickFix} from '../src/diagnostic-engine.js';
test('each trailing array/object comma is located, including comments, without matching text or normal separators',()=>{
 const text='{\n "namespace":"test", "main":{"type":"stack_panel", "size":["100%","100%", /* before end */ ], "controls":[],}, "note":",]",}';
 const d=new Document({text}),r=new Registry();r.set([d.data]);assert(d.valid);
 const issues=diagnoseDocument(d,r).filter(i=>i.code==='syntax.trailing-comma');assert.equal(issues.length,3);assert.equal(d.text,text);
 for(const issue of issues){assert.equal(text[issue.offset],',');assert.equal(issue.length,1);assert.equal(issue.severity,'warning');assert.equal(issue.line,text.slice(0,issue.offset).split('\n').length);}
 applyQuickFix(d,issues[0].fixes[0]);assert.equal(trailingCommaDiagnostics(d.text).length,2);assert.throws(()=>applyQuickFix(d,issues[1].fixes[0]),/mudou/);
 assert.deepEqual(trailingCommaDiagnostics('{"x":[1,2],"text":",}"}'),[]);
});
