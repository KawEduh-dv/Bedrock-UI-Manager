# Ações e animações

Este guia mostra como ligar botões e toggles a animações e à visibilidade de outros controles sem digitar JSON. A prévia simula os eventos; o resultado precisa ser conferido no Minecraft.

## A. Botão que toca uma animação, sem digitar JSON

1. Abra **Ajuda → Tutorial de Ações e Animações**. Clique em **Preparar exercício temporário**. Isso cria outro documento; seu pack não é alterado.
2. Selecione **botao_abrir** na Hierarquia. No Inspector, expanda **Interações e dados**.
3. Clique no ícone **+**, cujo tooltip é **Adicionar ação**.
4. Em **O que este controle deve fazer?**, selecione **Tocar animação**.
5. Use **Buscar destino** e selecione **painel_menu** em **Elemento que será afetado**.
6. Em **Animação que será executada**, escolha **Nova animação · Mover painel**, **Nova animação · Fade-in**, **Nova animação · Fade-out** ou uma definição existente. Para um preset novo, ajuste **Duração da nova animação (s)**.
7. Confira origem, evento e destino no resumo e clique no ícone **Aplicar ação**. A conexão usa o mesmo evento no botão e no play_event da animação; o destino recebe a referência em anims, preservando sua geometria base. Não é inserido screen.enter automaticamente.
8. No Inspector do botão, clique em **Ativar controle na simulação**. Espere e clique outra vez. O exercício confirma conexão e repetição; somente abrir o assistente não conclui a aula.
9. Use **Arquivo → Salvar** para escolher nome e caminho na primeira gravação. Para outra cópia, use **Exportar cópia**. Use **Arquivo → Exportar UI e dependências para pasta** para levar recursos e registros necessários para uma nova pasta.
10. No Minecraft, a composição precisa estar integrada numa Screen que seja realmente aberta pelo jogo. Uma definição main isolada não abre uma Screen. Instale/ative o RP de teste, abra a Screen e teste clique, foco, repetição e fechamento.

Se não funcionar, confira se selecionou o botão correto e o destino correto, se os templates estão carregados, se o evento e o play_event coincidem e se o destino mantém a referência em anims. Não troque silenciosamente eventos de categorias ou respostas de formulário. A edição de uma cadeia existente cria uma cópia local dos segmentos, preservando a definição compartilhada.

## B. Toggle que mostra e oculta painel

1. Na Central de Aprendizado, abra **Toggle que mostra e oculta painel** e prepare o exercício temporário.
2. Selecione **toggle_menu**. No Inspector, abra **Interações e dados → Adicionar ação**.
3. Escolha **Mostrar ou ocultar outro elemento**, selecione **painel_menu** e aplique.
4. Clique em **Ativar controle na simulação**: o painel aparece. Clique novamente: desaparece. O exercício confere as duas transições após a criação do binding.
5. Salve e exporte como no tutorial A. A ligação persistida é de view: a origem fornece #toggle_state e o destino recebe #visible. Não é uma constante de simulação.
6. No jogo, o nome de view precisa existir e ser único no escopo. Em templates vanilla, o parâmetro $toggle_view_binding_name pode definir o nome do controle interno; o nome externo da instância nem sempre é a origem correta. Confira a composição resolvida e teste o contexto real antes de considerar a UI validada.

Se já existir um binding de #visible, mantenha Combinar com a regra existente (E) para conservar a condição anterior. Regras múltiplas ou estruturas dinâmicas não resolvidas exigem revisão. Nomes repetidos ou origem dinâmica não resolvida também exigem revisão.

## C. Efeitos de ativação e desativação

O assistente de toggle permite escolher **Tocar animação → Quando executar**, com opções **Ao ativar** e **Ao desativar** identificadas como dependentes de contexto e ainda sem validação nativa. O aplicativo simula essas transições. Isso não comprova que o Minecraft emite os mesmos eventos ao clicar em todo toggle. Os Samples também usam toggle_on_button/toggle_off_button em mapeamentos direcionais; não basta o nome da propriedade para deduzir sua semântica completa.

A alternativa documentada para o toggle é o binding de visibilidade do tutorial B. Para efeitos de entrada e saída por evento de botão, use dois botões independentes: conecte um a um fade-in/movimento de entrada e outro a um fade-out/movimento de saída, com o mesmo painel como destino. As referências de eventos diferentes coexistem em anims. Mesmo evento animando a mesma propriedade é recusado como conflito; propriedades diferentes podem responder juntas, sem prometer uma ordem sequencial. Teste cada botão e a repetição no aplicativo e depois no Minecraft.

## Exemplos

**Ajuda → Exemplos de interações** abre a biblioteca. Os exemplos de fade-in, fade-out e toggle-visibilidade possuem **Abrir exemplo no editor**, que cria uma cópia temporária. Eles usam texturas locais quando disponíveis e informam que a validação Minecraft está pendente. A documentação não embute os recursos do jogo no aplicativo.

## Criar a ligação diretamente na timeline

1. Selecione o destino e entre em **Animação**. Edite os keyframes e aplique a faixa ao controle. Uma faixa ainda em rascunho precisa ser aplicada antes de conectar um evento.
2. Na aba **Animação e keyframes** do Inspector, use o ícone **Reproduzir por evento** (nome no hover).
3. Pesquise e escolha o **Botão que inicia a animação**. Use o ícone **Conectar botão à animação**.
4. O aplicativo especializa a animação somente para aquele destino e usa o evento real do botão. As outras instâncias da definição original permanecem intactas. Undo desfaz a conexão inteira.
5. Volte a **Design**, ative o In Game e pressione o botão. Teste novamente após o término da animação. Salve/exporte e confirme no Minecraft; a ligação visual não comprova execução nativa.

No caminho inverso: selecione o botão → **Interações e dados** → **Adicionar ação** → **Tocar animação** → escolha destino e uma nova animação → ícone **Aplicar ação e editar na timeline**. O editor abre a faixa conectada no destino escolhido, mantendo offset/size do layout base.

## Escolher controles no preview e reiniciar ao fechar

1. Entre em Animação, selecione a faixa aplicada e use o ícone Reproduzir por evento ao lado de Evento de início.
2. Use Escolher origem no preview e clique no botão/toggle. Esc cancela. Em Mapeamento de entrada, pressed usa o clique; focused usa confirmação de foco, não passar o mouse.
3. Em Evento de fechamento ou reset, selecione o evento real da composição. Nos samples, telas como a do inventário usam screen_animation_reset. Novas animações são resettable:true; o JSON recebe reset_event quando há um evento selecionado/identificado. Não se inventa um evento de saída quando a tela não oferece um.
4. Conecte e teste abrir → clicar → fechar → reabrir → clicar. No Minecraft, recarregue o pack antes de repetir o ciclo.
5. Para toggle e painel: Adicionar ação → visibilidade → Mostrar quando Marcado ou Desmarcado → Escolher destino no preview. Shift escolhe o painel pai. Mantenha Combinar com a regra existente (E) para preservar condições anteriores.

Animações antigas com resettable:false permanecem intactas; controles destruídos por destroy_at_end não reaparecem apenas por reset.

## Posição inicial das animações novas

Resettable e reset_event sozinhos não garantem o reinício ao fechar e reabrir toda Screen: teste o ciclo no jogo.

Animações personalizadas novas começam e terminam no offset atual do Design. Use Aplicar ação e editar na timeline para mover um dos keyframes; o editor não inventa um deslocamento. Presets direcionais só deslocam quando você os escolhe explicitamente. No tutorial, minimize a dica para editar o Inspector e expanda novamente para acessar Voltar ao documento anterior.

## Corrigir uma relação de binding no depurador

Abra Ferramentas → Depurar interações. Na relação desejada, use o ícone Editar vínculo de dados; pesquise o controle de origem, revise a expressão e a propriedade afetada e use Aplicar alteração do binding. Remover somente este binding preserva as outras linhas. Undo/Redo desfaz/refaz a operação inteira. Relações herdadas oferecem Abrir origem do binding; não são convertidas silenciosamente em listas locais. Nomes repetidos exigem revisar o escopo.

Para o inventário/crafting, evite usar o mesmo evento de entrada em play_event, reset_event e end_event: o depurador agora sinaliza essa configuração para revisão. O aviso não constitui correção nativa automática. Animar entrada/saída por transições dos toggles de layout continua em investigação; não aplicar visible:false antes da animação de saída, nem destroy_at_end quando o mesmo painel deve voltar.

Para escolher nome/pasta do PNG ou GIF: ícone Exportar render ao lado de Salvar → configurar → ícone Exportar render → escolher destino na janela Salvar como do Windows.

## Eventos de toggle na prévia

No depurador, eventos que o aplicativo sintetiza ao alternar um toggle aparecem como somente simulação, mesmo com IDs como button.panel_on. O painel pode animar na prévia com esse evento; isso ainda não comprova que o contexto Minecraft o emita. Bindings de #toggle_state para #visible são um mecanismo separado e devem ser testados sem confundir visibilidade imediata com animação de saída. A saída não deve destruir um controle que precisa ser reaberto.

## Escolher ou retirar o evento de reset

Na timeline, selecione a animação e abra **Reproduzir por evento**. Em **Evento de fechamento ou reset**, o evento importado é mantido inicialmente. Para removê-lo da cópia vinculada, escolha **Sem evento extra de reset** e aplique. Isso não altera a definição compartilhada e aceita Undo/Redo. Eventos de segmentos seguintes não são apagados por essa escolha.

A ausência de reset_event não garante reinício ao reabrir a Screen: esse ciclo precisa ser testado na versão do Minecraft e na composição utilizada. Uma animação que destrói seu controle também não é recriada por limpar ou escolher um reset.

## Conectar uma animação existente preservando a outra transição

Selecione o botão, expanda **Interações e dados** e use o ícone **Conectar controle a outro elemento**. Em **Evento ou estado**, escolha a animação existente; selecione a definição em **Animação de destino** e o painel na hierarquia de destinos. A animação precisa esperar o mesmo identificador configurado no botão.

Aplicar a conexão preserva o offset do Design e a animação do evento oposto. Se dois vínculos disputarem a mesma propriedade pelo mesmo evento, o aplicativo pede que você revise a conexão existente. Mapeamentos ignorados não contam como origem; confirmação focused usa a entrada button.menu_ok. Esses vínculos ainda precisam ser testados na Screen e na versão reais do Minecraft.


## Exercício de entrada e saída

Na Home, abra a Central de Aprendizado, procure **Ativar e desativar com efeitos**, clique em Começar e prepare o exercício temporário. O painel de dica explica como ligar Abrir ao painel pela animação entrada e Fechar ao mesmo painel pela animação saida, usando Interações e dados → Adicionar ação. Teste Abrir, Fechar, Abrir, Fechar. O exercício confere as conexões e a ordem de ativação. O documento original é restaurado ao sair.

Os dois botões são um exercício de conexões/eventos configurados; não comprovam os eventos on/off de um toggle nativo nem o reset ao reabrir uma screen Minecraft. Esses casos continuam pendentes de validação no jogo.

## Exercício avançado

Na **Central de Aprendizado**, procure **Ações: conflitos e diagnóstico**, use **Começar** e **Preparar exercício temporário**. Minimize a dica para trabalhar no Inspector. O documento anterior fica preservado.

1. Selecione **botao_abrir**. Em **Interações e dados → Adicionar ação**, escolha **Tocar animação**, destino **painel_menu** e animação **deslizar**. Aplique.
2. Adicione outra ação ao mesmo botão e destino, escolhendo o preset de **fade-in**. As duas animações respondem ao mesmo evento, em canais diferentes: offset e alpha. Elas são simultâneas; a lista não significa uma sequência.
3. Tente adicionar **conflito_offset** ao mesmo botão e destino. O aplicativo deve impedir a aplicação, porque outro offset já responde ao mesmo evento. Cancele para conservar as conexões existentes.
4. Selecione **toggle_menu** e adicione **Mostrar ou ocultar outro elemento**, com **painel_menu** como destino. Use **Ativar controle na simulação** duas vezes para ocultar e mostrar o painel.
5. Volte a **botao_abrir** e use **Ativar controle na simulação** duas vezes. Espere o efeito entre os cliques. A posição base permanece [65,10]; o movimento configurado termina em [90,10].
6. Abra o ícone **Ver conexões e eventos**. Confira as três relações — dois canais de animação e um binding — e o evento do botão com seus dois receptores. O exercício só conclui após verificar a estrutura, os ciclos e a abertura deste diagnóstico no documento correto.

Expanda a dica para **Voltar ao documento anterior**. Não salve sobre um pack real durante o exercício. Para usar a ideia em seu projeto, crie as mesmas conexões no documento desejado, salve uma cópia, exporte as dependências e teste no Minecraft. A conclusão desta aula comprova o exercício do aplicativo; não valida automaticamente eventos de toggle, reset ao reabrir ou qualquer Screen nativa.
