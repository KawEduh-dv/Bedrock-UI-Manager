const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts/rust-migration');
const previous=process.argv.includes('--resume')?JSON.parse(fs.readFileSync(path.join(out,'benchmark-raw.json'),'utf8')):null;
const workspace=previous?.workspace||fs.mkdtempSync(path.join(out,'benchmark-'));
const original=path.join(root,'Bedrock UI Manager 0.7.14-beta.3.exe');
const rust=path.join(process.env.LOCALAPPDATA,'CodexDev/rust/target-bedrock-ui/release/bedrock-ui-manager-rust.exe');
const base=path.join(workspace,'vanilla'),pack=path.join(workspace,'pack');
for(const folder of [base,pack])for(const child of ['ui','textures'])fs.mkdirSync(path.join(folder,child),{recursive:true});
for(const name of ['_ui_defs','ui_common','hud_screen','inventory_screen','start_screen'])fs.writeFileSync(path.join(base,'ui',name+'.json'),JSON.stringify(name==='_ui_defs'?{ui_defs:[]}:{namespace:'benchmark_vanilla',main:{type:'panel',size:[480,270]}}));
fs.writeFileSync(path.join(pack,'manifest.json'),JSON.stringify({format_version:2,header:{name:'Benchmark idêntico',uuid:'5384c60b-7133-4100-9d5f-540dd934ba75',version:[1,0,0]},modules:[{type:'resources',uuid:'3156b20e-c2ac-4c5e-a70a-c919dbff97f9',version:[1,0,0]}]}));
const file=path.join(pack,'ui/benchmark.json');
fs.writeFileSync(file,JSON.stringify({namespace:'benchmark',main:{type:'panel',size:[480,270],controls:Array.from({length:120},(_,i)=>({['label_'+i]:{type:'label',text:'Controle '+i,size:[70,12],offset:[(i%6)*76-190,Math.floor(i/6)*12-115]}}))}},null,2));
const fontsEvidence=JSON.parse(fs.readFileSync(path.join(out,'rust-ui-result.json'),'utf8'));
const fontCache=path.join(fontsEvidence.profile,'data/fonts/automatic');
const fontIndex=JSON.parse(fs.readFileSync(path.join(fontCache,'index.json'),'utf8'));
const selectedFonts=['MinecraftSeven','MinecraftFive','MinecraftTen'].map(alias=>fontIndex.files.filter(f=>f.alias===alias).sort((a,b)=>b.score-a.score)[0]);
if(selectedFonts.some(f=>!f))throw Error('Valide a aquisição das três fontes antes do benchmark.');
function measure(pid){
 const r=cp.spawnSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(root,'scripts/measure-app-tree.ps1'),'-RootProcess',String(pid)],{encoding:'utf8',windowsHide:true});
 if(r.status)throw Error(r.stderr);return JSON.parse(r.stdout.replace(/^\uFEFF/,''));
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function run(kind,round){
 const profile=fs.mkdtempSync(path.join(workspace,kind+'-'+round+'-'));
 const settings={sources:[],vanillaPath:base};
 for(const folder of [profile,path.join(profile,'bedrock-ui-studio')]){fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,'resource-sources.json'),JSON.stringify(settings));}
 for(const folder of [profile,path.join(profile,'bedrock-ui-studio')]){const fonts=path.join(folder,'fonts');fs.mkdirSync(fonts,{recursive:true});for(const font of selectedFonts)fs.copyFileSync(path.join(fontCache,font.file),path.join(fonts,font.alias+path.extname(font.file)));}
 const port=kind==='original'?9224:9223,exe=kind==='original'?original:rust;
 const env={...process.env,STUDIO_SAMPLES:base,APPDATA:profile,BUI_RUST_DATA:profile,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port='+port};
 delete env.BUI_RUST_TEST;delete env.STUDIO_TEST;
 const args=kind==='original'?['--remote-debugging-port='+port,'--user-data-dir='+profile,file]:[file];
 const start=performance.now(),child=cp.spawn(exe,args,{env,stdio:'ignore',windowsHide:true});let browser;
 try{
  let endpoint;
  for(let i=0;i<300;i++){try{const response=await fetch('http://127.0.0.1:'+port+'/json/version');endpoint=(await response.json()).webSocketDebuggerUrl;if(endpoint)break;}catch{}await sleep(100);}
  if(!endpoint)throw Error(kind+': não abriu a conexão de medição em 30 s.');
  browser=await chromium.connectOverCDP(endpoint);
  let context=browser.contexts()[0];for(let i=0;!context&&i<100;i++){await sleep(100);context=browser.contexts()[0];}
  if(!context)throw Error(kind+': contexto de medição indisponível.');
  const page=context.pages()[0]||await context.waitForEvent('page',{timeout:15000});
  await page.waitForFunction(()=>document.querySelector('#tabs')?.textContent.includes('benchmark.json')&&document.querySelector('#namespace')?.textContent==='benchmark',{},{timeout:60000});
  const startupMs=performance.now()-start;
  await page.setViewportSize({width:1534,height:941});
  // Both measurements use the same file, base, viewport and first-run profile.
  await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('code').click();});
  await page.waitForSelector('.monaco-editor',{state:'visible',timeout:30000});
  await page.evaluate(()=>document.getElementById('visual').click());await sleep(10000);
  const idleStart=measure(child.pid),idleClock=performance.now();await sleep(2000);const idleEnd=measure(child.pid),idleElapsedMs=performance.now()-idleClock;
  const before=measure(child.pid),workStart=performance.now();
  const workloadMs=await page.evaluate(async()=>{const start=performance.now();for(let i=0;i<20;i++){document.getElementById('code').click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));document.getElementById('visual').click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));}return performance.now()-start;});
  const after=measure(child.pid),workElapsedMs=performance.now()-workStart;
  const result={kind,round,startupMs,workingSetBytes:idleEnd.workingSetBytes,privateBytes:idleEnd.privateBytes,processCount:idleEnd.processes.length,idleCpuMs:idleEnd.cpuMs-idleStart.cpuMs,idleCpuPercentOneCore:100*(idleEnd.cpuMs-idleStart.cpuMs)/idleElapsedMs,workloadCpuMs:after.cpuMs-before.cpuMs,workloadMs,workElapsedMs,processes:idleEnd.processes,idleProcessDeltas:idleEnd.processes.map(p=>({name:p.name,cpuMs:p.cpuMs-(idleStart.processes.find(b=>b.pid===p.pid)?.cpuMs||0)}))};
  if(round===1)await page.screenshot({path:path.join(out,'benchmark-'+kind+'.png')});
  console.log(JSON.stringify({kind,round,startupMs:Math.round(startupMs),ramMiB:Math.round(result.workingSetBytes/1048576),privateMiB:Math.round(result.privateBytes/1048576),cpuWorkMs:Math.round(result.workloadCpuMs)}));
  return result;
 }finally{if(browser)await browser.close().catch(()=>{});cp.spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true});await sleep(350);}
}
(async()=>{
 const results=previous?.results||[];
 for(let round=1;round<=3;round++){for(const kind of round%2?['original','rust']:['rust','original']){if(results.some(r=>r.kind===kind&&r.round===round))continue;results.push(await run(kind,round));fs.writeFileSync(path.join(out,'benchmark-raw.json'),JSON.stringify({workspace,results},null,2));}}
 const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
 const metrics=['startupMs','workingSetBytes','privateBytes','idleCpuMs','workloadCpuMs','workloadMs'];
 const summary=Object.fromEntries(['original','rust'].map(kind=>[kind,Object.fromEntries(metrics.map(metric=>[metric,median(results.filter(r=>r.kind===kind).map(r=>r[metric]))]))]));
 const loader=path.join(path.dirname(rust),'WebView2Loader.dll');
 summary.size={originalExeBytes:fs.statSync(original).size,rustExeBytes:fs.statSync(rust).size,rustLoaderBytes:fs.statSync(loader).size};
 summary.gainPercent=Object.fromEntries(metrics.map(metric=>[metric,100*(1-summary.rust[metric]/summary.original[metric])]));
 summary.gainPercent.packageSize=100*(1-(summary.size.rustExeBytes+summary.size.rustLoaderBytes)/summary.size.originalExeBytes);
 summary.method={rounds:3,original:'Executável portátil fornecido, incluindo extração NSIS no início.',rust:'Build release com aquisição automática de fontes e WebView2 do sistema.',documentBytes:fs.statSync(file).size,controls:120,viewport:[1534,941],fonts:selectedFonts.map(f=>({family:f.alias,sha256:f.sha256})),memory:'Soma de working sets; pode contar páginas compartilhadas mais de uma vez. Private bytes é memória comprometida privada, não RAM residente.',startup:'Lançamento até a aba e namespace do arquivo aparecerem; perfil novo e base mínima idêntica, cache de disco do sistema não limpo.',cpu:'Tempo de CPU agregado da árvore de processos em 20 ciclos JSON/Visual depois de aquecer Monaco e esperar 10 segundos. CPU ociosa medida por cerca de 2 segundos.',limitations:['A migração possui funções pendentes; os números descrevem este cenário, não equivalência completa.','Três amostras; sem controle de temperatura, processos externos ou cache frio do sistema.','Runtime WebView2 já instalado não entra no tamanho do pacote.','As três fontes da prévia são idênticas nos dois; a build Rust também mantém cache das demais fontes instaladas.','Não mede GPU ou experiência em packs grandes.']};
 summary.build={version:fs.readFileSync(path.join(root,'rust-app/Cargo.toml'),'utf8').match(/^version = "([^"]+)"/m)[1],measuredAt:new Date().toISOString(),originalSha256:crypto.createHash('sha256').update(fs.readFileSync(original)).digest('hex'),rustSha256:crypto.createHash('sha256').update(fs.readFileSync(rust)).digest('hex')};
 fs.writeFileSync(path.join(out,'benchmark-summary.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2));
})().catch(e=>{console.error(e.stack);process.exitCode=1});
