**Bedrock UI Studio — build interna R59**

Nova build de testes para Windows x64, ainda na versão interna **0.7.14-beta.3**.

• Edição de relações no depurador: trocar a origem, a expressão e o destino de um binding, ou remover somente aquela relação.
• Proteção de herança: bindings herdados oferecem acesso à origem, sem copiar silenciosamente toda a lista para a instância.
• Undo/Redo testado nas alterações de vínculos.
• Diagnósticos para animações que usam o mesmo evento para iniciar/resetar ou que emitem novamente o próprio evento de início ao terminar.
• Novas animações personalizadas de offset começam na posição do Design, sem deslocamento arbitrário.

**Validação:** 531 testes unitários passaram, 1 foi ignorado; executável portátil abriu e passou nos testes GUI de bindings, texturas por estado, Undo/Redo, variáveis e editor integrado de animações.

**Ainda em desenvolvimento:** entrada/saída repetível do painel lateral de inventário/crafting e validação do reset no Minecraft. O preview não comprova execução no jogo. Esta build **não é a 0.8 final**.

O executável ainda não possui assinatura digital; avisos de reputação do Windows/Edge podem aparecer.

**Capturas anexas:** edição de binding, relação após aplicar e proteção de binding herdado — obtidas no executável R59 com um documento temporário de teste.

Download: anexar o arquivo `Bedrock-UI-Studio-0.7.14-beta.3-windows-x64.exe` da pasta R59 ou adicionar seu link de distribuição.
