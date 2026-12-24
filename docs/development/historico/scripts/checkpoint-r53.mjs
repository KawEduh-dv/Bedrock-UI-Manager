import fs from 'node:fs/promises';
const base='docs/development/',source=base+'WORKSPACE_ANIMATION_PERFORMANCE_R53.md';
const text=`# R53 — índices de cena e investigação de estabilidade

P0 continua: tremor relatado não considerado resolvido. Escopo: reuso dos índices por chave/profundidade enquanto scene.items conserva identidade estrutural. O layout cria nova lista quando árvore muda; texto incremental também cria nova lista. Estado/visibilidade/valores são lidos dos nós atuais. WeakMap não mantém cenas encerradas vivas. Eliminadas construções repetidas de Map/sort em visibleTracks, updatePaintAnimations e draw; fontes JSON não alteradas.

Medição antes/depois na mesma máquina,1amostra por condição (não benchmark estatístico nem prova de ganho geral): inventário vanilla real841controles,5faixas interpretadas e26avançadas preservadas; timeline p50 10.3→9.8ms e p95 16.5→14ms; InGame só2frames, insuficiente para conclusão. Cenário sintético509controles/8faixas: p95 normal4.3→4.5ms, InGame4→4ms, timeline5.4→5.8ms. Resultado misto, sem afirmar melhora geral. Nenhuma nova prova Minecraft. Hash do original vanilla preservado pelo teste.

Teste de12 fases inline/fullscreen em4 escalas reais Electron (1,1.1,1.25,0.9),400labels+input: geometria estável,0redesenho/resize de backing em30frames ociosos porfase, controles a10px do canto, sem overflow.4sessões de digitação preservam DOM/foco/fonte e0resolução completa porinput. Antes/depois passaram. Não reproduz ambiente/draft do usuário e não encerra REAL-009/WORK-007.

Computer Use: janela real observada em27/10, estava aberta com server_form e alterações não salvas. Um clique no controle de preview não demonstrou entrada no InGame; não concluir pelo screenshot. Captura seguinte foi cancelada pelo usuário com Escape; nenhuma entrada adicional feita. Não retomar controle sem nova autorização humana. Prosseguido apenas em testes isolados. Nenhum save no projeto humano.

Unitários494total,493PASS,0FAIL,1SKIP(EXER2ausente). Novo teste inicialmente chamou layout com assinatura errada; corrigido no fixture, sem alterar contrato. Dois testes provam reuso/invalidação e leitura viva de hidden/alpha/animação finalizada. Arquivos de evidência listados na matriz; logs ASAR/launcher só contam quando PASS.

Portátil interno0.7.14-beta.3 R53: artifacts/internal-2026-10-28-r53/windows/Bedrock-UI-Studio-0.7.14-beta.3-windows-x64.exe;118269270bytes;SHA256c543d649af27ae5b4f72c43e3977a4ca4a829db391b4589e6265c12a05c68f8e. ASAR3d42c5a9678f738f76408d0428b4d92deee4204ee2d0af592959c1f96bfbc08a,271entradas/45arquivos iguais ao dist/plataforma porhash. NotSigned; sem novo scan ou reputação. WebR41 intacta; não é0.8. Preservados todos os IDs e beacon.

Próxima ação: perfilar cenário real com animação contínua e binding de geometria/dependências (caminho que exige resolução completa), reproduzir bug prolongado/contextos e manter fidelidade/módulos da matriz. Não aplicar correção de jitter sem reprodução. Não usar REA para código-fonte ordinário; Minecraft nativo segue com acesso EPERM anterior, sem bypass. Meta ativa/auditoria integral não aprovada. Última consulta uso25%5h/10%semana; limiar humano estritamente<9, renovar antes de desligamento, salvar estado e aviso normal60s sem forçar.
`;
await fs.writeFile(source,text);
const rows=JSON.parse(await fs.readFile(base+'V0.8_REQUIREMENTS.json','utf8'));
for(const id of ['REAL-009','WORK-007','BETA-0970']){
 const row=rows.find(r=>r.id===id);if(!row)throw Error('Unknown requirement '+id);
 row.implementation+=' R53: índice estrutural compartilhado entre draw/visibilidade/animação com reuso por scene.items; estados atuais preservados.';
 row.testResult+=' R53:12transições em4escalas estáveis; medição vanilla841controles p95timeline16.5→14ms, sintético sem ganho geral;493unitários PASS/1SKIP. Tremor humano não reproduzido e continua pendente.';
 row.evidence=[...new Set([...(row.evidence||[]),source,'artifacts/v08-r53-transition-before-ui.log','artifacts/v08-r53-transition-after-ui.log','artifacts/v08-r53-before-game-transitions.json','artifacts/v08-r53-after-game-transitions.json','artifacts/v08-r53-before-native-animation-metrics.json','artifacts/v08-r53-after-native-animation-metrics.json','artifacts/v08-r53-animation-before.json','artifacts/v08-r53-animation-after.json','artifacts/v08-r53-scene-index-unit.log','artifacts/v08-r53-unit.log'])];
 for(const file of ['src/scene-index.js','src/animations.js','src/app.js','test/scene-index.test.js','test/ingame-transition-profile-ui.js'])if(!row.files.includes(file))row.files.push(file);
}
await fs.writeFile(base+'V0.8_REQUIREMENTS.json',JSON.stringify(rows,null,2)+'\n');
for(const f of ['V0.8_HANDOFF.md','V0.8_PROGRESS.md','V0.8_TEST_RESULTS.md','V0.8_BLOCKERS.md'])await fs.writeFile(base+f,text+'\n---\n\n'+await fs.readFile(base+f,'utf8'));
await fs.appendFile(base+'V0.8_REQUIREMENTS.md','\nR53: evidências adicionais em REAL-009, WORK-007 e BETA-0970. Otimização de índices não encerra tremor/fidelidade. Nenhum ID removido; ver WORKSPACE_ANIMATION_PERFORMANCE_R53.md.\n');
console.log('R53 checkpoint saved.');
