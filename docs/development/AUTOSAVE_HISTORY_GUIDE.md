# Salvamento automático e histórico local

Em Configurações → Salvamento automático:

- Recuperação automática de rascunhos: guarda cada documento, tradução e textura alterados em `userData/recovery`, um arquivo por rascunho, com caminho original, nome, texto, base e hora. A gravação é atômica e feita pelo processo principal: a primeira edição sai na hora e as seguintes a cada 300 ms, sem esperar a pessoa parar de digitar. A barra de status só diz "rascunho guardado" depois que o disco confirma; se a gravação falhar, ela diz o motivo. Desativar interrompe as capturas e apaga os rascunhos desta sessão.
- Reabertura depois de uma queda: a caixa Rascunhos guardados lista o que sobrou, com o arquivo de origem e a hora. Restaurar reabre a aba ligada ao arquivo original, ainda alterada, e o arquivo só muda ao salvar. Se o disco mudou depois do rascunho, salvar acusa o conflito; se o arquivo sumiu, salvar pergunta o destino a partir do caminho original. Decidir depois mantém tudo para a próxima abertura. Rascunhos antigos do `localStorage` são migrados para a pasta na primeira abertura.
- Salvar arquivos editáveis automaticamente: começa desativado. Ative para gravar arquivos já salvos no desktop, no intervalo escolhido (5–300s). Documento inválido, treinamento, referência protegida, sem destino ou rascunho restaurado que ainda não foi salvo à mão não é gravado automaticamente.
- Alteração externa: a gravação automática compara a base conhecida e o arquivo atual. Em divergência, preserve ambas as versões e resolva pelo salvamento manual; o autosave não abre um diálogo inesperado nem força a substituição.

## Ctrl+Z e refazer

O histórico do documento UI usa IndexedDB no perfil local do Studio, fora do pack. Salvar ou autosalvar não limpa os passos. Fechar a aba e reabrir pelo mesmo caminho ou relançar o app com o mesmo perfil permite Ctrl+Z e Ctrl+Y/Ctrl+Shift+Z tanto no código Monaco quanto na edição visual.

O limite silencioso anterior de 300 passos foi removido. As versões são armazenadas em deltas sem apagar passos antigos para caber nesse limite. O armazenamento do computador continua finito: falta de espaço/permissão deve mostrar erro de histórico local; não há promessa de histórico ilimitado ou backup remoto.

Se o texto do disco corresponde a um passo anterior, ele permanece atual e os passos posteriores ficam em Refazer. Isso também evita ressuscitar silenciosamente uma edição descartada ao fechar a aba. Se o arquivo não corresponde a nenhum passo, o Studio mantém o texto externo e informa o conflito. O histórico anterior é arquivado como ramificação local; a interface para listar/comparar/restaurar essas ramificações ainda está pendente.

Ainda não equivalem a este histórico: documentos sem caminho, edição de LANG, pixels/camadas de textura, transações de vários arquivos/variáveis e histórico Git. Esses fluxos têm requisitos próprios e não foram declarados integralmente cobertos.

Testes automatizados executam alterações em arquivos temporários próprios, verificam backups, fechamento/reabertura, relançamento e teclas reais no Monaco. Não modificam packs/mundos originais. Não substituem validação humana prolongada.
