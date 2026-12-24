import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-timeline-scroll-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const p=await app.firstWindow();await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 const initial=await p.evaluate(()=>{const t=window.studioTest;t.settings.set('preload',false);t.addDocument({name:'many_tracks.json',text:JSON.stringify({namespace:'tracks',move:{anim_type:'offset',from:[0,0],to:[10,0],duration:1},main:{type:'panel',size:[300,200],controls:Array.from({length:32},(_,i)=>({['card_'+i]:{type:'panel',size:[20,20],offset:'@tracks.move'}}))}})});t.animationTools.open();document.body.classList.add('studio-tool-labels');const a=t.animationTools;return{count:a.tracks.size,height:a.viewport.clientHeight,total:a.viewport.scrollHeight};});
 assert.equal(initial.count,32);assert(initial.total>initial.height+500);
 await p.locator('.animation-track-scroll').hover();await p.mouse.wheel(0,650);await p.waitForTimeout(650);
 const scrolled=await p.evaluate(()=>{const a=window.studioTest.animationTools;return{top:a.viewport.scrollTop,first:a.tracksElement.querySelector('[data-track]')?.dataset.track};});assert(scrolled.top>200,JSON.stringify(scrolled));
 await p.waitForTimeout(700);assert.equal(await p.locator('.animation-track-scroll').evaluate(n=>n.scrollTop),scrolled.top);
 const result=await p.evaluate(()=>{const t=window.studioTest,a=t.animationTools;const node=t.getScene().items.find(n=>n.runtimeName==='card_20');t.selectItem(node);const selected=a.left.querySelector('select[aria-label="Controle da animação"]').value,track=a.newAnimation('alpha');const button=a.dock.querySelector('.animation-icon-action');return{selected,key:node.key,name:track.name,caption:getComputedStyle(button.querySelector('.studio-command-caption')).display,title:button.title,source:t.getDocument().data.card_20};});
 assert.equal(result.selected,result.key);assert.equal(result.name,'card_20_anim_alpha');assert.equal(result.caption,'none');assert(result.title);
 const nudge=await p.evaluate(()=>{const a=window.studioTest.animationTools,track=a.newAnimation('offset');a.scrub(0);const before=structuredClone(track.model.points[0].value);a.nudgePreview('ArrowRight');const after=structuredClone(track.model.points[0].value);a.scrub(.5);const count=track.model.points.length;a.nudgePreview('ArrowDown');a.inspectorTab='animation';a.renderInspector();return{before,after,count,finalCount:track.model.points.length,step:a.inspector.querySelector('input[aria-label="X"]').step};});
 assert.equal(nudge.after[0],nudge.before[0]+1);assert.equal(nudge.after[1],nudge.before[1]);assert.equal(nudge.finalCount,nudge.count+1);assert.equal(nudge.step,'1');
 
 const cleanup=await p.evaluate(()=>{const a=window.studioTest.animationTools,add=document.addEventListener,remove=document.removeEventListener,live=new Set();document.addEventListener=function(type,fn,...rest){if(type==='pointerdown')live.add(fn);return add.call(this,type,fn,...rest);};document.removeEventListener=function(type,fn,...rest){if(type==='pointerdown')live.delete(fn);return remove.call(this,type,fn,...rest);};try{for(let i=0;i<100;i++){a.menu({clientX:300,clientY:300},[['action',()=>{}]]);if(i%2)a.context.querySelector('button').click();else a.context.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));}return live.size;}finally{a.closeContext();document.addEventListener=add;document.removeEventListener=remove;}});assert.equal(cleanup,0);
 await p.evaluate(()=>window.studioTest.animationTools.viewport.scrollTop=0);await p.waitForTimeout(150);
 const groupId=await p.locator('.animation-track-group').first().getAttribute('data-track-group');
 await p.locator('.animation-track-collapse').first().click();assert.equal(await p.evaluate(id=>window.studioTest.animationTools.tracks.get(id).collapsed,groupId),true);
 const selector=await p.evaluate(id=>'[data-track-group="'+CSS.escape(id)+'"] .animation-track-collapse',groupId);
 await p.locator(selector).click();assert.equal(await p.locator(selector).getAttribute('aria-expanded'),'true');
 await p.screenshot({path:'artifacts/v08-animation-scroll-selection.png'});
 console.log(JSON.stringify({initial,scrolled,result}));console.log('PASS physical wheel scrolling stays stable; preview selection syncs target; new animation names carry target; transport stays icon-only.');
}finally{await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}

