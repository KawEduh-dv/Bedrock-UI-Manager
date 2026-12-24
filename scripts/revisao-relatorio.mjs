// Gera os relatórios da revisão completa a partir de docs/development/revisao-completa/.
//   auditoria-bruta.json  resultado original das auditorias por subsistema (não editar)
//   estado-defeitos.json  estado atual de cada defeito: { "<ID>": { status, commit, nota } }
//                         defeito novo, fora da auditoria: { status, commit, nota, title, priority, area, novo: true }
// Saídas: AUDITORIA.md, INVENTARIO.md e DEFEITOS.md.
//
//   node scripts/revisao-relatorio.mjs
import fs from 'node:fs';
import path from 'node:path';

const dir = 'docs/development/revisao-completa';
const raw = JSON.parse(fs.readFileSync(path.join(dir, 'auditoria-bruta.json'), 'utf8'));
const stateFile = path.join(dir, 'estado-defeitos.json');
const state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : {};
const audits = [...raw.audits, { ...raw.critic, key: 'lacunas' }];
const classes = {
  validado: 'Implementada e validada',
  nao_validado: 'Implementada, mas não validada',
  parcial: 'Parcial',
  defeito: 'Com defeito conhecido',
  ausente: 'Ausente, mas necessária',
  obsoleto: 'Obsoleta ou redundante',
};
const statusLabel = {
  aberto: 'Aberto',
  corrigido: 'Corrigido',
  parcial: 'Corrigido em parte',
  bloqueado: 'Bloqueado',
  'nao-reproduz': 'Não reproduz mais',
  decidido: 'Decidido sem mudança',
};
const cell = value => String(value ?? '').replace(/\s+/g, ' ').replaceAll('|', '\|').trim();
const clip = (value, size) => {
  const text = cell(value);
  return text.length > size ? text.slice(0, size - 1) + '…' : text;
};

// AUDITORIA.md
const auditLines = ['# Auditoria por subsistema', '', 'Gerado por `scripts/revisao-relatorio.mjs` a partir de `auditoria-bruta.json`.', 'As referências de linha são de antes do commit de formatação; procure pelos nomes de função.', ''];
for (const audit of audits) {
  auditLines.push(`## ${audit.subsystem}`, '', audit.summary, '');
  if (audit.openQuestions?.length) {
    auditLines.push('### Perguntas em aberto', '');
    for (const question of audit.openQuestions) auditLines.push(`- ${cell(question)}`);
    auditLines.push('');
  }
}
fs.writeFileSync(path.join(dir, 'AUDITORIA.md'), auditLines.join('\n'));

// INVENTARIO.md
const inventoryLines = ['# Inventário de funcionalidades', '', 'Gerado por `scripts/revisao-relatorio.mjs`. É a fotografia da auditoria, antes das correções; o estado atual dos defeitos está em `DEFEITOS.md`.', ''];
const totals = Object.fromEntries(Object.keys(classes).map(key => [key, 0]));
for (const audit of audits) for (const item of audit.inventory) totals[item.status] = (totals[item.status] || 0) + 1;
inventoryLines.push('| Classe | Itens |', '| --- | ---: |');
for (const [key, label] of Object.entries(classes)) inventoryLines.push(`| ${label} | ${totals[key] || 0} |`);
inventoryLines.push('');
for (const audit of audits) {
  inventoryLines.push(`## ${audit.subsystem}`, '', '| Funcionalidade | Classe | Evidência |', '| --- | --- | --- |');
  for (const item of audit.inventory) inventoryLines.push(`| ${cell(item.feature)} | ${classes[item.status] || item.status} | ${clip(item.evidence, 260)} |`);
  inventoryLines.push('');
}
fs.writeFileSync(path.join(dir, 'INVENTARIO.md'), inventoryLines.join('\n'));

// DEFEITOS.md
const defects = audits.flatMap(audit => audit.defects.map(defect => ({ ...defect, area: audit.key })));
// Defeitos achados depois da auditoria ficam só no estado, com title, priority e area.
for (const [id, entry] of Object.entries(state)) {
  if (entry.novo && !defects.some(defect => defect.id === id)) defects.push({ id, title: entry.title, priority: entry.priority, area: entry.area });
}
const order = ['P0', 'P1', 'P2', 'P3', 'P4'];
defects.sort((a, b) => order.indexOf(a.priority) - order.indexOf(b.priority));
const count = {};
for (const defect of defects) {
  const status = state[defect.id]?.status || 'aberto';
  count[defect.priority] ??= {};
  count[defect.priority][status] = (count[defect.priority][status] || 0) + 1;
}
const defectLines = ['# Defeitos da revisão completa', '', 'Gerado por `scripts/revisao-relatorio.mjs`. Vários IDs descrevem a mesma raiz; os grupos estão em `PLANO.md`.', '', '| Prioridade | Total | ' + Object.values(statusLabel).join(' | ') + ' |', '| --- | ---: | ' + Object.keys(statusLabel).map(() => '---:').join(' | ') + ' |'];
for (const priority of order) {
  const row = count[priority] || {};
  const total = Object.values(row).reduce((sum, value) => sum + value, 0);
  defectLines.push(`| ${priority} | ${total} | ` + Object.keys(statusLabel).map(key => row[key] || 0).join(' | ') + ' |');
}
defectLines.push('');
for (const priority of order) {
  defectLines.push(`## ${priority}`, '', '| ID | Área | Defeito | Estado | Commit | Nota |', '| --- | --- | --- | --- | --- | --- |');
  for (const defect of defects.filter(item => item.priority === priority)) {
    const current = state[defect.id] || {};
    defectLines.push(`| ${defect.id} | ${defect.area} | ${cell(defect.title)} | ${statusLabel[current.status || 'aberto']} | ${cell(current.commit)} | ${clip(current.nota, 160)} |`);
  }
  defectLines.push('');
}
fs.writeFileSync(path.join(dir, 'DEFEITOS.md'), defectLines.join('\n'));
console.log(`${defects.length} defeitos; ${audits.reduce((sum, audit) => sum + audit.inventory.length, 0)} itens de inventário.`);
