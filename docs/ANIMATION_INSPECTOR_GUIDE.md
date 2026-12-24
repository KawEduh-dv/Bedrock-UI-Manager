# Inspector no modo Animações

No topo do painel direito, depois do caminho de pais, há dois ícones com tooltip:

- **Animação e keyframes**: nome, eventos, curva, duração e configuração da faixa.
- **Propriedades do controle**: o mesmo Inspector usado na edição normal, dentro do modo Animações.

## Editar um keyframe pelas propriedades

1. Selecione o controle no preview, no dropdown ou no caminho de ancestrais.
2. No transporte da timeline, escolha **Editar keyframe** e posicione o playhead no tempo desejado. Em janela estreita, a barra fica numa linha só e os controles que não cabem, como este menu, ficam no botão **⋯** (Mais controles da timeline).
3. Abra o ícone **Propriedades do controle** e edite offset, size, alpha, color, UV ou clip_ratio, quando permitido pelo tipo do controle.
4. Enquanto digita, valores válidos afetam apenas a prévia. Confirme saindo do campo; em campos JSON como color, use Ctrl+Enter.
5. Um frame já existente nesse tempo é editado. Caso não exista, Auto-key permite criá-lo. Com Auto-key desligado, o editor mantém o arquivo intacto e informa que falta um frame.

A primeira edição por este Inspector especializa a faixa no controle atual, preservando a definição compartilhada e seus outros usos. A operação grava definições e referências nativas, sem uma propriedade fictícia keyframes no JSON. Undo/Redo desfaz/refaz a transação.

O Inspector lê diretamente o valor gravado quando o playhead coincide com um frame; evita exibir resíduos de interpolação no campo. O foco é mantido ao usar repetidamente as setas de um campo numérico.

## Editar o layout base

Escolha **Editar layout base** para alterar texto, textura, camada, âncoras, bindings e outras propriedades sem um canal de animação. Os campos sem canal ficam indisponíveis em Editar keyframe para impedir uma alteração acidental do layout.

O modo base mantém o comportamento do Inspector normal, inclusive origem/herança e os escopos permitidos. Substituir uma referência @ de propriedade por um literal remove esse vínculo de animação; o aplicativo não deve reaplicá-lo silenciosamente na prévia.

Controles gerados por factories/coleções e propriedades com expressões avançadas continuam exigindo o escopo/template apropriado. Uma operação não resolvida deve apresentar a limitação e preservar o arquivo. Fluxos complexos e arraste de todas as combinações de unidades ainda precisam de validação mais ampla.

## Navegar sem sair de Animações

O caminho superior permite selecionar um pai ou outro ancestral. O ícone **Voltar ao contêiner** faz o retorno direto. Navegar não transfere a faixa ativa para outro controle nem modifica JSON. Ao editar uma propriedade do novo controle, a operação cria/seleciona a faixa desse controle, preservando a anterior.

Para sair de Animações, clique na aba **Design**, ao lado de **Animação** na barra acima da prévia, ou clique com o botão direito na régua de tempo da timeline e escolha **Sair de Animações**. A saída restaura o Inspector e a Hierarquia normais com os dados atuais. Esses painéis ocultos não precisam ser reconstruídos a cada edição de keyframe.

A prévia continua sendo uma simulação. O teste dentro do Minecraft depende da tela, dos eventos, dos bindings e da versão-alvo.
