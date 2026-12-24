# Editar uma imagem em outro programa

1. Selecione a imagem no preview, na Hierarquia, no Explorador ou no seletor visual.
2. Use o ícone de seta saindo de um quadrado, **Abrir no editor externo**. Ele fica no Inspector, nos cartões de textura por estado, na prévia do Explorador, no seletor visual e no cabeçalho do Editor de texturas.
3. Na primeira vez, escolha o executável .exe do Aseprite, LibreSprite, Paint ou outro editor de imagens instalado no Windows. O programa fica lembrado. Para trocar, use **Trocar editor externo** nas Configurações ou no Editor de texturas.
4. Salve no programa externo. A prévia, as miniaturas e o rascunho limpo atualizam sozinhos, sem clique.

O arquivo do projeto abre no próprio lugar: nada é copiado, e a referência e o JSON não mudam. Imagem de fonte protegida (vanilla, referência ou pasta adicional) não pode ser alterada, então o app cria uma cópia no pack aberto, no mesmo caminho e com o sidecar, uma única vez por pack. A referência continua a mesma e passa a achar a cópia. Sem pack editável aberto, o app explica o que fazer e não cria nada.

Imagem acima do limite do editor interno abre no programa externo normalmente. Um rascunho com alterações não salvas nunca é trocado em silêncio: quando o arquivo muda, o Editor de texturas avisa e oferece **Recarregar do disco** ou **Manter rascunho**. Rascunho sem alterações acompanha o arquivo. Depois de **Salvar cópia**, o rascunho segue sendo o da imagem de origem, com as camadas, e reabri-la avisa que ele é diferente do arquivo e oferece as mesmas duas saídas.

Este fluxo é do aplicativo desktop Windows. O editor interno de texturas continua disponível no navegador; sites não iniciam executáveis locais por esta ação. A abertura externa usa o programa escolhido diretamente, sem shell, com o arquivo como um único argumento. O executável só vem do seletor nativo, e a página só pode nomear imagens das fontes abertas. Não importa ou incorpora o motor do Aseprite.

Verificado com um .exe compilado nos testes, em gravação direta, atômica e por File.Replace, em pasta com acento (`test/external-editor-flow-ui.js`). Testes com o Paint e com editores reais ficam para a validação manual.
