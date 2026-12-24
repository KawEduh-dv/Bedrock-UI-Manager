import fs from 'node:fs/promises';
const dir='docs/development/',rows=JSON.parse(await fs.readFile(dir+'V0.8_REQUIREMENTS.json','utf8')),data=JSON.parse(await fs.readFile(dir+'V0.8_FUNCTIONAL_GROUPS.json','utf8'));
let text='# Requisitos 0.8 — agrupamento funcional e rastreabilidade\n\nOs 737 IDs originais são preservados no JSON, com arquivos, implementação, teste, resultado e evidência por registro. Este relatório é gerado a partir desses dados. Testado não equivale a Validado. Nenhum grupo amplo é concluído pelo sucesso do baseline.\n\nPrecedência: AUDIT_SOURCE e CONTINUATION_SOURCE substituem exigências antigas de geração prematura. Builds internos anteriores continuam permitidos; os scripts de empacotamento da 0.8 exigem auditoria atual aprovada.\n\n## Instruções vigentes adicionais\n\n';
for(const record of data.governing)text+='- '+record.id+' · '+record.status+' · '+(record.origin||record.description||record.acceptance||'Ver JSON')+'\n';
text+='\nAdendos funcionais rastreados: '+Math.max(0,rows.length-737)+'. Total atual: '+rows.length+'. O gate inclui todos os adendos, além dos 737 registros originais.\n\n## Grupos funcionais\n\n';
for(const group of data.groups){text+='### '+group.id+' — '+group.title+'\n\n- Arquivos: '+group.files.join(', ')+'\n- Critério: '+group.acceptance+'\n- Teste: '+group.test+'\n- Estado: '+group.status+'\n- Resultado: '+group.testResult+'\n- Cobertura parcial: '+(group.testedScope||'Não validada integralmente.')+'\n- Evidência: '+(group.evidence?.join(', ')||'Sem evidência integral registrada.')+'\n- IDs: '+group.records.join(', ')+'\n\n';}
text+='## Índice integral — primeiro ao último registro\n\n| ID | Origem | Estado | Grupo | Solicitação |\n|---|---|---|---|---|\n';
const cell=value=>String(value).replaceAll('|','\\|').replaceAll('\n',' ');
for(const row of rows)text+='| '+[row.id,row.origin,row.status,row.functionalGroup,row.description].map(cell).join(' | ')+' |\n';
await fs.writeFile(dir+'V0.8_REQUIREMENTS.md',text);
