# Relato humano —27/10/2026 — bindings calculados e zeros

Origem do JSON: C:/Users/KawEduh.DESKTOP-1MNB16I/.codex/attachments/cceba273-f948-4e65-a187-d6718a77d28b/Texto colado.txt. Imagens codex-clipboard-57abc7a3-a134-4f47-8cf2-53cd0e4778ab.png e codex-clipboard-7367dbf8-81f6-4886-8f6b-efbdcef95765.png. Arquivos originais somente leitura.

Pedidos: editar o código deve atualizar #minute_texture e seus resultados no simulador; editar valor em um lugar não pode mostrar/pular arbitrariamente para outro controle com o mesmo nome de binding. Preservar foco e caracteres digitados. Resultados calculados e substituições precisam ser compreensíveis.

Esclarecimentos humanos: zeros iniciais somem no label quando o resultado vinculado é completamente numérico. Quando começa com texto, como 'sz' + '01', a sequência de dígitos continua01. A marca§ deve ser interpretada como formatação: §00 usa§0 como cor e sobra0, não é uma conversão da sequência00; §e00 mantém00 amarelo. Não normalizar partes de um caminho de textura como se fossem números.

Anexo repete referências Aseprite/paletas, Home, Inspector, HUD, UV, ActionForm, enchanting e a imagem minute_texture. São referências visuais, não instrução para remover funcionalidades ou copiar marcas/recursos proprietários. Essas pendências anteriores continuam vigentes.

Critérios: usar o controle selecionado na leitura e na navegação, atualizar dependências ao mudar expressão/nome, simular entrada e override explícito sem alterar JSON, proteger resultados contra edição acidental com opção de substituir/restaurar, manter cursor e Undo. Testar caminhos reais separadamente do valor da expressão; não fingir que um PNG inexistente carregou.
