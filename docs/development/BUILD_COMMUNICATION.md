# Comunicação obrigatória de cada build

Pedido humano vigente: cada build deve ser acompanhada de prints reais das novas adições funcionando e de textos em português brasileiro e inglês prontos para postar no Discord.

Antes da entrega:

1. Gerar build interna em diretório novo e registrar versão, SHA-256 e estado real da assinatura.
2. Executar os fluxos novos no próprio artefato empacotado, com perfil temporário. Capturar estados úteis antes/depois da operação e explicar o que cada imagem comprova.
3. Conferir visualmente as capturas. Não usar mocks como evidência de funcionamento.
4. Criar `docs/builds/<build>_DISCORD.pt-BR.md` e `<build>_DISCORD.en.md`, com mudanças verificadas, validação e pendências materiais.
5. Não afirmar validação Minecraft com base no preview. Não incluir alterações posteriores ao empacotamento no anúncio daquela build.
6. Entregar links da build, capturas e textos. O usuário posta no Discord; preparar o texto não autoriza enviá-lo a terceiros.

R59: capturas em artifacts/v08-r59-binding-dialog.png, v08-r59-binding-relation.png e v08-r59-inherited-binding.png; logs em artifacts/v08-r59-unpacked-binding-captures.log (capturas) e artifacts/v08-r59-packaged-binding-ui.log (execução portátil anterior). Leitura de brarchive foi adicionada depois do empacotamento e NÃO integra R59.

R60: capturas inspecionadas artifacts/v08-r60-installed-library.png, v08-r60-home-installed-ui.png, v08-r60-reset-choice.png; testes no executável win-unpacked com ASAR verificado e teste PORTABLE de regressão. Anúncios docs/builds/R60_DISCORD.pt-BR.md e R60_DISCORD.en.md. Nenhum envio externo.


R62: ASAR verificado; tutorial/Monaco/importação local no win-unpacked e regressão no portátil PASS. Capturas reais v08-r62-installed-library.png, v08-r62-transitions-tutorial.png, v08-r62-schema-completion.png e Home inspecionadas. Textos R62_DISCORD.pt-BR.md/R62_DISCORD.en.md preparados, sem postagem externa.
