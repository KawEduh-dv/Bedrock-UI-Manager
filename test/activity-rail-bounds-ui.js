import {launchTestApp} from './launch-test-app.js';
import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-rail-bounds-')),app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}}),report=[];
try{
 const page=await app.firstWindow();await page.waitForFunction(()=>window.studioTest?.ready,null,{timeout:120000});await app.show();
 for(const mode of ['normal-json','collapsed','preview','json','inspector']){
  await page.evaluate(mode=>{const t=window.studioTest;t.settings.set('motion','off');t.workspace.state.hidden={};t.workspace.state.maximized=null;t.workspace.apply();if(mode==='normal-json')document.getElementById('code').click();else if(mode==='collapsed')t.workspace.toggleSidebars();else t.workspace.maximize(mode);},mode);
  await page.waitForTimeout(180);
  const bounds=await page.evaluate(()=>{const rail=document.querySelector('.studio-activity-rail').getBoundingClientRect(),work=document.querySelector('.work').getBoundingClientRect(),right=document.querySelector('.right').getBoundingClientRect();return{railRight:rail.right,workLeft:work.left,workVisible:work.width>0,inspectorLeft:right.left,inspectorVisible:right.width>0};});report.push({mode,...bounds});if(mode==='normal-json'||mode==='json'){const editor=await page.locator('#editor').boundingBox();assert(editor&&editor.width>150&&editor.height>100,'JSON editor must occupy the available work area');assert.equal(await page.locator('#viewport').isVisible(),false);if(mode==='json')await page.screenshot({path:process.env.STUDIO_JSON_SCREENSHOT||'artifacts/v08-json-only-fixed.png'});}
 }
 await fs.writeFile(process.env.STUDIO_RAIL_REPORT||'artifacts/v08-rail-bounds.json',JSON.stringify(report,null,2));
 await page.screenshot({path:process.env.STUDIO_RAIL_SCREENSHOT||'artifacts/v08-rail-bounds.png'});
 for(const row of report){if(row.workVisible)assert(row.workLeft>=row.railRight,JSON.stringify(row));if(row.inspectorVisible)assert(row.inspectorLeft>=row.railRight,JSON.stringify(row));}
 console.log('PASS activity rail reserves its own space with collapsed sidebars and preview/JSON/Inspector maximized; no work surface is hidden underneath it.');
}finally{await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
