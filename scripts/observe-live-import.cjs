const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts/rust-migration/live-import');fs.mkdirSync(out,{recursive:true});
const exe=process.argv[2]||path.join(process.env.LOCALAPPDATA,'CodexDev/rust/target-bedrock-ui/release/bedrock-ui-manager-rust.exe');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bui-live-import-')),port=await new Promise(resolve=>{const s=require('node:net').createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
 const originalSources=path.join(process.env.APPDATA,'bedrock-ui-manager-rust/resource-sources.json');
 if(fs.existsSync(originalSources))fs.copyFileSync(originalSources,path.join(profile,'resource-sources.json'));
 const libraries=path.join(process.env.APPDATA,'bedrock-ui-manager-rust/vanilla/libraries.json');
 if(fs.existsSync(libraries)){fs.mkdirSync(path.join(profile,'vanilla'),{recursive:true});fs.copyFileSync(libraries,path.join(profile,'vanilla/libraries.json'));}
 const child=cp.spawn(exe,[],{env:{...process.env,BUI_RUST_DATA:profile,BUI_RUST_TEST:'1',BUI_RUST_TEST_PORT:String(port),BUI_RUST_TEST_ROOT:profile},windowsHide:true,stdio:'ignore'});
 let browser,page;const errors=[];
 try{
  let endpoint;for(let i=0;i<200&&!endpoint;i++){try{endpoint=(await(await fetch('http://127.0.0.1:'+port+'/json/version')).json()).webSocketDebuggerUrl;}catch{}if(!endpoint)await sleep(150);}
  if(!endpoint)throw Error('CDP was not exposed by the app');
  browser=await chromium.connectOverCDP(endpoint);page=browser.contexts()[0].pages()[0];page.on('pageerror',e=>errors.push(e.message));
  await page.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
  const missing=page.getByRole('button',{name:'Agora não',exact:true});if(await missing.isVisible())await missing.click();
  await page.locator('#studio-form-capture').evaluate(button=>button.click());
  const dialog=page.getByRole('dialog',{name:'Importar menu aberto do Minecraft',exact:true});await dialog.waitFor();
  await page.waitForFunction(()=>{const screen=document.querySelector('[aria-label="Menu aberto no jogo"]');return screen&&!screen.disabled&&screen.options.length>1;},null,{timeout:30000});
  const before=await dialog.evaluate(d=>({text:d.innerText,details:[...d.querySelectorAll('details')].map(e=>({summary:e.querySelector('summary')?.textContent,open:e.open})),screenOptions:d.querySelector('[aria-label="Menu aberto no jogo"]')?.options.length}));
  const windows=await page.evaluate(()=>window.studio.minecraftWindowSizes());
  await page.screenshot({path:path.join(out,'live-start-screen-importer.png')});
  await dialog.getByText('Localizar arquivo pelo mundo e pelo menu',{exact:true}).locator('..').screenshot({path:path.join(out,'importer-catalog-public.png')});
  const result={observedAt:new Date().toISOString(),executable:exe,profile,windows,errors,before,automaticDocument:await page.evaluate(()=>window.studioTest.getDocument()?.path||null)};
  fs.writeFileSync(path.join(out,'observation.json'),JSON.stringify(result,null,2));
  await dialog.getByLabel('Filtrar telas JSON UI',{exact:true}).fill('start_screen');
  await dialog.getByLabel('Menu aberto no jogo',{exact:true}).selectOption('ui/start_screen.json');
  const open=dialog.getByRole('button',{name:'Abrir arquivo selecionado',exact:true});
  await open.waitFor();await page.waitForFunction(()=>!document.querySelector('dialog[open] button[disabled]')||[...document.querySelectorAll('dialog[open] button')].some(b=>b.textContent==='Abrir arquivo selecionado'&&!b.disabled),null,{timeout:15000});
  await open.click();await dialog.waitFor({state:'hidden',timeout:30000});
  await page.waitForFunction(()=>window.studioTest.getDocument()?.path?.endsWith('start_screen.json'),null,{timeout:30000});
  result.manualOpen=await page.evaluate(()=>({path:window.studioTest.getDocument()?.path,root:document.getElementById('root')?.value,items:window.studioTest.getScene()?.items?.length}));
  await page.screenshot({path:path.join(out,'live-start-screen-preview.png')});
  await page.evaluate(()=>document.getElementById('resources').click());
  await page.getByRole('button',{name:'Biblioteca Vanilla · GitHub / ZIP / pasta',exact:true}).click();
  await page.waitForFunction(()=>[...document.querySelectorAll('.vanilla-library-stats')].some(el=>el.textContent.includes('206')));
  result.libraryStats=await page.locator('.vanilla-library-stats').last().innerText();
  await page.screenshot({path:path.join(out,'repaired-vanilla-library.png')});
  await page.locator('dialog[open]').last().screenshot({path:path.join(out,'vanilla-library-public.png')});
  fs.writeFileSync(path.join(out,'observation.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify({windows,errors,screenOptions:before.screenOptions,automaticDocument:result.automaticDocument,status:before.text.slice(0,1700)}));
 }catch(error){if(page)await page.screenshot({path:path.join(out,'live-import-failure.png')}).catch(()=>{});throw error;}
 finally{if(browser)await browser.close();cp.spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true});}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
