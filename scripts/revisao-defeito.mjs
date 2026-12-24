// Mostra o registro completo de defeitos da auditoria.
//
//   node scripts/revisao-defeito.mjs DADOS-01 TEX-03
import fs from 'node:fs';

const raw = JSON.parse(fs.readFileSync('docs/development/revisao-completa/auditoria-bruta.json', 'utf8'));
const audits = [...raw.audits, { ...raw.critic, key: 'lacunas' }];
const defects = new Map(
  audits.flatMap(audit => audit.defects.map(defect => [defect.id, { ...defect, area: audit.key }])),
);
for (const id of process.argv.slice(2)) {
  const defect = defects.get(id);
  if (!defect) {
    console.log(`\n## ${id}: não encontrado`);
    continue;
  }
  console.log(`\n## ${id} [${defect.priority}] (${defect.area}) ${defect.title}`);
  console.log(`Evidência: ${defect.evidence}`);
  console.log(`Causa: ${defect.rootCause}`);
  console.log(`Arquivos (linhas de antes da formatação): ${(defect.files || []).join(', ')}`);
  console.log(`Plano sugerido: ${defect.fixPlan}`);
  console.log(`Teste de regressão sugerido: ${defect.regressionTest}`);
}
