import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-numeric-scrub-'));
const app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const page=await app.firstWindow(),errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});
 await page.evaluate(()=>{const t=window.studioTest;t.addDocument({name:'numeric-scrub.json',text:JSON.stringify({namespace:'scrub',main:{type:'panel',size:[320,180],controls:[{target:{type:'panel',size:[80,40],offset:[0,0],$opacity:.5}}]}})});t.selectItem(t.getScene().items.find(n=>n.runtimeName==='target'));});
 await page.evaluate(()=>{document.querySelectorAll('#inspector details').forEach(details=>details.open=true);window.scrubEvents=[];for(const type of ['pointerdown','pointermove','pointerup'])document.getElementById('inspector').addEventListener(type,e=>window.scrubEvents.push([type,e.target.tagName,e.target.getAttribute('aria-label'),e.clientX]),true);});const input=page.locator('#inspector input[type="number"]:visible:enabled').first();await input.waitFor();await input.scrollIntoViewIfNeeded();const before=Number(await input.inputValue());const rect=await input.boundingBox();await page.mouse.move(rect.x+rect.width*.55,rect.y+rect.height/2);await page.mouse.down();await page.mouse.move(rect.x+rect.width*.55+24,rect.y+rect.height/2,{steps:6});await page.mouse.up();
 const after=Number(await input.inputValue());assert.notEqual(after,before,'Horizontal drag adjusts the numeric field; '+JSON.stringify(await page.evaluate(()=>({text:window.studioTest.getDocument().text,nums:[...document.querySelectorAll('#inspector input[type=number]')].map(i=>[i.getAttribute('aria-label'),i.value,i.getBoundingClientRect().toJSON()]),inspector:document.getElementById('inspector').getBoundingClientRect().toJSON(),events:window.scrubEvents}))));assert.equal(await page.evaluate(()=>window.studioTest.getDocument().dirty),true);await page.locator('#undo').click();assert.equal(Number(await input.inputValue()),before,'Undo restores the previous numeric value');
 await input.click();assert.equal(await input.evaluate(e=>document.activeElement===e),true,'A normal click still focuses the field for typing');assert.deepEqual(errors,[]);
 console.log('PASS Inspector numeric scrub: horizontal drag changes the value, pointer stop commits once, Undo restores, normal click still focuses input.');
}finally{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
