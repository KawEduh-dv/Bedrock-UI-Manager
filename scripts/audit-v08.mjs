import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {auditRequirements} from './requirements-audit.mjs';
const dir='docs/development/';
try{
 const source=await fs.readFile(dir+'V0.8_REQUIREMENTS.json','utf8'),rows=JSON.parse(source),initial=JSON.parse(await fs.readFile(dir+'V0.8_REQUIREMENTS.initial.json','utf8')),groups=JSON.parse(await fs.readFile(dir+'V0.8_FUNCTIONAL_GROUPS.json','utf8'));
 assert.equal(initial.length,737);assert.equal(initial[0].id,'BETA-0005');assert.equal(initial.at(-1).id,'EXE-0269');
 const additions=JSON.parse(await fs.readFile(dir+'V0.8_REQUIREMENTS.additions.json','utf8'));
 const result=await auditRequirements(rows,initial,groups,{additions,exists:async file=>{try{await fs.access(file);return true;}catch{return false;}}});
 result.generatedAt=new Date().toISOString();result.matrixSHA256=createHash('sha256').update(source).digest('hex');
 const text='AUDITORIA V0.8\n\nTotal original: '+result.original+'\n'+Object.entries(result.counts).map(([k,v])=>k+': '+v).join('\n')+'\n\nGrupos: '+result.groups+'\nErros de metadados: '+result.errors.length+'\nGrupos abertos: '+result.groupsOpen.join(', ')+'\nInstruções vigentes abertas: '+result.governingOpen.join(', ')+'\n\nIDs ainda não resolvidos:\n'+result.unresolved.join(', ')+'\n\nErros:\n'+(result.errors.join('\n')||'Nenhum')+'\n\nStatus de liberação da 0.8_beta: '+(result.approved?'APROVADA':'REPROVADA')+'\n';
 await fs.writeFile(dir+'V0.8_AUDIT.md',text.replace('Total original: '+result.original,'Total original: '+result.original+'\nAdendos rastreados: '+result.additional+'\nTotal atual: '+result.total));await fs.writeFile(dir+'V0.8_AUDIT.json',JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({...result,unresolved:result.unresolved.length}));
 if(result.errors.length||process.argv.includes('--release')&&!result.approved)process.exitCode=1;
}catch(error){
 const result={approved:false,errors:[String(error.message)],generatedAt:new Date().toISOString()};
 await fs.writeFile(dir+'V0.8_AUDIT.md','AUDITORIA V0.8\n\nFalha de integridade/leitura: '+error.message+'\n\nStatus de liberação da 0.8_beta: REPROVADA\n');
 await fs.writeFile(dir+'V0.8_AUDIT.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));process.exitCode=1;
}
