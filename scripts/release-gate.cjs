const path=require('node:path');
const {spawnSync}=require('node:child_process');
function enforceReleaseGate(version,{cwd=path.resolve(__dirname,'..'),run=spawnSync}={}){
 if(!/^0\.8(?:[._-]|$)/.test(version))return false;
 const result=run(process.execPath,[path.join(cwd,'scripts/audit-v08.mjs'),'--release'],{cwd,encoding:'utf8',windowsHide:true});
 let report;try{report=JSON.parse(result.stdout?.trim());}catch{}
 if(result.error||result.status!==0||report?.approved!==true)throw Error('Release 0.8 bloqueada: a auditoria atual não aprovou todos os requisitos. Consulte docs/development/V0.8_AUDIT.md.');
 return true;
}
module.exports={enforceReleaseGate};
