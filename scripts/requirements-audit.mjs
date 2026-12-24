export const requirementStatuses=Object.freeze(['Pendente','Em desenvolvimento','Implementado','Testado','Validado','Bloqueado','Não aplicável','Limitação do JSON UI']);
const resolved=new Set(['Validado','Não aplicável','Limitação do JSON UI']);
export async function auditRequirements(rows,initial,groupData,{exists=async()=>true,additions=[]}={}){
 const errors=[],counts=Object.fromEntries(requirementStatuses.map(status=>[status,0])),groups=new Map(groupData.groups.map(g=>[g.id,g]));
 const error=message=>errors.push(message),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(!same(rows.map(r=>[r.id,r.origin,r.description]),[...initial,...additions].map(r=>[r.id,r.origin,r.description])))error('IDs, ordem, origem ou descrição divergiram da matriz original e dos adendos rastreados.');
 if(new Set(rows.map(r=>r.id)).size!==rows.length)error('IDs duplicados.');
 const listed=groupData.groups.flatMap(g=>g.records);
 if(!same([...listed].sort(),rows.map(r=>r.id).sort()))error('Grupos não particionam todos os registros uma única vez.');
 for(const row of rows){
  const tag=row.id+': ';counts[row.status]=(counts[row.status]||0)+1;
  if(!requirementStatuses.includes(row.status))error(tag+'status desconhecido');
  if(!groups.get(row.functionalGroup)?.records.includes(row.id))error(tag+'grupo funcional inconsistente');
  for(const field of ['acceptance','test','implementation','remaining'])if(typeof row[field]!=='string'||!row[field].trim())error(tag+field+' ausente');
  if(/A localizar|Caso de aceitação específico a registrar/.test(JSON.stringify(row)))error(tag+'marcador genérico não resolvido');
  if(!row.files?.length)error(tag+'arquivos de implementação ausentes');
  for(const file of row.files||[])if(!await exists(file))error(tag+'arquivo inexistente: '+file);
  if(['Testado','Validado'].includes(row.status)){
   if(!row.evidence?.length||!row.testResult||/Ainda não|não executado/i.test(row.testResult))error(tag+'sem resultado concreto de teste');
   for(const file of row.evidence||[])if(!await exists(file))error(tag+'evidência inexistente: '+file);
  }
  if(['Não aplicável','Bloqueado','Limitação do JSON UI'].includes(row.status)&&!row.reason?.trim())error(tag+'sem justificativa');
  if(row.status==='Limitação do JSON UI'&&!row.evidence?.length)error(tag+'limitação sem evidência técnica');
 }
 const unresolved=rows.filter(r=>!resolved.has(r.status)).map(r=>r.id);
 const groupsOpen=groupData.groups.filter(g=>!resolved.has(g.status)).map(g=>g.id);
 const governingOpen=(groupData.governing||[]).filter(g=>g.status!=='Validado').map(g=>g.id);
 if(!(groupData.governing||[]).length)error('Instruções vigentes não registradas.');
 return{original:initial.length,additional:additions.length,total:rows.length,groups:groups.size,counts,unresolved,groupsOpen,governingOpen,errors,
  approved:!unresolved.length&&!groupsOpen.length&&!governingOpen.length&&!errors.length};
}
