import test from 'node:test';
import assert from 'node:assert/strict';
import {MainCodeEditor,sourceEditorState} from '../src/main-code-editor.js';

test('reopening CRLF documents maps cursor against raw source offsets',()=>{
 const document={text:'line\r\n'.repeat(300)};
 const state=sourceEditorState(document.text);
 const selected=state.update({selection:{anchor:state.doc.length}}).state;
 const editor={owner:document,states:new WeakMap([[document,selected]]),setState(s){this.state=s;this.states.set(this.owner,s);}};
 document.text='line\r\n'.repeat(250);
 MainCodeEditor.prototype.openDocument.call(editor,document);
 assert.equal(editor.state.doc.length,1500);
 assert.equal(editor.state.selection.main.head,1500);
 assert.equal(document.text,'line\r\n'.repeat(250));
});
