import test from 'node:test';import assert from 'node:assert/strict';
import {Document} from '../src/model.js';import {DocumentHistory,encodeHistory,restoreHistory} from '../src/document-history.js';
const doc=text=>new Document({path:'C:/pack/ui/test.json',text});
test('all history beyond 300 edits and redo survive serialization with invalid intermediate JSON',()=>{
 const d=doc('{}');for(let i=0;i<450;i++)d.setText('{"n":'+i+'}');d.setText('{');d.undo();d.undo();
 const record=JSON.parse(JSON.stringify(encodeHistory(d))),restored=doc(d.text);assert(restoreHistory(restored,record));assert.deepEqual(restored.undoStack,d.undoStack);assert.deepEqual(restored.redoStack,d.redoStack);
 restored.redo();assert.equal(restored.text,'{"n":449}');restored.redo();assert.equal(restored.text,'{');for(let i=0;i<451;i++)restored.undo();assert.equal(restored.text,'{}');
});
test('disk matches a historical state: retain future as redo, never overwrite externally changed text',()=>{
 const d=doc('{}');d.setText('{"a":1}');d.setText('{"a":2}');const record=encodeHistory(d),disk=doc('{"a":1}');assert(restoreHistory(disk,record));disk.undo();assert.equal(disk.text,'{}');disk.redo();disk.redo();assert.equal(disk.text,'{"a":2}');
 const external=doc('{"external":true}');assert.equal(restoreHistory(external,record),false);assert.equal(external.text,'{"external":true}');assert.deepEqual(external.undoStack,[]);assert.equal(restoreHistory(external,{...record,changes:[[3,9,'']]}),false);
});
test('durable store is reused by a new manager, writes are ordered and quota errors surfaced',async()=>{
 const rows=new Map(),store={get:async k=>structuredClone(rows.get(k)),put:async(k,v)=>rows.set(k,structuredClone(v))},a=new DocumentHistory(store),d=doc('{}');d.setText('{"a":1}');await a.flush(d);
 const b=new DocumentHistory(store),r=doc(d.text);assert(await b.attach(r));r.undo();assert.equal(r.text,'{}');await b.flush(r);const third=doc('{}');assert(await new DocumentHistory(store).attach(third));third.redo();assert.equal(third.text,d.text);
 let errors=0;await new DocumentHistory({put:async()=>{throw Error('quota');}},{error:()=>errors++}).flush(d);assert.equal(errors,1);
});
test('edits while loading retain the older undo prefix; external branches are archived',async()=>{
 const original=doc('{}');original.setText('{"a":1}');const record=encodeHistory(original),writes=[];let release;
 const manager=new DocumentHistory({get:()=>new Promise(resolve=>release=resolve),put:async(k,v)=>writes.push([k,v])});
 const current=doc(original.text),loading=manager.attach(current);current.setText('{"a":2}');release(record);await loading;current.undo();current.undo();assert.equal(current.text,'{}');await manager.flush(current);
 const external=doc('{"external":1}'),other=new DocumentHistory({get:async()=>record,put:async(k,v)=>writes.push([k,v])});await other.attach(external);assert(external.historyConflict);assert(writes.some(([key,value])=>key.includes('::branch::')&&value===record));
});
