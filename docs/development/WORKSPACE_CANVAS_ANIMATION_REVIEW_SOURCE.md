# Revisão humana de canvas e animações —27/10/2026

P0 persistente; preservar todas as features e originais. A insatisfação humana impede declarar produto final/fidelidade concluída.

## Pedidos e critérios

- Artefatos da Torre: mostrar ícones reais por bindings de textura, como os exemplos de Pokémon; fonte identificada spire_of_echoes/ui/hud_screen.json e echo_artifact_icons.json. Cenário anterior usava0000 em todos slots; novo exemplo equipado deve descobrir códigos das definições e só mudar dados de simulação. Sem executar BP.
- Canvas infinito: arraste com botão direito move a navegação da UI, scroll dá zoom ancorado ao cursor, limites de zoom ampliados com orçamento de memória; não alterar offset/JSON. Botões fixos junto ao viewport, não seguem zoom. Contextos/InGame distintos e sem ações duplicadas.
- Inventário de teste: abrir diretamente na lateral compacta de inventário; busca/ícones/LANG/drag preservados; opções avançadas abrem os recursos atuais. Reformar também Elementos dinâmicos. Não apagar features para obter minimalismo.
- Seleção no código: duplo clique comum seleciona texto normalmente. Selecionar elemento no preview passa a Ctrl+Shift+duplo clique. Preservar Ctrl+clique de referência/namespace/definição e Ctrl+Shift em binding/variável para o simulador.
- Design/Animação como escolha explícita (Design padrão), sem depender de fechar arquivo. Edição de animações deve ser mais organizada e satisfatória, com todas funções existentes. Laterais recolhíveis/restauráveis por Ctrl+B, inclusive Monaco; oferecer início limpo e preferência de layout sem perder acesso ao Inspector.
- Abrir editor em janela/página separada, com estado do projeto/modelos, cursor/undo e salvamento sincronizados; não criar motores concorrentes independentes.
- Fidelidade responsiva de chest_UI: reduzir viewport deve adaptar composição como o jogo, não simplesmente cortar. Comparar com versão/contexto nativos antes de afirmar paridade.
- Categorias/ações e animações: não quebrar botões; repetir ao entrar/sair/reentrar como configurado, autoria sem escrever código. Arquivo humano indicado: development_resource_packs/OreUI_API_RP/ui (inventory_screen.json contém animações alteradas). GIF anexado codex-clipboard-451c9acc-60b5-49ae-a610-ccf4e4052bfa.gif demonstra a prévia, não prova eventos no Minecraft. Conferir eventos e vínculos contra origem; não sobrescrever pack.
- Action Form por título precisa ficar editável/intuitivo e fiel; oferecer edição visual de Modal Form.
- Cavalo: modelo visível/enquadrado e importação de outro modelo, textura e bbmodel por fluxo claro. Fidelidade da geometria/câmera continua pendente.
- Alt sobre preview: acesso temporário a InGame; restaurar estado ao soltar/blur e não conflitar com Alt/snap da timeline. InGame persistente também é toggleON/OFF. Retirar ação redundante Simular dados da barra compacta, reaproveitar ícone no InGame; manter simulador acessível na lateral.

Nenhum dos critérios de animação nativa, canvas infinito completo, redesign integral de todos painéis ou fidelidade de todos contextos foi aprovado apenas por atualizar esses registros.

## Complemento humano posterior

Canvas infinito também no editor de pixel: pan/zoom livres no espaço de navegação, sem deslocar/redimensionar pixels ou alterar PNG/UV/nine-slice; preservar pintura, seleção, atalhos e estados. Compartilhar contrato de navegação onde apropriado, sem duplicar motores.
