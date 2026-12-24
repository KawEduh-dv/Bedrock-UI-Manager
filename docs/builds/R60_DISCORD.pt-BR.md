**Bedrock UI Studio — R60 interna para Windows**

• Importação de recursos vanilla da instalação local, incluindo pastas com arquivos `.brarchive`.
• Leitura sob demanda de contêineres grandes, limites de tamanho e recusa de arquivos conflitantes; duplicatas idênticas são reconhecidas.
• Correção no editor de eventos: escolher “Sem evento extra de reset” agora remove o evento da cópia vinculada, sem restaurá-lo silenciosamente pela herança. O reset importado continua preservado por padrão.
• O depurador identifica eventos de toggle sintetizados pelo preview como “somente simulação”, mesmo quando o identificador parece nativo.

**Testes:** 539 testes unitários passaram, 1 foi ignorado. Executável portátil testado com texturas por estado, Undo/Redo, variáveis e editor de animações. No executável empacotado, a importação local encontrou 206 UIs e 4.123 imagens; edição de reset passou com Undo/Redo, salvamento e reabertura. Recursos originais preservados.

**Ainda pendente:** validar no Minecraft a abertura/saída repetível do painel lateral e o reset ao fechar/reabrir. Esta build não resolve comprovadamente esse ciclo nativo e não é a 0.8 final.

**Capturas reais anexas:** biblioteca local ativa, pesquisa de UIs pela Home e configuração de reset. Capturadas no executável empacotado R60, em perfil temporário. As imagens não comprovam execução dentro do Minecraft.

**Download:** anexar o EXE da pasta `internal-2026-10-29-r60/windows` ou colocar o link de distribuição. SHA-256: `9af0d05014c979cef8b90485f32b4bd623f5df870d83a25274af32afd79dc985`.

O executável ainda não possui assinatura digital. A reputação SmartScreen não foi avaliada; nenhum recurso de proteção do Windows foi alterado.
