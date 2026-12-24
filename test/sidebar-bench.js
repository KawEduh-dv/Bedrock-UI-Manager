import {testResults} from './environment.js';
import {_electron} from 'playwright';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'bui-sidebar-')),env={...process.env,STUDIO_TEST:'1'};delete env.ELECTRON_RUN_AS_NODE;
const app=await _electron.launch({executablePath:process.env.STUDIO_EXECUTABLE,args:[...(process.env.STUDIO_EXECUTABLE?[]:['.']),'--user-data-dir='+temp],env});
try{
 const p=await app.firstWindow();await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].show());await p.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
 await p.evaluate(async()=>{const t=window.studioTest,f=t.assets.files.find(f=>f.relative==='ui/inventory_screen.json');t.addDocument(await window.studio.read(f.path));Object.assign(t.inventoryWorkbench.state(),{mode:"recipe",category:"construct"});t.inventoryWorkbench.apply();await t.setInGame(true);});await p.waitForTimeout(1500);
 const cdp=await p.context().newCDPSession(p);await cdp.send('Profiler.enable');await cdp.send('Profiler.start');
 const rows=[];for(let i=0;i<20;i++)rows.push(await p.evaluate(i=>{const t=window.studioTest,s=t.performanceStats,n=t.getScene().items.find(n=>n.runtimeName===['equipment','items','nature','search','construction'][i%5]+'_tab_toggle');if(!n)throw Error('Tab missing');const before=s.misses,start=performance.now();t.activateControl(n);return{ms:performance.now()-start,layouts:s.misses-before,passes:t.getScene().passes,overrides:Object.keys(t.simulator.values).length,controls:t.getScene().items.length,bindingsMs:s.bindingsMs,heap:performance.memory?.usedJSHeapSize};},i));
 const {profile}=await cdp.send('Profiler.stop');await fs.mkdir(testResults+'critical',{recursive:true});const name=process.argv[2]||'sidebar';await fs.writeFile(testResults+'critical/'+name+'.cpuprofile',JSON.stringify(profile));await fs.writeFile(testResults+'critical/'+name+'.json',JSON.stringify(rows,null,2));
 const hits=new Map();for(const id of profile.samples||[])hits.set(id,(hits.get(id)||0)+1);console.log(JSON.stringify({rows,hot:profile.nodes.map(n=>({fn:n.callFrame.functionName,url:n.callFrame.url,line:n.callFrame.lineNumber,hits:hits.get(n.id)||0})).sort((a,b)=>b.hits-a.hits).slice(0,12)},null,2));
}finally{await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy()));await app.close();await fs.rm(temp,{recursive:true,force:true,maxRetries:5});}
