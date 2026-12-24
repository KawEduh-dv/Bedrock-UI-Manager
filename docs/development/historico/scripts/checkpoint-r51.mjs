import fs from 'node:fs/promises';
const dir='docs/development/',source=dir+'WORKSPACE_INSPECTOR_BINDINGS_R51_SOURCE.md';
const report=`# R51 — Inspector, bindings duplicados e conta-gotas temporário

Pedidos humanos de27/10: primeiro clique em botão deve mostrar suas ferramentas/texturas; dados técnicos não devem dominar o Inspector; sem seleção o simulador mostra os símbolos do documento/dependências. Alt deve ativar conta-gotas temporário e soltar deve restaurar ferramenta. Duplicar elemento e editar bindings deve atualizar seleção, simulador e preview. Painéis invisíveis devem continuar selecionáveis sem editar seu JSON.

R51 implementa identidade runtime/source após duplicação em factory herdada; primeiro clique na legenda de outro botão seleciona o composto, preservando edição interna posterior. Inspector reinicia scroll ao trocar controle; diagnóstico técnico e simulação arbitrária ficam recolhíveis. Sem seleção o escopo automático usa documento/dependências, sem impor catálogo inteiro do motor. Alt amostra RGBA sem pintar nem trocar ferramenta-base, sai no keyup/blur e não captura campos de texto. Ação externa tem ícone próprio e erro não desaparece pelo movimento do cursor.

Documentação offline ganhou exemplo interativo minute_texture_conversion: diferença entre sufixo textual01 e conversão explícita (0 + sufixo) para1. Demonstrações aparecem antes das instruções, com fonte preservada. Não é prova de coerção implícita nativa. Referência: https://wiki.bedrock.dev/json-ui/type-conversion .

Validação:489PASS/0FAIL/1SKIP em490 unitários. GUI fonte/ASAR de Inspector, Alt, duplicação e documentação passaram; launcher portátil passou. Teste no server_form real confirmou8 imagens nos4 estados, sem alterar original; textura de relógio ausente nesse cenário continua diagnosticada e não comprova fidelidade. Editor externo usa IPC interceptada para testar chooser/cópia/aplicação/argumento literal, não execução de Aseprite. Teste adicional de duplo clique em Panel/Stack vazios passou sem modificar fonte. Nenhum novo teste no Minecraft. Fonte/ASAR comparados por hash;45 arquivos em271 entradas.

Falhas de teste preservadas: teste de binding lia server_form mutável do usuário e assumia prefixo13; atualizado para fixture imutável extraída do anexo real, sem mudar parser para acomodar expectativa. Teste novo de seleção usou pan inexistente; corrigido para coordinates().toClient antes da execução aprovada. Primeiro fixture de seleção de botão supunha ignorar promoção de Grid; trocado por factory em panel sem mudar essa semântica.

Frames solicitados: Pictures/ewste tem minute0..minute59;61 originais preservados em originais-antes-da-renumeracao-20261027-202413. Fechamento61 era idêntico ao1. Spritesheet minute.png permanece intacta. Hashes/mapa: artifacts/v08-r51-minute-frames.json.

R51 interna:118268364bytes;SHA2567d0af1ab26324eb02443a98109b495e34fdf3df8e92a24b0bba94ad24b9361fe. ASAR e4971cab1a0281ec2cd853af833870bc06571e8e62b26e12f505241d4347919c. NotSigned; reputação/scan novo não avaliados. WebR41 intacta.0.8 ainda bloqueada pela auditoria integral.

Próxima ação: reproduzir tremor no perfil real e transições fullscreen com métricas; melhorar apresentação numérica dos keyframes sem reduzir precisão interna, depois demais critérios P0/matriz. REA Minecraft permanece EPERM, sem bypass. Stack vertical reserva a altura declarada do filho direto; imagem dentro de label pode transbordar sem reservar espaço. Não alterar engine para expandir esse label silenciosamente.
`;
await fs.writeFile(source,report);
const rows=JSON.parse(await fs.readFile(dir+'V0.8_REQUIREMENTS.json','utf8')),adds=JSON.parse(await fs.readFile(dir+'V0.8_REQUIREMENTS.additions.json','utf8')),groups=JSON.parse(await fs.readFile(dir+'V0.8_FUNCTIONAL_GROUPS.json','utf8'));
const evidence={
 'LIVE-045':['v08-r51-generated-factory-inspector-ui.log','v08-r51-human-form-inspector-granted-ui.log','v08-r51-asar-inspector-ui.log'],
 'LIVE-050':['v08-r51-generated-factory-inspector-ui.log','v08-r51-asar-inspector-ui.log'],
 'LIVE-060':['v08-r51-generated-factory-inspector-ui.log','v08-r51-asar-inspector-ui.log'],
 'LIVE-094':['v08-r51-external-editor-final-ui.log','v08-r51-alt-picker-current-ui.log'],
 'LIVE-103':['v08-r51-duplicate-final-ui.log','v08-r51-asar-duplicate-ui.log'],
 'LIVE-104':['v08-r51-reference-final-ui.log','v08-r51-asar-reference-ui.log','v08-r51-minute-unit.log']
};
for(const [id,logs]of Object.entries(evidence)){
 const row=rows.find(r=>r.id===id);row.evidence=[...new Set([...(row.evidence||[]),source,...logs.map(s=>'artifacts/'+s)])];
 row.implementation+=' R51: '+({'LIVE-045':'Primeiro clique em legenda de outro composto seleciona botão/toggle/dropdown; Inspector usa identidade runtime e lista estados.','LIVE-050':'Scroll reiniciado na troca de controle; diagnóstico técnico e simulação arbitrária recolhidos.','LIVE-060':'Sem seleção, escopo automático usa documento/dependências; seleção mantém filtro.','LIVE-094':'Ícone externo dedicado, nome do editor em tooltip e erro persistente até próxima ação.','LIVE-103':'Duplicação atualiza chave runtime, caminho fonte e seleção; bindings digitados atualizam o clone e simulador, com Undo/Redo.','LIVE-104':'Exemplo offline interativo compara sufixo textual00/01/06 com conversão numérica explícita0/1/6; não afirma coerção implícita nativa.'}[id]);
 row.testResult+=' R51: testes fonte/ASAR específicos passaram;489 unitários PASS,1SKIP. Limites e cenários em '+source+'.';
}
if(!rows.some(r=>r.id==='LIVE-105')){
 const row={id:'LIVE-105',origin:source,section:'P0 — edição de pixel art',description:'Alt ativa conta-gotas temporário e soltar restaura ferramenta anterior',files:['src/texture-editor.js','src/texture-editor.css','test/texture-alt-picker-ui.js',source],acceptance:'Segurar Alt fora de campos de texto amostra RGBA sem escrever pixels/histórico nem trocar ferramenta-base; keyup e blur restauram ferramenta; listeners descartados ao fechar.',test:'GUI com ferramentas distintas, transparência, campos de texto e blur; regressão de editor externo e conteúdo empacotado.',status:'Em desenvolvimento',functionalGroup:'LIVE-FIDELITY',dependencies:'P0 persistente; preservar features e fontes originais.',implementation:'Conta-gotas temporário com estado independente, atualização visual e descarte de listener.',testResult:'R51 fonte/ASAR PASS: brush,eraser,line,selection; RGBA com alpha128, pixels iguais, release/blur e campos preservados.',remaining:'Ampliar cobertura das demais ferramentas e validar experiência humana/browser.',evidence:[source,'artifacts/v08-r51-alt-picker-current-ui.log','artifacts/v08-r51-asar-alt-picker-ui.log']};
 rows.push(row);adds.push(structuredClone(row));groups.groups.find(g=>g.id==='LIVE-FIDELITY').records.push(row.id);
}
for(const [file,value]of [['V0.8_REQUIREMENTS.json',rows],['V0.8_REQUIREMENTS.additions.json',adds],['V0.8_FUNCTIONAL_GROUPS.json',groups]])await fs.writeFile(dir+file,JSON.stringify(value,null,2)+'\n');
const headline=`# R51 interna — correções de Inspector e bindings —27/10/2026

${report.slice(report.indexOf('R51 implementa'),report.indexOf('Falhas de teste'))}
Portátil: artifacts/internal-2026-10-27-r51/windows/Bedrock-UI-Studio-0.7.14-beta.3-windows-x64.exe. Hashes, limitações e falhas recuperadas em WORKSPACE_INSPECTOR_BINDINGS_R51_SOURCE.md. Beacon preservado. Não é release0.8; P0/meta seguem ativos.

Próxima ação exata: perfilar tremor no perfil real/transições fullscreen; formatar números de keyframe sem perder precisão; seguir matriz integral. Última consulta de uso nesta continuação:54%restantes5h/15%semana; renovar antes de aplicar política abaixo9%. Shutdown anterior19:24UTC é histórico, não processo atual.

---

`;
for(const file of ['V0.8_HANDOFF.md','V0.8_PROGRESS.md','V0.8_TEST_RESULTS.md','V0.8_BLOCKERS.md'])await fs.writeFile(dir+file,headline+await fs.readFile(dir+file,'utf8'));
await fs.appendFile(dir+'V0.8_REQUIREMENTS.md','\nR51: mantidos IDs anteriores; novo LIVE-105 registra Alt temporário no pixel editor. Evidências adicionais em LIVE-045/050/060/094/103/104. Ver WORKSPACE_INSPECTOR_BINDINGS_R51_SOURCE.md. P0 e gate0.8 permanecem ativos.\n');
console.log('R51 checkpoint saved; prior IDs preserved.');
