# Suporte Ore UI / JSON UI — beta.10

Esta matriz descreve capacidades entregues, não o objetivo completo do novo editor. Atualizada em 14/11/2026. O port Tauri/Rust ainda é parcial.

| Tecnologia / recurso | Situação entregue | Limite |
|---|---|---|
| Editor JSON UI Legacy | Edição, hierarquia, Inspector, prévia aproximada, animações e exportação já existentes | Compatibilidade não equivale a executar o motor do Minecraft |
| Estrutura completa do JSON | Reordenação entre irmãos, guias e Undo preservando trechos originais | Reparenting usa a hierarquia de controles; não reescrever conteúdo não editado |
| Tema do aplicativo inspirado em Ore UI | Tokens e adaptadores centrais; tema escuro com superfícies escuras e variante clara | Valores interpretados para desktop, não tokens oficiais da Mojang |
| HTML/CSS local | Edição, salvamento/backup e prévia sem scripts | Protótipo visual; não substitui Ore UI vanilla |
| DDUI CustomForm / MessageBox / Observables | Novo editor visual e exportador ainda não implementados nesta build | Não anunciar o editor HTML como DDUI funcional |
| Server UI Action/Modal/Message | Recursos relacionados a Action Forms/JSON UI existentes | Não equivale ainda a importador/exportador visual geral de Script API Forms |
| Ore UI Vanilla Studio | Dossiê, investigação e planejamento; galeria editável ainda não entregue | Nenhuma substituição verificada de menus nativos do jogo |
| Universal UI Document Model e conversões | Ainda não implementados | Não forçar layout absoluto de JSON UI em componentes DDUI com layout gerenciado |
| Addon DDUI + teste dentro do jogo | Ainda não implementado/testado | Abrir um preview no app não comprova execução no Minecraft |

## Fontes verificadas para a próxima etapa

- [Introdução ao DDUI, Microsoft Learn](https://learn.microsoft.com/en-us/minecraft/creator/documents/scripting/intro-to-ddui?view=minecraft-bedrock-stable): reatividade, CustomForm, MessageBox e Observable*; difere dos formulários estáticos ActionFormData/ModalFormData/MessageFormData.
- [CustomForm, Microsoft Learn](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/customform?view=minecraft-bedrock-stable): construtor recebe jogador e título; controles usam callbacks e Observables. Há assinaturas explicitamente em pré-release, mesmo na página com seletor stable. Conferir pacote de tipos e versão exata antes de gerar código.
- [Mojang/ore-ui](https://github.com/Mojang/ore-ui): infraestrutura pública não representa todo o código visual interno do jogo.
- [Creating Create New World](https://www.minecraft.net/en-us/article/creating-create-new-world): referência visual e pesquisa de UX. Preferência do usuário para esta adaptação: poucas superfícies claras no tema escuro.

## Requisitos seguintes registrados

O novo prompt completo está no anexo `4ffe9068-27da-4ee1-ad21-695d00aca911`. Priorizar: modelo multiformato versionado, editor DDUI sem código, preview interativo, presets úteis, bindings e geração de addon por APIs verificadas. Depois: importação AST não destrutiva, fluxo de menus, conversões com relatório, 25 templates e galeria vanilla explicitamente classificada como protótipo quando não exportável. Os testes A–G exigem separar validação no app da validação real no Minecraft.

Uma release incremental de tema e correções não conclui esse escopo.
