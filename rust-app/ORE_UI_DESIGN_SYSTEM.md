# Design system do Bedrock UI Manager

## Estado

Redesign em implementação na branch `codex/ore-ui-redesign`, criada sobre a beta.9. A beta.10 é o primeiro lote incremental. Além dos testes iniciais de CSS injetado em perfis isolados, o executável compilado carregou o arquivo central e passou no atlas de editor/seis menus/quatro diálogos e em 20 casos de viewport/escala emulados. O redesign completo e o novo editor DDUI ainda não estão concluídos.

## Referências e decisões

- Dossiê independente fornecido: PDF de 12 páginas, HTML e tokens CSS de 14/11/2026. Cópias de trabalho e páginas renderizadas ficam em `artifacts/ore-ui/reference/`; os originais em Downloads foram preservados. O ZIP mencionado não estava presente na raiz nem em Downloads; os três arquivos equivalentes estavam disponíveis.
- Captura oficial examinada: [Creating “Create New World”](https://www.minecraft.net/en-us/article/creating-create-new-world), com cabeçalho claro, painéis cinza, botões segmentados e verde semântico. A imagem direta de Settings retornou HTTP403; não foi contornado o bloqueio. As imagens ilustrativas do PDF não são prova independente de uma captura oficial atual.
- [Mojang/ore-ui](https://github.com/Mojang/ore-ui) fornece infraestrutura web; não é uma biblioteca pronta dos componentes visuais do jogo. O app continua Tauri/Rust + frontend HTML/JavaScript em WebView2.
- Preferência explícita posterior do usuário: **não usar muitas superfícies claras no tema escuro**. Portanto, o modo escuro usa cabeçalhos e controles em cinza escuro; os cabeçalhos claros ficam no modo claro. A gramática de bordas, relevo curto, estados e verde semântico é preservada.
- Os valores CSS são uma interpretação para desktop, não valores oficiais da Mojang. Não alterar as cores do canvas, texturas ou JSON do projeto para combinar com o tema do aplicativo.

## Fonte central

`ore-design-system.css` define os tokens `--ore-*`, aliases para componentes existentes e estados de controles. `prepare-rust-frontend.cjs` copia esse arquivo e o carrega após a folha do renderer distribuído. O frontend recuperado é mantido: não recompilar o fonte Electron local desatualizado para substituir o runtime Rust.

Próximas telas devem usar tokens, `button.primary`, `button.danger`, atributos nativos `disabled`/`aria-pressed`/`aria-invalid` e os controles/ações já existentes. Não duplicar handlers de salvar, exportar, desfazer, abrir arquivos ou monitorar recursos para criar uma variante visual.

## Componentes e estados

Adaptadores centrais para botões elevados, botões de ícone, navegação plana, abas/segmentos, campos, checkbox/radio, árvore, barras, cartões, menus, diálogos, progresso e avisos. O verde identifica ação primária ou seleção; foco usa contorno de alto contraste. A tipografia usa a fonte legítima já resolvida pelo app, com fallback Segoe UI/Arial. A prévia do Minecraft mantém seu próprio sistema tipográfico.

Movimento: transições curtas; `prefers-reduced-motion` e as opções reduzido/desligado do aplicativo suspendem animações. Capturas finais dos testes usam `animations: disabled` para registrar o estado concluído, sem confundir a transparência inicial da animação com a aparência permanente.

## Inventário de migração

- Shell: cabeçalho/menu Arquivo–Ajuda, abas de arquivos, toolbar, modos Visual/Dividido/JSON/Design/Animação, atividade lateral e rodapé.
- Editor: explorador e árvore, canvas e ferramentas, Inspector/simulador, diagnósticos, animações/timeline e código Monaco.
- Fluxos auxiliares: início/recentes, configurações/manutenção, recursos/biblioteca vanilla, texturas/paleta/editor de imagens, estrutura do arquivo, componentes/presets, variáveis/bindings/contextos, criação/importação/exportação, aprendizagem/diagnóstico/recuperação, entidades/HTML-CSS.
- Diálogos nativos do sistema de arquivos são fornecidos pelo Windows e não recebem CSS; precisam manter comportamento e legibilidade do sistema.

## Validação em andamento

Antes/depois do editor e dos seis menus principais capturados na janela real, sem erros de página. Primeiro passe revelou excesso de branco e contraste ruim em controles planos; o usuário pediu redução de áreas claras e a paleta escura foi ajustada. Configurações, estrutura do arquivo, seletor de texturas e recursos também foram abertos/capturados. Configurações tiveram labels sobrepostas no primeiro passe e agora usam uma opção por linha, com o controle à direita. Ainda faltam as demais telas auxiliares, estados e contraste automatizados, matriz de resoluções/escala, regressões funcionais e nova build final. Não apresentar esta etapa como redesign completo.
