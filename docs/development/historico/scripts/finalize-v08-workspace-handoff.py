from pathlib import Path
import json,statistics
root=Path('docs/development');rows=json.loads((root/'V0.8_REQUIREMENTS.json').read_text(encoding='utf-8'));groups=json.loads((root/'V0.8_FUNCTIONAL_GROUPS.json').read_text(encoding='utf-8'))
for row in rows:
 if row['id']=='WORK-007':
  row['files']=list(dict.fromkeys(row['files']+['src/renderer.js','test/renderer-reuse-ui.js']));row['implementation']+=' Renderer agora só altera dimensões do canvas quando mudam; reset explícito do contexto preserva pixels e evita estado de clip/alpha/transform acumulado. No teste100 pinturas: r2=202 alterações de width/height, r5=0; mudança real redimensiona uma vez.';row['testResult']='PASS input/resize/foco/burst/troca de documento no ASAR r5 e teste do renderer com pixels idênticos. Por frame In Game ainda mediana19,35ms nesta fixture; não valida desempenho global.';row['evidence']+=['artifacts/v08-renderer-reuse-baseline-r2-ui.log','artifacts/v08-renderer-reuse-baseline-r2-metrics.json','artifacts/v08-renderer-reuse-r5-asar-metrics.json','artifacts/v08-r5-renderer-reuse-ui.log','artifacts/v08-input-performance-r5-asar.json','artifacts/v08-r5-input-performance-ui.log']
 if row['id']=='WORK-004':row['evidence']+=['artifacts/v08-r5-expanded-draw-controls-ui.log']
 if row['id']=='WORK-003':row['evidence']+=['artifacts/v08-r5-workspace-home-ui.log']
 if row['id']=='WORK-015':row['evidence']+=['artifacts/v08-workspace-final-unit.log'];row['testResult']='305/305 unitários finais passaram; subconjuntos GUI/ASAR e packs reais descritos nas evidências. Regresão integral A–N ainda pendente.'
 if row['id']=='WORK-016':row['evidence']+=['artifacts/v08-workspace-internal-r5-build.log'];row['implementation']+=' Build interno r5 também gerou relatórios reais automaticamente; NotSigned, sem mudança de proteções.'
g=next(g for g in groups['groups'] if g['id']=='P0-WORKSPACE');g['files']=list(dict.fromkeys(f for r in rows if r['functionalGroup']=='P0-WORKSPACE' for f in r['files']));g['evidence']+=['artifacts/v08-workspace-final-unit.log','artifacts/v08-r5-renderer-reuse-ui.log','artifacts/v08-r5-expanded-draw-controls-ui.log'];g['testResult']='Subconjuntos PASS incluindo zero resets de dimensão em100 pinturas e305 unitários finais; P0 amplo e custo por frame ainda pendentes.'
for name,data in [('V0.8_REQUIREMENTS.json',rows),('V0.8_FUNCTIONAL_GROUPS.json',groups)]: (root/name).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
report=root/'V0.8_WORKSPACE_IMPLEMENTATION.md';s=report.read_text(encoding='utf-8').replace('**O custo por frame ainda não foi reduzido no ASAR;', '**O custo por frame ainda não foi reduzido no ASAR r3;');s+='''
## Continuação: renderer e build interno r5

A ampliação dos presets foi empacotada e testada no r5. No renderer, width/height do canvas só são escritos quando mudam; o contexto é reiniciado explicitamente para limpar clipping, alpha, transformações e pixels. Em100 pinturas com geometria fixa, o r2 teve202 alterações de atributos e o r5 teve0. Uma mudança real de resolução teve1 atualização. Pixels e geometria ficaram idênticos, mesmo após contaminação intencional do estado do contexto. Isso mede resets evitados; não mede alocação de GPU nem FPS.

| r5 ASAR | Pinturas | Recálculos | Mediana frame CPU(ms) | Soma CPU(ms) |
|---|---:|---:|---:|---:|
'''
for m in json.loads(Path('artifacts/v08-input-performance-r5-asar.json').read_text())['metrics']:s+=f"| {'In Game' if m['inGame'] else 'Normal'} | {m['frames']} | {m['layouts']} | {statistics.median(x['frameMs'] for x in m['samples']):.2f} | {sum(x['frameMs'] for x in m['samples']):.1f} |\n"
s+='''
A amostra r5 tem menos recálculos e soma CPU menor que r2; o tempo por frame continua alto. Atualização localizada permanece P0. Input, burst, foco, seleção, resize e troca de documento passaram novamente. Home com reinício, desenho de checkbox/input/scroll e renderer passaram no ASAR r5. Unitários finais305/305: v08-workspace-final-unit.log.

Binário interno: artifacts/internal-2026-10-23-r5/windows/Bedrock-UI-Studio-0.7.14-beta.3-windows-x64.exe. Tamanho116935103bytes. SHA256:323f8fc75c3c3c8806348b698173332de6ee98ae1ea290a1b420bf67a2b6f925. Launcher PE x86, aplicativo embutido PE x64; ambos NotSigned. Relatórios .security.json e .sha256 gerados pelo build. Assinatura/reputação não resolvidas, nenhuma varredura antimalware alegada. Não é release0.8.
''';report.write_text(s,encoding='utf-8')
header='''# Handoff intermediário —23/10/2026 — P0 workspace, build interno r5

**Retomar desta seção; o histórico abaixo foi superado quando houver conflito. P0 permanece WORKSPACE REDESIGN + IN GAME PERFORMANCE.** Não remover features, não reiniciar auditoria geral, não trocar prioridade por novos anexos sem instrução explícita. Esta etapa não conclui a0.8.

Estado da matriz:737 originais preservados +63 adendos =800 registros,34 grupos.692 Pendente;26 Em desenvolvimento;33 Testado;1 Validado;48 Não aplicável.751 não resolvidos. Zero erros de metadados; release REPROVADA. CTX-001..017 e NAV-001..014 registrados com fontes integrais e critérios específicos; novos módulos ainda pendentes após P0.

## Último trabalho real

- WORK-001/002/005/006: seis menus, ações frequentes por ícones/rótulos opcionais, mesmos handlers, modos estáveis, cinco ícones do preview e inventário contextual. Banco de comandos retém originais; Help tardio encaminhado. Viewbars reais ficam em Opções do preview, sem perder seus valores/listeners.
- WORK-003: Home e recentes pesquisáveis/lista/grade, histórico nativo limitado/persistente e reabertura autorizada com mesmo fluxo de pack/LANG. Sem miniaturas de projetos ainda; defaults continua indexando recursos no início.
- WORK-004: seis ferramentas de desenho + Desenhar no preview na janela de presets vanilla com contrato validado. Pai capturado, retângulo reverso, size/offset local, snap/Shift, Undo/Redo e exportação; checkbox/input/scroll reais testados. Grid/Stack regras unitárias sem offset absoluto, mas GUI completa e presets dinâmicos ainda faltam.
- WORK-007: bindings/input síncronos, RAF só para pintar, textarea/foco/seleção preservados, reposição por coordenadas canvas/resize/scroll, descarte na troca de documento. Corrigida remoção reentrante no blur. Renderer não redefine dimensões fixas:100 pinturas r2=202 mutações, r5=0, pixels/geométria iguais; resolução diferente atualiza uma dimensão uma vez. Ainda há recálculo global para texto/bindings.
- WORK-013: idioma e tutorial essencial único, sem níveis obrigatórios; mantém instalar/importar/adiar Samples. Download real/offline/falha ainda não validado.
- WORK-016: build r5 exerceu o hook de integridade/Authenticode. Launcher e payload NotSigned, sem certificado confiável configurado. Não afirmar ausência de malware nem solução do SmartScreen; nenhuma proteção desativada, exclusão/MOTW alterado ou upload a terceiros.

## Testes executados e evidências

-305/305 unitários finais: artifacts/v08-workspace-final-unit.log;4 focados após ampliar presets: v08-expanded-presets-test.log.
- Fonte: menus/Home/tutorial/desenho/input/arquivo compactado, logs v08-workspace-* e v08-expanded-draw-controls-ui.
- ASAR r5: renderer-reuse, Home com reinício, desenho nativo expandido e input/seleção/burst/resize/documento: logs v08-r5-*-ui.log. Arquivos de captura reais: v08-workspace-chrome-ui.png, v08-workspace-home-ui.png, v08-draw-controls-ui.png.
- ASAR r3: regressão real oito cenários Inventory/How to Play ×BR_RP/Ui+ ×normal/In Game,12 redraws pausados/caso; geometria/texto e hashes dos ZIPs originais preservados. v08-r3-workspace-real-addon-regression-ui.log e v08-r3-workspace-real-addon-stability-metrics.json. Não equivale a digitação em pack real nem Minecraft.
- Input comparável400 labels+edit_box,44 caracteres: r2 normal45 pinturas/44 layouts,18,1ms mediana; In Game44/44,17ms. R5 normal31/30,17,9ms; In Game32/32,19,35ms. Soma CPU In Game761,7→623,7ms, mas não usar isso como FPS/latência ou prova de otimização global. Field resize57px→0px. Burst100 eventos→1 pintura, valor imediato, fonte/revisão intactas. Ver V0.8_WORKSPACE_IMPLEMENTATION.md.
- Falhas intermediárias corrigidas: lookup de Fit em contêiner destacado durante boot; Help instalado após menus; CSS Home com contraste; teste usava array de open() como documento; espera Home precisava aguardar prepareOpen; remoção reentrante no blur. Testes antigos de importação/portátil foram adaptados explicitamente aos menus, sem monkeypatch de clique.

## Binário para revisão, ainda pré-0.8

artifacts/internal-2026-10-23-r5/windows/Bedrock-UI-Studio-0.7.14-beta.3-windows-x64.exe
116935103bytes; SHA256323f8fc75c3c3c8806348b698173332de6ee98ae1ea290a1b420bf67a2b6f925. Payload x64. R1/r2/r3/r4 preservados. R5 inclui ampliação dos presets e renderer; r3/r4 não incluem todas as mudanças posteriores. Fonte privada, sem commit/publicação/PR.

## Próxima ação exata

1. Continuar WORK-007 sem refazer inventário dos packs. Perfil de input real e resolução incremental: src/app.js sceneSignature/currentLayout/computeLayout/layoutOptions; src/layout.js layoutPass; src/input-preview.js. Toda mudança de texto/binding ainda invalida a cena inteira. Reutilizar índices/dependências e cache limitado preservando dependentes, controles de tamanho por conteúdo, factories e coleções; se não houver caminho seguro, fallback completo explícito. Não esconder trabalho com debounce nem perder caracteres/IME/cursor.
2. Repetir test/input-preview-performance-ui.js e test/renderer-reuse-ui.js no mesmo cenário, depois input real em Ui+/BR_RP com texto ligado a coleções/workbench. Executar serialmente para medir sem benchmark concorrente. Capturar custo por fase, recomputações, foco e geometria. Testes existentes pausados não são prova de input suave.
3. Continuar WORK-011/008: painéis/perfis e Monaco sob demanda com paridade. CodeMirror continua ativo, não substituído; preservar modelos/Undo/autocomplete/diagnósticos/docs/ref. WORK-006 janela separada/embutida ainda pendente; WORK-009 itens por arraste, WORK-013 Samples real, WORK-014 acessibilidade e WORK-015 regressão integral pendentes.
4. Desenho: ponto reutilizável DrawControls.armPayload(selection,payload); VanillaElements.prepareInsertion mantém presetContract/uniquePresetNames e referência nativa. Ampliar acesso categorizado/favoritos, desenho contínuo e validar Grid/Stack/coleções/templates em GUI sem destruir compartilhados.
5. Após P0, retomar CTX/NAV e todos os originais até EXE-0269. Scripts register/record/report deste ciclo são migrações pontuais; não executar cegamente se houver novos status/evidências. Regenerar render-v08.mjs/audit-v08.mjs após alteração; --release deve continuar falhando enquanto houver pendências.

A retomada única das16h foi executada e o agendamento removido nesta execução. Não existe nova retomada automática criada; não prometer continuação após encerramento sem mecanismo disponível. Nenhum pack/mundo original nem test/beacon-photo.js alterado. Raid Ui+ ainda sem confirmação do usuário no Minecraft.

## Histórico anterior (superado por esta seção)

'''
for name in ['V0.8_HANDOFF.md','V0.8_PROGRESS.md']:
 f=root/name;f.write_text(header+f.read_text(encoding='utf-8'),encoding='utf-8')
f=root/'V0.8_TEST_RESULTS.md';f.write_text('# Ciclo P0 workspace —23/10/2026\n\nResultados e limites completos em V0.8_WORKSPACE_IMPLEMENTATION.md;305/305 unitários finais e GUIs/ASAR descritos no handoff. Nenhum critério amplo foi promovido a Validado. Testes Minecraft/Samples rede/RAM/GPU/Monaco/docking ainda não executados integralmente.\n\n'+header.split('## Testes executados e evidências')[1].split('## Próxima ação exata')[0]+'\n\n## Histórico anterior\n\n'+f.read_text(encoding='utf-8'),encoding='utf-8')
f=root/'V0.8_BLOCKERS.md';f.write_text('''# Estado atual —23/10/2026, P0 workspace r5

Não há impedimento externo para continuar o P0. Pendências técnicas: recálculo global de input, custo por frame, Monaco, docking, janelas do preview, itens arrastáveis e regressão integral. Resets de canvas e posição/foco do campo foram corrigidos e testados; isso não valida suavidade universal. Não registrar pendências difíceis como impossíveis.

Distribuição: r5 NotSigned; identidade/serviço de assinatura confiável não configurados. Confirmar texto real/ThreatID no PC do usuário quando fornecido; sem evidência de varredura antimalware, reputação não avaliada. Não desativar Defender/SmartScreen nem criar exclusões/remover MOTW/falsificar confiança.

Samples: tutorial oferece instalação/importação/adiamento; fluxo de download/offline/falha ainda não testado neste ciclo. Raid no Minecraft segue não confirmada.0.8 REPROVADA por751 registros não resolvidos e grupos/instruções abertos, não por indisponibilidade de diretórios.

Retomada única16h executada, agendamento removido. Sem nova automação criada.

## Histórico anterior (superado quando houver conflito)

'''+f.read_text(encoding='utf-8'),encoding='utf-8')
