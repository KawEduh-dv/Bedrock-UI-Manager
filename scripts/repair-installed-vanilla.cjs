const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
 assert(process.argv.includes('--repair-user-library'),'Pass --repair-user-library to operate on the installed library.');
 const exe=process.argv.find(x=>x.startsWith('--exe='))?.slice(6);assert(exe,'Pass --exe=<validated executable>');
 const data=path.join(process.env.APPDATA,'bedrock-ui-manager-rust'),settings=path.join(data,'resource-sources.json');
 const before=fs.readFileSync(settings),out=path.join(root,'artifacts/rust-migration/live-import','repair-'+Date.now());fs.mkdirSync(out,{recursive:true});
 fs.writeFileSync(path.join(out,'resource-sources.before.json'),before);
 const port=await new Promise(resolve=>{const s=require('node:net').createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
 const child=cp.spawn(exe,[],{env:{...process.env,BUI_RUST_DATA:data,BUI_RUST_TEST:'1',BUI_RUST_TEST_PORT:String(port),BUI_RUST_TEST_ROOT:data},windowsHide:true,stdio:'ignore'});
 let browser,page;
 try{
  let endpoint;for(let i=0;i<250&&!endpoint;i++){try{endpoint=(await(await fetch('http://127.0.0.1:'+port+'/json/version')).json()).webSocketDebuggerUrl;}catch{}if(!endpoint)await sleep(150);}
  assert(endpoint,'app must expose its test connection');
  browser=await chromium.connectOverCDP(endpoint);page=browser.contexts()[0].pages()[0];await page.waitForFunction(()=>window.studioTest?.ready,null,{timeout:60000});
  const initial=await page.evaluate(()=>window.studio.vanillaLibrary({action:'list'}));
  const job=await page.evaluate(()=>window.studio.vanillaLibrary({action:'repair'}));
  assert(job?.id,'repair job must have an ID');let state,last='',terminal=false;
  const deadline=Date.now()+10*60*1000;
  while(Date.now()<deadline){
   state=await page.evaluate(()=>window.studio.vanillaLibrary({action:'status'}));
   assert.equal(state.id,job.id,'do not observe or activate a different job');
   const phase=state.phase+':'+Math.floor((state.received||0)/(10*1024*1024));if(phase!==last){console.log(JSON.stringify({phase:state.phase,received:state.received,total:state.total}));last=phase;}
   if(['completed','failed','cancelled'].includes(state.phase)){terminal=true;break;}await sleep(1000);
  }
  assert(terminal,'repair job timed out; no activation performed');assert.equal(state.phase,'completed',state.error);
  const installed=state.metadata||await page.evaluate(id=>window.studio.vanillaLibrary({action:'metadata',id}),job.id);
  const installedRoot=installed.root;
  for(const file of ['ui/start_screen.json','ui/inventory_screen.json','ui/server_form.json','textures/ui/dialog_background_hollow_1.png'])assert(fs.existsSync(path.join(installedRoot,file)),'repaired library contains '+file);
  const parseErrors=[];
  const start=require('jsonc-parser').parse(fs.readFileSync(path.join(installedRoot,'ui/start_screen.json'),'utf8').replace(/^\uFEFF/,''),parseErrors,{allowTrailingComma:true});
  assert.equal(parseErrors.length,0,'downloaded start screen must parse as JSONC');
  assert(typeof start.namespace==='string','real layout has a namespace');
  assert.equal(JSON.parse(fs.readFileSync(settings,'utf8')).vanillaId,initial.active,'preserve a library changed while the repair ran');
  await page.evaluate(id=>window.studio.vanillaLibrary({action:'activate',id}),job.id);
  const active=JSON.parse(fs.readFileSync(settings,'utf8'));assert.equal(active.vanillaId,job.id);
  const report={completedAt:new Date().toISOString(),executable:exe,executableSha256:crypto.createHash('sha256').update(fs.readFileSync(exe)).digest('hex'),previousLibrary:initial.active,installed,activated:true,previousLibraryPreserved:fs.existsSync(JSON.parse(before).vanillaPath)};
  fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({report:path.join(out,'result.json'),active:active.vanillaId,ui:installed.ui,textures:installed.textures,tag:installed.official?.tag,previousLibraryPreserved:report.previousLibraryPreserved}));
 }catch(error){fs.writeFileSync(path.join(out,'failure.txt'),error.stack);throw error;}
 finally{if(browser)await browser.close();cp.spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true});}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
