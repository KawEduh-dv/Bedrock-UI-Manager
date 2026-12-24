const cp=require('node:child_process'),path=require('node:path');
for(const args of [['fmt','--','--check'],['test','--no-default-features','--locked'],['test','--lib','--locked'],['clippy','--all-targets','--locked','--','-D','warnings'],['build','--no-default-features','--locked','--example','game_debug_probe']]){
 const r=cp.spawnSync(process.execPath,[path.join(__dirname,'rust-task.cjs'),...args],{stdio:'inherit',windowsHide:true});
 if(r.status!==0){if(r.error||r.signal)console.error(r.error?.message||r.signal);process.exitCode=r.status??1;break;}
}
if(!process.exitCode){
 const r=cp.spawnSync(process.execPath,[path.join(__dirname,'test-game-debug-protocol.cjs')],{stdio:'inherit',windowsHide:true});
 if(r.status!==0)process.exitCode=r.status??1;
}
