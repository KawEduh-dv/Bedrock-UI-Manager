import test from 'node:test';import assert from 'node:assert/strict';import {completionSeparators} from '../src/completion-separators.js';
test('completion separators distinguish missing commas from braces, existing commas and punctuation in comments/strings',()=>{
 for(const prev of ['[1,1,1]','"quoted, text"','true','{}','15']){const text='{"a":'+prev+' /* , */ ""}';assert.equal(completionSeparators(text,{keyStart:text.lastIndexOf('""')}).before,5+prev.length);}
 for(const text of ['{"a":0, ""}','{ ""}'])assert.equal(completionSeparators(text,{keyStart:text.indexOf('""')}).before,null);
 const text='{"color": /* "fake": , */ "size":[1,1]}',pos=text.indexOf('/*');assert.equal(completionSeparators(text,{valueEnd:pos}).after,pos);assert.equal(completionSeparators('{"x":0, "y":1}',{valueEnd:6}).after,null);
});
