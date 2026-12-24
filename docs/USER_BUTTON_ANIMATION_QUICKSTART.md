# Botão ou toggle acionando animação

1. Selecione o botão ou toggle na prévia ou na Hierarquia. No Inspector, expanda **Interações e dados** e use **Configurar novas ações e bindings**.
2. Abra **Botão → Tocar animação em outro controle** ou **Toggle → Tocar animação em outro controle**. Para toggle, escolha **Ao ativar** ou **Ao desativar** em **Estado que dispara a animação**.
3. Escolha o controle de destino e uma animação existente. A lista distingue instâncias com o mesmo alias pelo caminho.
4. Clique **Preparar ação de animação**, confira o JSON proposto e clique **Aplicar ações**. O aplicativo cria uma cópia local da animação e o vínculo nativo, preservando a definição original. Undo desfaz a transação.
5. Entre no **In Game** e pressione o controle. Para repetir um evento de toggle, alterne o estado e volte ao estado configurado. Salve/exporte e confirme no Minecraft da versão-alvo.

Para criar a animação primeiro: selecione o destino, entre em **Animações**, escolha a faixa/propriedade e edite os valores nos tempos desejados. O caminho de ancestrais no topo do Inspector permite selecionar o pai; o ícone de retorno tem tooltip **Voltar ao contêiner**. **Sair de Animações** retorna à edição sem fechar o arquivo.

## Eventos existentes e limites

Um handler existente é reutilizado e preservado. Outros controles ligados ao mesmo evento também podem responder: a ferramenta informa esse compartilhamento. Ela não transforma um evento compartilhado em evento exclusivo silenciosamente.

Animações com cadeia next ou dados dinâmicos não resolvidos continuam exigindo edição na origem/avançada; a ferramenta não reescreve essas dependências por suposição. Ações sobre bindings arbitrários, troca de screen ou gameplay precisam de mecanismos reais disponíveis no contexto.

## Teste no jogo

A prévia simula os eventos. Frames, reset de cadeias e o escopo dos eventos no Minecraft só se confirmam no jogo, na versão que você quer atingir.

Para editar propriedades sem sair do modo Animações, consulte [Inspector em Animações](ANIMATION_INSPECTOR_GUIDE.md).
