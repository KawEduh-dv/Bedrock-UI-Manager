const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{zipSync,strToU8}=require('fflate');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts/rust-migration');
const work=fs.mkdtempSync(path.join(out,'regressions-')),data=path.join(work,'profile'),pack=path.join(work,'pack');fs.mkdirSync(path.join(pack,'ui'),{recursive:true});
const executable=process.argv[2]==='--release'?path.join(process.env.LOCALAPPDATA,'CodexDev/rust/target-bedrock-ui/release/bedrock-ui-manager-rust.exe'):path.join(process.env.LOCALAPPDATA,'CodexDev/rust/target-bedrock-ui/debug/bedrock-ui-manager-rust.exe');
const binaryDir=fs.mkdtempSync(path.join(os.tmpdir(),'bedrock-regression-bin-'));const binary=path.join(binaryDir,'regression.exe');fs.copyFileSync(executable,binary);fs.copyFileSync(path.join(path.dirname(executable),'WebView2Loader.dll'),path.join(binaryDir,'WebView2Loader.dll'));
const text=version=>JSON.stringify({namespace:'history',main:{type:'label',text:'Versão '+version,size:[120,30]}},null,2);
const file=path.join(pack,'ui/history.json');fs.writeFileSync(file,text('B'));fs.writeFileSync(file+'.bak',text('A'));
fs.writeFileSync(path.join(pack,'manifest.json'),JSON.stringify({format_version:2,header:{name:'Regressão',uuid:'5384c60b-7133-4100-9d5f-540dd934ba75',version:[1,0,0]},modules:[{type:'resources',uuid:'3156b20e-c2ac-4c5e-a70a-c919dbff97f9',version:[1,0,0]}]}));
let seed=123;const random=Uint8Array.from({length:768*1024},()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed&255;});
const bytes=Buffer.from(zipSync({'wrapper/resource_pack/ui/vanilla_test.json':strToU8('{"namespace":"vanilla_regression","main":{"type":"panel","size":[100,100]}}'),'wrapper/resource_pack/textures/ui/icon.png':fs.readFileSync(path.join(root,'rust-app/frontend/branding/icon-32.png')),'wrapper/resource_pack/textures/test.bin':random}));
let forbidden=false,nextPreview=false;const streams=new Set();const server=http.createServer((req,res)=>{
 if(req.url==='/releases'){if(forbidden){res.writeHead(403);res.end();return;}const assets=[{name:'samples-full.zip',browser_download_url:`http://127.0.0.1:${server.address().port}/samples.zip`,size:bytes.length}];const versions=[{tag_name:'v1.26.60.5',prerelease:false,assets},{tag_name:'v1.26.70.9-preview',prerelease:true,assets},{tag_name:'v1.26.70.10-preview',prerelease:true,assets}];if(nextPreview)versions.push({tag_name:'v1.26.70.11-preview',prerelease:true,assets});res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(versions));return;}
 res.writeHead(200,{'Content-Length':bytes.length});let at=0;const timer=setInterval(()=>{if(at>=bytes.length){clearInterval(timer);streams.delete(timer);res.end();}else{res.write(bytes.subarray(at,at+2048));at+=2048;}},10);streams.add(timer);res.on('close',()=>{clearInterval(timer);streams.delete(timer);});
});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let child,browser,page,debugPort;const errors=[],passed=[];
async function waitForLibrary(action,predicate){
 const deadline=Date.now()+30000;
 do {
  const value=await page.evaluate(action=>window.studio.vanillaLibrary({action}),action);
  if(predicate(value))return value;
  await sleep(120);
 }while(Date.now()<deadline);
 throw Error('Biblioteca Vanilla não chegou ao estado esperado: '+action);
}
async function connect(){let endpoint;for(let i=0;i<400;i++){try{endpoint=(await(await fetch(`http://127.0.0.1:${debugPort}/json/version`)).json()).webSocketDebuggerUrl;if(endpoint)break;}catch{}await sleep(100);}if(!endpoint)throw Error('CDP indisponível');browser=await chromium.connectOverCDP(endpoint);const context=browser.contexts()[0];page=context.pages()[0]||await context.waitForEvent('page');page.on('pageerror',e=>errors.push(e.message));await page.waitForFunction(()=>window.studioTest?.ready,null,{timeout:90000});}
async function launch(){debugPort=await new Promise(resolve=>{const server=require('node:net').createServer();server.listen(0,'127.0.0.1',()=>{const port=server.address().port;server.close(()=>resolve(port));});});child=cp.spawn(binary,[file],{env:{...process.env,BUI_RUST_DATA:data,BUI_RUST_TEST:'1',BUI_RUST_TEST_PORT:String(debugPort),BUI_RUST_TEST_ROOT:pack,BUI_VANILLA_RELEASES_URL:`http://127.0.0.1:${server.address().port}/releases`},windowsHide:true,stdio:'ignore'});await connect();await page.waitForFunction(()=>window.studioTest.getDocument().path?.endsWith('history.json'));await page.bringToFront();const dismiss=page.getByRole('button',{name:'Agora não',exact:true});if(await dismiss.isVisible())await dismiss.click();}
async function stop(){if(browser)await browser.close().catch(()=>{});if(child)cp.spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true});await sleep(300);}
async function undo(expected){await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.press('Control+z');await page.waitForFunction(expected=>window.studioTest.getDocument().text===expected,expected);}
async function redo(expected){await page.keyboard.press('Control+y');await page.waitForFunction(expected=>window.studioTest.getDocument().text===expected,expected);}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));try{
 await launch();assert.equal(await page.evaluate(()=>window.studioTest.getDocument().undoStack.length),1);await undo(text('A'));assert.equal(fs.readFileSync(file,'utf8'),text('B'));await redo(text('B'));passed.push('legacy .bak through real Ctrl+Z / Ctrl+Y');
 await page.evaluate(value=>{const doc=window.studioTest.getDocument();doc.setText(value);window.studioTest.render();},text('C'));await page.keyboard.press('Control+s');await page.waitForFunction(()=>!window.studioTest.getDocument().dirty);assert.equal(fs.readFileSync(file,'utf8'),text('C'));await stop();await launch();await undo(text('B'));await undo(text('A'));await redo(text('B'));await redo(text('C'));passed.push('persistent saved history after process restart');
 await page.evaluate(()=>document.getElementById('resources').click());await page.getByRole('button',{name:'Biblioteca Vanilla · GitHub / ZIP / pasta',exact:true}).click();
 forbidden=true;await page.locator('#install-vanilla-auto').click();await waitForLibrary('status',row=>row.phase==='failed');await page.waitForFunction(()=>!document.querySelector('#install-vanilla-auto').disabled);passed.push('HTTP failure clears preparation and enables retry');forbidden=false;
 await page.locator('#install-vanilla-auto').click();await waitForLibrary('status',row=>row.phase==='download');
 await page.waitForFunction(()=>document.getElementById('studio-vanilla-progress-detail')?.textContent.includes('MiB')&&document.getElementById('studio-vanilla-progress-detail')?.textContent.includes('Origem:'));
 const started=performance.now();await page.getByRole('button',{name:'Cancelar importação',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('#install-vanilla-auto').disabled);assert(performance.now()-started<2500);assert.equal((await page.evaluate(()=>window.studio.vanillaLibrary({action:'status'}))).phase,'cancelled');assert.equal((await page.evaluate(()=>window.studio.vanillaLibrary({action:'list'}))).libraries.length,0);passed.push('cancel button during streaming download');
 await page.locator('#install-vanilla-auto').click();
 await waitForLibrary('status',row=>row.phase==='download');
 await page.locator('.vanilla-library-dialog').evaluate(dialog=>dialog.close());
 await waitForLibrary('status',row=>row.phase==='completed');
 assert.equal((await page.evaluate(()=>window.studio.vanillaLibrary({action:'list'}))).active,null);
 await page.getByRole('button',{name:'Biblioteca Vanilla · GitHub / ZIP / pasta',exact:true}).click();
 await page.waitForFunction(()=>window.studioTest.assets.files.some(file=>file.relative==='ui/vanilla_test.json'),null,{timeout:30000});
 const library=await page.evaluate(()=>window.studio.vanillaLibrary({action:'list'}));
 assert(library.active);
 assert.equal(library.active,library.state.id);
 const activeLibrary=library.libraries.find(row=>row.id===library.active);
 assert.deepEqual([activeLibrary.ui,activeLibrary.textures,activeLibrary.uiTextures],[1,1,1]);
 assert(activeLibrary.bytes>=random.length);
 await page.waitForFunction(()=>!document.querySelector('#install-vanilla-auto').disabled);
 const chips=await page.locator('.vanilla-library-stats span').allTextContents();
 assert.deepEqual(chips,['1 UIs','1 Texturas','1 Texturas UI',(activeLibrary.bytes/1048576).toFixed(1)+' MiB']);
 passed.push('closing the vanilla panel during an official download keeps the job and activates it on reopen with valid counts');
 await page.getByLabel('Canal oficial').selectOption('preview');
 await page.getByRole('button',{name:'Verificar atualizações',exact:true}).click();
 await page.getByRole('status').filter({hasText:'v1.26.70.10-preview'}).waitFor();
 await page.locator('#install-vanilla-auto').click();
 await waitForLibrary('list',result=>result.libraries.some(row=>row.id===result.active && row.official?.tag==='v1.26.70.10-preview'));
 passed.push('selecting Preview checks and downloads the latest numeric Preview tag');
 await page.screenshot({path:path.join(out,'vanilla-regression-success.png')});
 await page.getByRole('dialog').last().evaluate(d=>d.close());await page.locator('#resource-dialog').evaluate(d=>d.close());
 nextPreview=true;
 await page.evaluate(async()=>{
  const api=window.studio;
  await api.vanillaLibrary({action:'releases',refresh:true});
  const messages=[];
  window.__vanillaUpdateMessages=messages;
  api.checkVanillaOnStartup(()=>{},message=>messages.push(message));
 });
 await page.waitForFunction(()=>window.__vanillaUpdateMessages.some(message=>message.includes('atualizada: v1.26.70.11-preview'))).catch(async error=>{
  throw Error(error.message+' · '+JSON.stringify(await page.evaluate(async()=>({notifications:window.__vanillaUpdateMessages,info:await window.studio.vanillaLibrary({action:'check-updates'})}))));
 });
 const notifications=await page.evaluate(()=>window.__vanillaUpdateMessages);
 assert(notifications.some(message=>message.includes('disponível: v1.26.70.11-preview')));
 const upgraded=await page.evaluate(()=>window.studio.vanillaLibrary({action:'list'}));
 assert.equal(upgraded.libraries.find(row=>row.id===upgraded.active).official.tag,'v1.26.70.11-preview');
 passed.push('startup updater notifies and activates a newer Preview outside the library panel');
 const alignment=await page.evaluate(()=>{
  return ['studio-menu-panel','problem-row','canvas-context'].map(className=>{
   const area=document.createElement('div'),button=document.createElement('button'),select=document.createElement('select');
   area.className=className;area.append(button,select);document.body.append(area);
   const values=[getComputedStyle(button).textAlign,getComputedStyle(button).justifyContent,getComputedStyle(select).textAlignLast];
   area.remove();
   return values;
  });
 });
 for(const [textAlign,justify,lastLine] of alignment){
  assert.equal(textAlign,'start');
  assert.match(justify,/^(?:(?:flex|flow)-)?start$/);
  assert.equal(lastLine,'start');
 }
 passed.push('tool menus, diagnostic rows and dropdown text follow the left reading edge');
 // Exercise runtime dragging with mappings, axes, nested children and JSON immutability.
 const draggable=(axis,properties={})=>JSON.stringify({namespace:'drag_fixture',main:{type:'panel',size:[400,250],controls:[{drag:{type:'input_panel',size:[100,60],offset:[-80,-40],draggable:axis,button_mappings:[{from_button_id:'button.menu_select',to_button_id:'button.menu_select',mapping_type:'pressed'}],controls:[{label:{type:'label',text:'Arrastar',size:[70,20]}}],...properties}}]}});
 for(const axis of ['horizontal','vertical','both']){
   await page.evaluate(async json=>{window.studioTest.addDocument({name:'drag.json',text:json});window.studioTest.render();await window.studioTest.setInGame(true);},draggable(axis));
   const before=await page.evaluate(()=>{const s=window.studioTest;const n=s.getScene().items.find(n=>n.name==='drag');return{x:n.x,y:n.y,key:n.key,client:s.getPreview().coordinates().toClient({x:n.x+n.w/2,y:n.y+n.h/2}),text:s.getDocument().text};});
   await page.mouse.move(before.client.x,before.client.y);await page.mouse.down();await page.mouse.move(before.client.x+45,before.client.y+30,{steps:8});await page.mouse.up();await sleep(100);
   const after=await page.evaluate(key=>{const s=window.studioTest,n=s.getScene().items.find(n=>n.key===key);return{x:n.x,y:n.y,text:s.getDocument().text};},before.key);
   assert.equal(after.text,before.text);if(axis==='vertical')assert.equal(after.x,before.x);else assert(after.x>before.x+1);if(axis==='horizontal')assert.equal(after.y,before.y);else assert(after.y>before.y+1);
   await page.evaluate(()=>window.studioTest.setInGame(false));passed.push('ingame draggable '+axis);
 }
 for(const properties of [{button_mappings:[]},{enabled:false},{type:'panel'}]){
   await page.evaluate(async json=>{window.studioTest.addDocument({name:'blocked-drag.json',text:json});window.studioTest.render();await window.studioTest.setInGame(true);},draggable('both',properties));
   const before=await page.evaluate(()=>{const s=window.studioTest,n=s.getScene().items.find(n=>n.name==='drag');return{x:n.x,y:n.y,key:n.key,client:s.getPreview().coordinates().toClient({x:n.x+n.w/2,y:n.y+n.h/2}),text:s.getDocument().text};});
   await page.mouse.move(before.client.x,before.client.y);await page.mouse.down();await page.mouse.move(before.client.x+45,before.client.y+30,{steps:4});await page.mouse.up();await sleep(50);
   const after=await page.evaluate(key=>{const s=window.studioTest,n=s.getScene().items.find(n=>n.key===key);return{x:n.x,y:n.y,text:s.getDocument().text};},before.key);assert.equal(after.x,before.x);assert.equal(after.y,before.y);assert.equal(after.text,before.text);await page.evaluate(()=>window.studioTest.setInGame(false));
 }
 passed.push('ingame rejects missing mappings disabled and non-input controls');
 // Reset is only exercised against this disposable profile.
 await page.evaluate(()=>{for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();const d=window.studioTest.getDocument();d.setText(d.text+' ');window.studioTest.render();window.studioTest.settings.open();});
 await page.getByRole('button',{name:'Restaurar aplicativo e reiniciar',exact:true}).click();assert(await page.locator('#studio-reset-apply').isDisabled());await page.getByLabel('Confirmação de restauração',{exact:true}).fill('REINICIAR');await page.locator('#studio-reset-apply').click();await page.getByRole('status').filter({hasText:'Salve ou feche'}).waitFor({timeout:5000});passed.push('factory reset refuses unsaved documents');
 await page.locator('#studio-reset-confirmation').getByRole('button',{name:'Cancelar',exact:true}).click();
 await page.evaluate(()=>{const d=window.studioTest.getDocument();d.saved=d.text;window.studioTest.render();});
 // Persisted projects and a copy under imports must survive an actual restart.
 fs.mkdirSync(path.join(data,'imports/preserved/ui'),{recursive:true});fs.writeFileSync(path.join(data,'imports/preserved/ui/project.json'),'{"namespace":"preserved"}');
 await page.getByRole('button',{name:'Restaurar aplicativo e reiniciar',exact:true}).click();await page.getByLabel('Confirmação de restauração',{exact:true}).fill('REINICIAR');await page.locator('#studio-reset-apply').click();
 await page.waitForEvent('close',{timeout:15000}).catch(()=>{});if(browser)await browser.close().catch(()=>{});await sleep(1000);await connect();
 assert(!fs.existsSync(path.join(data,'vanilla')));assert.equal(fs.readFileSync(file,'utf8'),text('C'));assert(fs.existsSync(file+'.bak'));assert.equal(fs.readFileSync(path.join(data,'imports/preserved/ui/project.json'),'utf8'),'{"namespace":"preserved"}');assert(fs.existsSync(path.join(data,'last-reset.json')));passed.push('factory reset restart preserves project and imported JSON files');
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'regression-result.json'),JSON.stringify({work,passed,errors},null,2));console.log(JSON.stringify({passed,errors}));
 }catch(error){if(page&&!page.isClosed()){await page.screenshot({path:path.join(out,'regression-failure.png')}).catch(()=>{});fs.writeFileSync(path.join(out,'regression-failure.json'),JSON.stringify({error:error.stack,passed,errors,body:await page.locator('body').innerText().catch(()=>''),doc:await page.evaluate(()=>({name:window.studioTest?.getDocument()?.name,undo:window.studioTest?.getDocument()?.undoStack?.length})).catch(()=>null)},null,2));}throw error;}
 finally{await stop();const receipt=path.join(data,'last-reset.json');if(fs.existsSync(receipt)){const reset=JSON.parse(fs.readFileSync(receipt,'utf8'));if(Number.isInteger(reset.pid))cp.spawnSync('taskkill',['/PID',String(reset.pid),'/T','/F'],{stdio:'ignore',windowsHide:true});}const quoted=fs.realpathSync(binary).replaceAll("'","''");const result=cp.spawnSync('powershell.exe',['-NoProfile','-Command',`Get-CimInstance Win32_Process | Where-Object {$_.ExecutablePath -eq '${quoted}'} | Select-Object -ExpandProperty ProcessId`],{encoding:'utf8',windowsHide:true});for(const pid of result.stdout.trim().split(/\s+/).filter(s=>/^\d+$/.test(s)))cp.spawnSync('taskkill',['/PID',pid,'/T','/F'],{stdio:'ignore',windowsHide:true});for(const timer of streams)clearInterval(timer);server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
