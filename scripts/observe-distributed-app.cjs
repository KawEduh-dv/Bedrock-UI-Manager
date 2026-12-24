const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts/rust-migration');
(async()=>{
 const profile=path.join(out,'original-test-profile');fs.mkdirSync(profile,{recursive:true});
 const executable=path.join(out,'distributed/Bedrock UI Manager.exe');
 const started=performance.now();
 const child=cp.spawn(executable,['--remote-debugging-port=9224','--user-data-dir='+profile],{env:{...process.env,APPDATA:profile,STUDIO_TEST:'1',STUDIO_NO_DEV_FONTS:'1'},stdio:'ignore',windowsHide:true});
 try{
  let endpoint;
  for(let i=0;i<100;i++){try{const r=await fetch('http://127.0.0.1:9224/json/version');endpoint=(await r.json()).webSocketDebuggerUrl;if(endpoint)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  if(!endpoint)throw Error('A interface original não disponibilizou CDP em 20 segundos.');
  const browser=await chromium.connectOverCDP(endpoint);const page=browser.contexts()[0].pages()[0];const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.waitForSelector('#canvas',{state:'attached',timeout:30000});
  await page.waitForTimeout(1500);
  const evidence=await page.evaluate(()=>({title:document.title,buttons:[...document.querySelectorAll('button')].map(b=>({id:b.id,text:b.textContent.trim(),title:b.title})),dialogs:[...document.querySelectorAll('dialog')].map(d=>({open:d.open,text:d.textContent.slice(0,300)})),canvas:[...document.querySelectorAll('canvas')].map(c=>({width:c.width,height:c.height})),api:Object.keys(window.studio),bodyText:document.body.innerText.slice(0,2500)}));
  evidence.startupToObservedMs=Math.round(performance.now()-started);evidence.errors=errors;
  fs.writeFileSync(path.join(out,'original-runtime.json'),JSON.stringify(evidence,null,2));
  await page.screenshot({path:path.join(out,'original-runtime.png')});
  console.log(JSON.stringify({title:evidence.title,buttons:evidence.buttons.length,errors,observedMs:evidence.startupToObservedMs}));
  await browser.close();
 }finally{cp.spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true});}
})().catch(e=>{console.error(e.message);process.exitCode=1});
