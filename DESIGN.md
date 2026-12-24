# Bedrock UI Manager — integração incremental

R66 interna usa Bedrock UI Manager nas superfícies públicas principais. Strata UI permanece proposta alternativa. A identidade interna bedrock-ui-studio foi preservada para manter o diretório de dados existente. Preservar appId `local.bedrock.ui.studio`, dados locais e identificadores de projetos. Especificação integral: docs/development/UI_MANAGER_SOURCE.md.

## Arquitetura atual observada

- Electron: main.cjs e preload.cjs expõem operações locais por IPC. io.cjs faz leitura/varredura. O renderer carrega dist gerado por Vite; alterar src sem reconstruir dist não atualiza a aplicação.
- src/app.js coordena documentos, abas, seleção, modo Visual/Dividido/JSON, Undo/Redo e persistência. src/model.js mantém Document/Registry e origens herdadas.
- src/layout.js resolve templates, bindings, factories, coleções, grids e stacks; src/renderer.js pinta a cena Canvas2D. src/preview-camera.js controla câmera separada do JSON exportado.
- src/reactive.js, expression.js e índices/dependências apoiam atualização localizada. preparation/workers e caches existentes devem ser reutilizados.
- Monaco integrado e seus modelos permanecem a base de edição de código. WorkspaceLayout e WorkspaceChrome organizam painéis e comandos; a barra de atividades R63 é parte desse workspace.
- Ações, conexões, depurador e LearningCenter compartilham os mesmos documentos; não substituir por segundo sistema de eventos.
- Assets, texturas, LANG, UI Defs, presets, inventário/cenários, pixel art, nine-slice, animações, exportação e referências permanecem disponíveis. Inventário é de módulos existentes, não certificação de funcionamento integral: a matriz e testes registram as lacunas.

## Integração prevista, sem execução arbitrária

1. PackLinker recebe manifests e candidatos de raízes conhecidas; associa por UUID/versão comprovados e armazena escolha manual. Limites de profundidade e origem por pack são obrigatórios. Não buscar o disco inteiro.
2. Explorer reutiliza leitura de arquivos e abas, com árvores RP/BP independentes. HTML/CSS/JS precisam de tipos de documento próprios; JSON UI continua no motor atual.
3. ScriptUIParser reutiliza Acorn já instalado, com posições AST e imports/aliases reais. Chamadas desconhecidas permanecem expressões simuláveis, sem avaliação no processo principal.
4. HBUIPreview deve usar uma superfície isolada, recursos locais autorizados, CSP e APIs de bridge controladas. Não usar nodeIntegration nem reduzir as proteções do Electron. Importar pack não executa scripts.
5. Perfil Gameface, rotas e hashes contêm versão, origem e grau de evidência. Chromium e mock DDUI não comprovam comportamento Minecraft. content.zipe somente experimental e por ativação explícita.
6. Histórico, exportação transacional e watch externo são compartilhados; alteração externa com rascunho deve apresentar conflito. Nunca substituir UUIDs/arquivos originais silenciosamente.

## Referências visuais

Consultar a organização e estados Ore UI indicados pelo usuário. Fonte local Ore-UI-Customizer-App beta.32 disponível, somente leitura; repositório público consultado. Não importar plugins ou scripts do Customizer para dentro do aplicativo por executar o projeto. Não copiar marca/imagens do Minecraft ou dos outros editores. Figma não ficou acessível pela ferramenta web; referência da Minecraft Wiki bloqueou o crawler. Ainda falta a inspeção visual completa da guia antes de afirmar aderência de design.

## Ordem ativa e limites

Primeiro regressões R63 e fidelidade reproduzida, incluindo escala por resolução. Em seguida fundação da especificação nova, preservando a P0 de ações/animações e todos os requisitos anteriores. MANAGER-001 a MANAGER-019 registram o escopo novo. Nenhum módulo HBUI/DDUI foi declarado implementado por este documento. Release 0.8 continua bloqueada pela auditoria integral.

## Base R66 implementada

PackLinker associa manifests por UUID e versão exata, limita candidatos próximos e expõe os BPs vinculados para análise estática. Falta associação manual persistente e explorer unificado. Os quatro arquivos de ore_ui fornecidos não demonstram vínculo UUID entre o BP e os RPs, portanto não foram associados por suposição.

A reestruturação de animação e suas limitações estão em docs/development/ANIMATION_ARCHITECTURE.md. HBUI/Ore UI HTML/CSS/JS ainda não possuem editor/preview integrado validado. O novo nome e o vínculo RP/BP não significam que esse módulo já esteja pronto.
