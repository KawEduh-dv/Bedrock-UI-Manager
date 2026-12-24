from pathlib import Path
import json,statistics
p=Path('docs/development')
rows=json.loads((p/'V0.8_REQUIREMENTS.json').read_text(encoding='utf-8'));g=json.loads((p/'V0.8_FUNCTIONAL_GROUPS.json').read_text(encoding='utf-8'))
for r in rows:
 if r['id']=='WORK-004':
  r['files']+=['src/vanilla-elements.js','src/preset-contract.js'];r['implementation']+=' A janela de presets vanilla oferece Desenhar no preview: usa o mesmo contrato/parâmetros/referências da inserção, capturando o pai e o payload antes do gesto. Checkbox, caixa de texto e painel de rolagem reais passaram por mouse e exportação.';r['remaining']='Ainda testar todos os presets/HUD/coleções em seus contextos compatíveis, GUI Grid/Stack, desenho contínuo e edição herdada; falta acesso rápido categorizado a todos os instrumentos.';r['evidence']+=['artifacts/v08-expanded-draw-controls-ui.log','artifacts/v08-expanded-presets-test.log'];r['testResult']='PASS no subconjunto: seis ferramentas básicas e presets nativos checkbox/input/scroll desenhados com referências preservadas, size/offset do gesto e export/save/reopen. Não valida todos os presets/contextos.'
 if r['id']=='WORK-015':r['evidence']+=['artifacts/v08-r3-workspace-real-addon-regression-ui.log','artifacts/v08-r3-portable-launch-ui.log'];r['implementation']+=' No ASAR r3, oito cenários de inventário/How to Play ×BR_RP/Ui+ ×normal/In Game mantiveram geometria/texto em12 redraws pausados cada, com hashes dos ZIPs originais preservados. Launcher portátil abriu sem servidor e passou estado/Undo/Redo/variáveis/animações.'
 if r['id']=='WORK-007':r['remaining']+=' Próximo ponto concreto: src/app.js currentLayout/sceneSignature recompõe cena quando bindings/texto mudam; preservar dependentes com atualização localizada, não mascarar com debounce.'
for file,data in [('V0.8_REQUIREMENTS.json',rows),('V0.8_FUNCTIONAL_GROUPS.json',g)]: (p/file).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
f=Path('artifacts/v08-r3-workspace-real-addon-stability-metrics.json');d=json.loads(f.read_text());d['scope']='ASAR r3 Windows x64: paused redraw stability; not live-input performance, Minecraft fidelity, initial-open latency or all dynamic states.';f.write_text(json.dumps(d,indent=2)+'\n')
report='''# P0 — Workspace e In Game — implementação intermediária de23/10/2026

A prioridade permanece P0. Nenhum grupo amplo está validado; este relatório registra comportamento implementado e evidência limitada, preservando as pendências.

## Interface real

- Seis menus e uma faixa de ações frequentes com ícones, nomes acessíveis, rótulos opcionais e teclado. Os comandos originais continuam com os mesmos handlers; ações secundárias são encaminhadas pelos menus. A Ajuda adicionada após inicialização é encaminhada também.
- Visual/Dividido/JSON/Animações continuam na faixa principal. Cinco controles de preview reutilizam In Game/maximizar/ajustar/opções/simulação; inventário aparece com slots. Segunda janela e In Game embutido ainda pendentes.
- Home tem criação vazia, abertura de JSON/pack/ZIP/MCPACK/MCADDON, recursos e aprendizado, busca e lista/grade. Recentes nativos limitados a40 persistem entre reinícios e só reabrem caminhos registrados. Contexto/LANG reutilizam o mesmo fluxo da abertura normal. Defaults ainda indexa recursos no início: não declarar inicialização otimizada.
- Panel/Image/Label/Button/Grid/Stack podem ser desenhados com pai capturado, coordenadas relativas, retângulo reverso, snap/Shift, overlay transitório e Undo/Redo. Presets vanilla disponíveis também têm Desenhar no preview, mantendo contrato/referência/parâmetros. Checkbox, input e scroll foram testados. Grid/Stack têm testes de regras nativas; validação GUI completa ainda pendente.
- Tutorial inicial oferece idioma e sequência essencial única, sem exigir nível. Mantém instalar/importar/adiar Samples e módulos aprofundados na Ajuda. Instalação real/offline/falha durante tutorial não exercitada neste ciclo.

![Menus e preview](../../artifacts/v08-workspace-chrome-ui.png)
![Home real](../../artifacts/v08-workspace-home-ui.png)
![Controles desenhados](../../artifacts/v08-draw-controls-ui.png)

## Input: resultado medido e limite

Textarea nativa é preservada com seleção/foco. Estado e bindings são síncronos; só a pintura é agrupada por RAF. O campo acompanha a transformação real do canvas em resize/scroll e é encerrado na troca de documento; listeners/observer são removidos. Corrigida remoção reentrante provocada por blur, descoberta no teste de troca de documento.

Mesma fixture:400 labels estáticos, edit_box e label dependente;44 caracteres reais com delay1ms. Amostras locais, sem controle estatístico de carga externa. Tempos abaixo são trabalho de layout/pintura instrumentado, não FPS nem latência ponta a ponta.

| Execução | Modo | Pinturas | Recálculos | Mediana frame CPU(ms) | Soma CPU(ms) |
|---|---|---:|---:|---:|---:|
'''
for label in ['baseline-r2','workspace-input','r3-asar']:
 d=json.loads(Path('artifacts/v08-input-performance-'+label+'.json').read_text())
 for m in d['metrics']:report+=f"| {label} | {'In Game' if m['inGame'] else 'Normal'} | {m['frames']} | {m['layouts']} | {statistics.median(s['frameMs'] for s in m['samples']):.2f} | {sum(s['frameMs'] for s in m['samples']):.1f} |\n"
report+='''
Baseline normal desalinhava57px após resize; correção e ASAR tiveram0px, com foco mantido. Cem eventos de composição no mesmo ciclo produziram uma pintura e binding final imediato; troca de documento remove o campo. JSON/revisão preservados.

**O custo por frame ainda não foi reduzido no ASAR; o In Game não está validado como otimizado.** No ASAR a soma CPU In Game ficou praticamente igual ao baseline. Atualização incremental de dependências e perfil em campos reais continuam como P0, sem esconder esse limite com debounce ou métricas de redraw em pausa.

## Evidência executada

-305/305 unitários: artifacts/v08-workspace-full-unit.log. Após ampliar presets, foco em desenho/progresso: artifacts/v08-expanded-presets-test.log.
- GUI fonte: menus, Home com reinício, tutorial, desenho, digitação/seleção/burst/resize/troca de documento, importação ZIP/MCPACK/MCADDON e BP-only. Logs v08-workspace-*, v08-expanded-draw-controls-ui e v08-input-performance-current-ui.
- ASAR r3: menus, Home com reinício, desenho básico e input: v08-r3-*-ui.log.
- ASAR r3: oito cenários reais,12 redraws pausados/caso, inventário e How to Play dos dois packs, normal/In Game. Geometria/texto e hashes originais preservados. Isso não testa input real nem Minecraft.
- Portátil r3 abriu sem dev server e passou estados, Undo/Redo, variáveis e animações: v08-r3-portable-launch-ui.log. Harness atualizado para acessar comandos pelos menus/opções reais; tentativas antigas com seletores do layout anterior falharam e não foram contadas como produto aprovado.

## Escopo ainda aberto

Monaco continua pendente; o editor existente foi preservado. Também faltam docking/perfis completos, mais ferramentas/categorias/favoritos, simulação de itens por arraste, prévia em janela separada, instalação Samples validada no tutorial e regressão integral. Contextos CTX-001..017 e navegação NAV-001..014 foram registrados com fontes integrais, critérios e arquivos reais sem substituir os737 IDs originais; implementação completa desses anexos ainda pendente após P0.

Nenhum teste novo no Minecraft. Raid Ui+ continua sem confirmação do usuário no jogo. Nenhum arquivo original de pack/mundo foi alterado nem test/beacon-photo.js. Nenhum commit/publicação;0.8 continua bloqueada pela auditoria.
'''
(p/'V0.8_WORKSPACE_IMPLEMENTATION.md').write_text(report,encoding='utf-8')
