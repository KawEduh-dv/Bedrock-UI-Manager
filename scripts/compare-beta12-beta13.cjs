const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts/performance');fs.mkdirSync(out,{recursive:true});
const executables={before:path.join(root,'builds-prontas/0.7.15-beta.12/Bedrock UI Manager Rust.exe'),after:path.join(process.env.LOCALAPPDATA,'CodexDev/rust/target-bedrock-ui/release/bedrock-ui-manager-rust.exe')};
const runs=[],order=['before','after','after','before','before','after'];
for(const [index,label]of order.entries()){
 const executable=executables[label],log=fs.openSync(path.join(out,'comparison-'+index+'-'+label+'.log'),'w');
 const result=cp.spawnSync(process.execPath,[path.join(root,'scripts/test-rust-editor-performance.cjs'),'--trace-startup','--menus','--complex-menus','--measure-memory','--exe='+executable],{cwd:root,stdio:['ignore',log,log],windowsHide:true});fs.closeSync(log);
 if(result.status)throw Error('Falha na execução '+label+'; consulte o log da comparação.');
 const report=JSON.parse(fs.readFileSync(path.join(root,'artifacts/rust-migration/editor-performance-result.json'),'utf8'));
 const run={label,round:runs.filter(r=>r.label===label).length+1,sha256:crypto.createHash('sha256').update(fs.readFileSync(executable)).digest('hex'),report};runs.push(run);fs.writeFileSync(path.join(out,'comparison-'+index+'-'+label+'.json'),JSON.stringify(run,null,2));
 fs.writeFileSync(path.join(out,'beta12-beta13-runs.json'),JSON.stringify(runs,null,2));console.log(JSON.stringify({label,round:run.round,startupMs:report.startupWithFullVanillaMs,privateMiB:Math.round(report.memory.privateBytes/1048576),complexMenus:report.complexMenuSwitches.map(r=>({name:r.name,ms:Math.round(r.wallMs),items:r.items}))}));
}
const median=values=>{const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.floor(sorted.length/2)];};
const summary={scenario:'Perfis novos, mesma biblioteca vanilla completa, mesmas duas telas pequenas e cópias das telas reais inventory_screen/hud_screen, mesma viewport; seis execuções intercaladas. Cache de arquivos do SO não foi limpo.',order};
for(const label of ['before','after']){const rows=runs.filter(r=>r.label===label).map(r=>r.report);summary[label]={startupMs:median(rows.map(r=>r.startupWithFullVanillaMs)),indexMs:median(rows.map(r=>r.startupTrace.commands.filter(c=>c.name==='index').reduce((sum,c)=>sum+c.durationMs,0))),smallMenuMs:median(rows.flatMap(r=>r.menuSwitches.map(s=>s.wallMs))),complexMenuColdMs:median(rows.flatMap(r=>r.complexMenuSwitches.slice(0,2).map(s=>s.wallMs))),complexMenuWarmMs:median(rows.flatMap(r=>r.complexMenuSwitches.slice(2).map(s=>s.wallMs))),saveMs:median(rows.map(r=>r.saveMs)),privateBytes:median(rows.map(r=>r.memory.privateBytes)),aggregateWorkingSetBytes:median(rows.map(r=>r.memory.workingSetBytes))};}
summary.gainPercent=Object.fromEntries(Object.keys(summary.before).map(key=>[key,100*(1-summary.after[key]/summary.before[key])]));fs.writeFileSync(path.join(out,'beta12-beta13-summary.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary));
