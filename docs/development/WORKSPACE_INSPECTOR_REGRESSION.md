# Inspector de Animações e comandos — LIVE-027

A captura humana25/10 (codex-clipboard-4dfb9713-5fef-455e-a326-c26a0b919e88.png) reproduz a captura de desenvolvimento position.json após desfazer keyframes. O painel direito não deveria ficar vazio.

## Causa e correção

renderInspectorContent devolvia sem conteúdo quando this.track não existia, embora a aba padrão ainda fosse Animação. Agora a ausência de faixa seleciona e mantém a aba Propriedades do controle; a criação do primeiro keyframe não troca a aba inesperadamente. A identidade usada para restaurar foco é calculada já com esse estado efetivo. A aba de animação fica indisponível somente enquanto não há faixa; criar/selecionar uma faixa mantém seus editores acessíveis. Clique explícito na lista de animações abre seus parâmetros. Selecionar outro controle sempre atualiza o Inspector e escolhe propriedades quando a faixa atual pertence a outro alvo.

Inspector normal, breadcrumb de ancestrais, modos keyframe/base, seis canais, Auto-key, especialização local e Undo/Redo continuam usando os componentes originais.

## Comandos e ícones

Alinhamento passa a usar símbolo próprio de alinhamento, opções do preview um monitor, tema um sol e configurações globais uma engrenagem. Abrir arquivo e abrir pasta têm símbolos distintos. A saída principal de Animações permanece na aba superior; a cópia da barra de transporte fica oculta e o comando é acessível pelo menu contextual da timeline. Isso reduz redundância visível sem excluir funcionalidades. Menus/contextos podem intencionalmente rotear para a mesma ação original; não são implementações concorrentes.

## Evidência

384/384 unitários passaram no estado anterior à última correção mínima de identidade de foco; nenhuma lógica pura mudou depois. Regressões GUI de propriedades, seis canais, seleção e workspace passaram. O teste alignment-panel-ui.js foi expandido para o caso exato: alinhar dois controles em0.5s, Undo remove as faixas, Inspector mostra offset/size, editar offset cria novamente um keyframe sem abandonar Propriedades, novo Undo restaura fonte. Ver logs v08-r25-inspector-*.log e captura v08-r25-inspector-restored.png depois da execução final.

O teste também exige quatro SVGs distintos (alinhamento, opções do preview, tema, configurações), uma saída visível e edição/Undo preservados. Capturas dark/light são do próprio aplicativo em perfil temporário; não alteram a sessão do usuário. Não provam ASAR/pacote, fidelidade Minecraft ou conclusão da reformulação inteira. Nenhuma build r25 foi publicada e o executável r24b ainda não contém estas correções.
