# Botão ou toggle que toca uma animação

1. Crie ou escolha a animação do elemento que será movido, incluindo seus keyframes.
2. Volte a Design e selecione o botão ou toggle que vai dispará-la.
3. No Inspector, expanda **Interações e dados** e clique no ícone **+ Adicionar ação**. O menu direito **Editar ações e dados** também leva à seção.
4. Escolha **Tocar animação**, o **Elemento que será afetado** e a **Animação que será executada**. Para toggle, escolha **Ao ativar** ou **Ao desativar**.
5. Revise a relação mostrada e clique no ícone de aplicar. Uma cadeia next com vários keyframes é copiada para definições locais; os originais compartilhados ficam preservados.
6. Ligue o In Game do Studio e clique. Após terminar, clique outra vez para testar a repetição. Use Undo/Redo para conferir a alteração como uma operação.
7. Salve/exporte e teste no Minecraft com o evento do contexto real. Não substitua handlers nativos de categoria/inventário para conseguir apenas uma animação. O Studio preserva mapeamentos existentes e não abre qualquer screen arbitrariamente.

Em **Ajuda → Biblioteca de referência offline**, procure **Botão → animação com vários keyframes**. O exemplo possui botão clicável e duas etapas, podendo reiniciar após concluir. A demonstração é isolada e não modifica seu arquivo.

Limites atuais: o fluxo foi validado no Studio, incluindo salvar/reabrir, cadeias, loops e namespaces externos. O evento específico para repetir ao entrar no inventário de dois painéis ainda não foi comprovado no Minecraft. O erro de leitura EPERM registrado pela REA não permite inferir o contrato nativo.
