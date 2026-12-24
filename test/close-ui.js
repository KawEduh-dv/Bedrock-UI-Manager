import { _electron } from 'playwright';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs/promises';
import path from 'node:path';
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-close-'));
try {
 for (const scenario of ['clean','cancel-save','save']) {
  const env={...process.env,STUDIO_TEST:'1'};delete env.ELECTRON_RUN_AS_NODE;
  const app=await _electron.launch({executablePath:process.env.STUDIO_EXECUTABLE,args:[...(process.env.STUDIO_EXECUTABLE?[]:['.']),'--user-data-dir='+path.join(temp,scenario)],env});
  try {
   const page=await app.firstWindow();await page.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
   const target=path.join(temp,scenario+'.json');
   await app.evaluate(({dialog},{scenario,target})=>{dialog.showMessageBox=async()=>({response:0});dialog.showSaveDialog=async()=>scenario==='cancel-save'?{canceled:true}:{canceled:false,filePath:target};},{scenario,target});
   if(scenario!=='clean')await page.evaluate(()=>{const t=window.studioTest;t.getDocument().setText(t.getDocument().text+'\n');t.render();});
   if(scenario==='cancel-save') {
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].close());await page.waitForTimeout(250);assert(!page.isClosed());assert(await page.evaluate(()=>window.studioTest.getDocument().dirty));
    await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1});});
   }
   const closed=page.waitForEvent('close');await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].close()).catch(()=>{});await closed;
   if(scenario==='save')assert.match(await fs.readFile(target,'utf8'),/studio/);
   console.log('PASS native close',scenario);
  } finally {await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy())).catch(()=>{});await app.close().catch(()=>{});}
 }
} finally {await fs.rm(temp,{recursive:true,force:true,maxRetries:4,retryDelay:500});}
