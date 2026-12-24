const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts/rust-migration');
const before=path.join(root,'builds-prontas/0.7.15-beta.8/Bedrock UI Manager Rust.exe');
const after=path.join(process.env.LOCALAPPDATA,'CodexDev/rust/target-bedrock-ui/release/bedrock-ui-manager-rust.exe');
const runs=[],log=fs.openSync(path.join(out,'startup-comparison.log'),'w');
try{
  for(const version of ['before','after','after','before','before','after']){
    const exe=version==='before'?before:after;
    const result=cp.spawnSync(process.execPath,[path.join(__dirname,'test-rust-editor-performance.cjs'),'--trace-startup','--startup-only','--exe='+exe],{cwd:root,stdio:['ignore',log,log],windowsHide:true});
    if(result.status)throw Error('Startup run failed; inspect startup-comparison.log');
    const report=JSON.parse(fs.readFileSync(path.join(out,'startup-profile.json')));
    const row={version,startupMs:report.startupWithFullVanillaMs,initialWatchMs:Math.max(...report.startupTrace.commands.filter(c=>c.name==='watchResources').map(c=>c.durationMs)),profile:report.work};
    runs.push(row);fs.copyFileSync(path.join(out,'startup-profile.json'),path.join(out,'startup-'+version+'-'+runs.filter(r=>r.version===version).length+'.json'));
    console.log(JSON.stringify(row));
  }
  const median=values=>values.toSorted((a,b)=>a-b)[Math.floor(values.length/2)];
  const summary={testedAt:new Date().toISOString(),scope:'Three launches per EXE, fresh app profiles, same installed vanilla and small two-screen fixture. Shared Windows disk cache, no claim about cold-boot startup or arbitrary packs.',runs,before:{startupMedianMs:median(runs.filter(r=>r.version==='before').map(r=>r.startupMs)),watchMedianMs:median(runs.filter(r=>r.version==='before').map(r=>r.initialWatchMs))},after:{startupMedianMs:median(runs.filter(r=>r.version==='after').map(r=>r.startupMs)),watchMedianMs:median(runs.filter(r=>r.version==='after').map(r=>r.initialWatchMs))}};
  fs.writeFileSync(path.join(out,'startup-comparison-beta9.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary));
}finally{fs.closeSync(log);}
