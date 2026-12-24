import {runCommand,leaveHome,openTreeFile,confirmExport} from './ui-commands.js';
import {testResults} from './environment.js';
import {launchWebBrowser,serveBuild} from './environment.js';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {zipSync,strToU8,unzipSync,strFromU8} from 'fflate';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'bui-web-test-'));
const fixture=path.join(temp,'test-pack.mcpack');
const document={namespace:'web_test',main:{type:'panel',size:[240,140],controls:[{label:{type:'label',text:'Antes',size:[100,20]}}]}};
// Manifest de resource pack de verdade: a exportação recusa manifest sem módulo resources (LAC-05).
const manifest={format_version:2,header:{name:'Test pack',uuid:'5d1f3a52-8c0e-4b7a-9f2d-1e6c4a8b3d70',version:[1,0,0],min_engine_version:[1,21,0]},modules:[{type:'resources',uuid:'a3c9e7b1-2f46-4d85-b0e9-7c1d5f2a6e38',version:[1,0,0]}]};
const original=zipSync({'pack/manifest.json':strToU8(JSON.stringify(manifest)),'pack/ui/main.json':strToU8(JSON.stringify(document)),'pack/texts/pt_BR.lang':strToU8('test=Teste')});await fs.writeFile(fixture,original);
const web=await serveBuild(),browser=await launchWebBrowser();
try{
 const page=await browser.newPage({viewport:{width:1550,height:980},acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('bedrock-onboarding-v1',JSON.stringify({dismissed:true})));await page.goto(web.url);await page.waitForFunction(()=>window.studioTest?.ready);await leaveHome(page);
 assert.equal(await page.locator('.app-brand-icon').evaluate(img=>img.naturalWidth>0),true);
 assert.equal(await page.locator('#save-original').isVisible(),false);
 const chooser=page.waitForEvent('filechooser');await runCommand(page,'archive');await(await chooser).setFiles(fixture);
 await openTreeFile(page,'ui/main.json');
 await page.waitForFunction(()=>window.studioTest.getDocument().data.namespace==='web_test');await page.locator('dialog.operation-preview').waitFor({state:'hidden'});
 await page.evaluate(()=>{const t=window.studioTest;t.getDocument().edit(['main','controls',0,'label','text'],'Depois');t.render();});
 let event=page.waitForEvent('download');await page.locator('#save').click();let file=await(await event).path();assert.equal(JSON.parse(await fs.readFile(file,'utf8')).main.controls[0].label.text,'Depois');
 assert.deepEqual(await fs.readFile(fixture),Buffer.from(original));
 await runCommand(page,'resources');event=page.waitForEvent('download');await page.locator('#export-zip').click();await confirmExport(page);file=await(await event).path();const exported=unzipSync(await fs.readFile(file));assert.equal(JSON.parse(strFromU8(exported['ui/main.json'])).main.controls[0].label.text,'Depois');
 await page.locator('#close-resources').click();assert.deepEqual(errors,[]);
 await page.screenshot({path:testResults+'browser-ready.png'});
 console.log('PASS web: initial load, icon, MCPACK import, editing, JSON download, ZIP export, original integrity; no page errors');
}finally{await browser.close();await web.close();}
