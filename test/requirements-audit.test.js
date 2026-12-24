import test from 'node:test';import assert from 'node:assert/strict';
import {auditRequirements} from '../scripts/requirements-audit.mjs';
function fixture(){const row={id:'BETA-0005',origin:'source:5',description:'Uma função',functionalGroup:'F',files:['src/file.js'],acceptance:'Ação produz resultado',test:'Executar ação',implementation:'Código integrado',remaining:'Nenhuma pendência',status:'Validado',testResult:'1 teste passou',evidence:['artifacts/result.log']};return{rows:[row],initial:[structuredClone(row)],groups:{groups:[{id:'F',records:[row.id],status:'Validado'}],governing:[{id:'new',status:'Validado'}]}};}
test('release audit requires verified records, groups, latest instructions and existing evidence',async()=>{
 const f=fixture();assert((await auditRequirements(f.rows,f.initial,f.groups)).approved);
 f.rows[0].status='Testado';assert(!(await auditRequirements(f.rows,f.initial,f.groups)).approved);
 f.rows[0].status='Validado';f.groups.groups[0].status='Em desenvolvimento';assert(!(await auditRequirements(f.rows,f.initial,f.groups)).approved);
 f.groups.groups[0].status='Validado';f.groups.governing[0].status='Pendente';assert(!(await auditRequirements(f.rows,f.initial,f.groups)).approved);
 f.groups.governing[0].status='Validado';const result=await auditRequirements(f.rows,f.initial,f.groups,{exists:async file=>!file.endsWith('.log')});assert(!result.approved);assert(result.errors.some(e=>e.includes('evidência inexistente')));
});
test('audit rejects lost or rewritten IDs, inconsistent groups, unknown status and generic tests',async()=>{
 for(const mutate of [f=>f.rows[0].description='Reescrita',f=>f.rows.push(structuredClone(f.rows[0])),f=>f.rows[0].functionalGroup='missing',f=>f.rows[0].status='Pronto',f=>f.rows[0].test='Caso de aceitação específico a registrar antes de validar']){
  const f=fixture();mutate(f);const result=await auditRequirements(f.rows,f.initial,f.groups);assert(!result.approved);assert(result.errors.length);
 }
});
test('runtime limitations require a reason and technical evidence rather than becoming silent completion',async()=>{
 const f=fixture();f.rows[0].status='Limitação do JSON UI';f.rows[0].evidence=[];let result=await auditRequirements(f.rows,f.initial,f.groups);assert(!result.approved);assert(result.errors.some(e=>e.includes('limitação sem evidência')));
 f.rows[0].evidence=['docs/limitation.md'];f.rows[0].reason='Recurso não exposto no runtime documentado';result=await auditRequirements(f.rows,f.initial,f.groups);assert(result.approved);
});

test('new traced annex records extend the release gate without rewriting the original matrix',async()=>{
 const f=fixture(),addition={...structuredClone(f.rows[0]),id:'REAL-001',origin:'ADDON_SOURCE.md:1',description:'Inspecionar add-ons reais',status:'Pendente'};
 f.rows.push(addition);f.groups.groups[0].records.push(addition.id);
 let result=await auditRequirements(f.rows,f.initial,f.groups,{additions:[structuredClone(addition)]});assert.equal(result.original,1);assert.equal(result.additional,1);assert.equal(result.errors.length,0);assert(!result.approved);assert(result.unresolved.includes('REAL-001'));
 f.rows.pop();result=await auditRequirements(f.rows,f.initial,f.groups,{additions:[addition]});assert(result.errors.some(e=>e.includes('adendos rastreados')));
});
