# Como usar os novos fluxos da r32

## Editar qualquer textura de um controle

No Inspector, clique na miniatura com lápis. Para botão/toggle, abra Texturas por estado e clique no lápis da imagem certa: normal, hover, marcado ou desmarcado. Também é possível abrir pelo lápis da galeria ou por duplo clique no arquivo do Explorer. A ação usa a imagem real do estado, não uma imagem genérica do botão.

A paleta fica à esquerda do canvas. Extraia cores da imagem ou importe uma paleta `.gpl`. Os quatro ícones do seletor alternam quadrado, círculo, triângulo e esfera. Ajuste matiz/transparência, RGB/HSV ou `#RRGGBBAA`. O pincel recebe a mesma cor. Passe o mouse nos ícones para ver nomes/atalhos.

Pressione M para selecionar uma região e arraste o retângulo. Arraste dentro dele para mover; Shift+arraste cria outra seleção. Setas movem1pixel. Ctrl+C/X/V copia/recorta/cola internamente, inclusive em outro rascunho. Delete limpa os pixels selecionados. Use os ícones de flip e giro na seção Seleção; Esc remove a seleção antes de fechar. Pincel e fill respeitam a região. Ctrl+Z desfaz um gesto inteiro.

No rodapé, digite `textures/ui/meu_botao.png`. Salvar cópia cria PNG e metadados sem substituir o original. Salvar cópia e aplicar também muda a referência do controle, com Undo. Caminhos existentes são recusados: escolha outro nome. Salvar projeto com camadas preserva edição; PNG sozinho é achatado.

Ative Nine-slice, arraste suas quatro guias e clique no ícone de expandir a prévia. Arraste bordas/canto ou escolha os formatos prontos para testar. Isso muda só o tamanho da demonstração; o controle e o pack não são redimensionados automaticamente.

## Um botão toca animação em outro elemento

1. Crie/abra uma animação compatível na timeline e volte à edição normal.
2. Selecione o botão no preview. No Inspector, expanda Interações e dados e clique no + (Adicionar ação). Pelo botão direito, Editar ações e dados chega à mesma seção.
3. Escolha Tocar animação, o elemento afetado e a animação. Clique no ícone de aplicar. Para toggle, escolha Ao ativar ou Ao desativar.
4. O Studio gera evento, play_event e vínculo nativos, usando uma cópia local da animação. Ctrl+Z desfaz a conexão inteira.
5. Teste na simulação e no contexto do Minecraft. Handlers do jogo, cadeias next e animações com valores dinâmicos ainda têm limites explícitos; não se exporta JavaScript de simulação.

Para fechar a tela, use um botão e escolha Fechar esta UI. O destino é `button.menu_exit`, que precisa ser tratado pela tela. Se já houver outro evento de seleção, o assistente pede revisão em vez de apagá-lo silenciosamente.

Para mostrar um painel com um toggle, escolha Mostrar ou ocultar outro elemento e o destino. O Studio liga `#toggle_state` a `#visible`. Para levar texto de um edit_box para label, escolha Enviar texto para um label. Isso não significa escrever qualquer binding arbitrário do Minecraft; as fontes e propriedades precisam existir naquele contexto.

## Action Form completo por título

Na Home ou no menu Arquivo, abra Action Form por título. Digite exatamente o título enviado pelo BP, escolha faixa lateral e uma das três cores. O Studio cria um documento novo `server_form.json`; não substitui o arquivo existente do pack.

O roteador compara `#title_text`: título correspondente mostra o layout próprio; outro título conserva `server_form.long_form` vanilla. Modal Form mantém `custom_form`. O corpo vem de `#form_text`; os botões, texturas e índices continuam na coleção/factory vanilla `form_buttons`.

Edite a composição `studio_action_layout` no preview. A composição inteira `main_screen_content` permite verificar o roteamento com os Samples carregados e dados de coleção em Simular dados. Abrir só o painel é útil para editar, mas não testa o fallback. No pack já customizado, é necessário integrar/revisar as definições e `_ui_defs.json` sem sobrescrever outro roteador. Essa integração automática e a verificação de respostas no Minecraft continuam pendentes.

Na biblioteca offline, procure Action Form por título: o exemplo tem sua própria cena e os passos de integração. A demonstração isolada não abre um formulário real do jogo.

## Código e simulação

Ctrl+clique no namespace abre os candidatos; na definição após o ponto abre sua origem; na declaração da definição mostra seus usos. Valores qualificados de parâmetros, como `$cell_overlay_ref: crafting.armor_overlay_shield`, também participam quando a definição existe no índice.

Ctrl+hover num caminho literal `textures/...` mostra miniatura/dimensões. Ctrl+Shift+clique em `$variável` ou `#binding` abre seu campo no simulador. O escopo padrão Seleção + filhos + dependências evita listar parâmetros alheios. Arquivo e Perfil completo continuam disponíveis. Duplo clique no nome, chaves ou conteúdo do objeto de controle seleciona a instância resolvida no preview; um template sem instância ativa exige abrir seu contexto.

## Home e limites da etapa

Ao reabrir uma UI de pack, seu cartão registra pack_icon e nome do manifest traduzido pelo LANG disponível. Cartões antigos precisam dessa reabertura para obter identidade. A miniatura do preview permanece separada do ícone do pack.

Esta é uma build interna pré0.8. Git/extensões VS Code, editor de sprite completo, cavalo fiel, integração automática de todos os forms e auditoria integral continuam pendentes. Monaco não fornece sozinho um host de extensões VS Code.
