import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import {createHash} from 'node:crypto';import {Document,Registry} from '../src/model.js';import {validate} from '../src/validation.js';import {packPath,skipUnlessPack} from './environment.js';
test('real edited inventory reports shared animation start/reset/end triggers without changing source or declaring native incompatibility',{skip:skipUnlessPack('OreUI_API_RP/ui/inventory_screen.json')},async()=>{const file=packPath('OreUI_API_RP/ui/inventory_screen.json'),before=await fs.readFile(file),doc=new Document({text:before.toString()}),registry=new Registry();registry.set([doc.data]);const warnings=validate(doc,registry).filter(r=>r.code==='animation.events.same-trigger');assert(warnings.length>0);assert(warnings.some(r=>r.path[0]==='recipe_book_anim_offset'));for(const warning of warnings){assert.equal(warning.severity,'warning');assert.equal(doc.text.slice(warning.offset,warning.offset+1),'"');assert(warning.recommendation.includes('não comprova falha nativa'));}assert.equal(createHash('sha256').update(await fs.readFile(file)).digest('hex'),createHash('sha256').update(before).digest('hex'));assert.equal(doc.text,before.toString());});
test('animation sharing start, reset and end event is reported at the event without touching the source',()=>{
 const anim=(play,reset,end)=>({anim_type:'offset',from:[0,0],to:[10,0],duration:0.2,play_event:play,reset_event:reset,end_event:end});
 const text=JSON.stringify({namespace:'fixture',shared_anim:anim('fixture.toggle','fixture.toggle','fixture.toggle'),split_anim:anim('fixture.open','fixture.close','fixture.done'),partial_anim:anim('fixture.open','fixture.open','fixture.done')},null,2);
 const doc=new Document({text}),registry=new Registry();registry.set([doc.data]);
 const warnings=validate(doc,registry).filter(r=>r.code==='animation.events.same-trigger');
 assert.deepEqual(warnings.map(r=>r.path),[['shared_anim','end_event']]);
 assert.equal(warnings[0].severity,'warning');
 assert.equal(text.slice(warnings[0].offset,warnings[0].offset+'"fixture.toggle"'.length),'"fixture.toggle"');
 assert(warnings[0].recommendation.includes('não comprova falha nativa'));
 assert.equal(doc.text,text);
});
