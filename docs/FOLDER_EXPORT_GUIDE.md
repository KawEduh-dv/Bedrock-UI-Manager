# Exportar uma UI para uma pasta

No aplicativo desktop, abra **Arquivo → Exportar UI e dependências para pasta**. Escolha a pasta onde deseja guardar o resultado. O aplicativo cria uma nova subpasta com o nome do documento e um sufixo único; não grava por cima de outro pack.

O resultado preserva o pack de projeto inteiro, incluindo fontes e recursos que podem ser escolhidos somente durante o jogo. As alterações das abas do projeto são incluídas mesmo antes do salvamento. O arquivo UI atual e as definições externas identificadas também entram no resultado. Não é uma exportação mínima só do controle selecionado.

O aplicativo consolida `ui/_ui_defs.json` sem apagar os campos existentes, registra os arquivos UI necessários e cria um `manifest.json` de resource pack se ainda não existir. Um manifest válido do projeto é preservado. LANG, variáveis globais e metadados de textura das fontes personalizadas identificadas acompanham a exportação. Os caminhos relativos não são renomeados.

Para relógios com bindings como `('textures/clock/minute' + #minute)`, as imagens disponíveis que compartilham esse prefixo são incluídas junto dos metadados. Os valores simulados de `#minute`, títulos ou outros bindings não são gravados como constantes no JSON.

Recursos vanilla continuam sendo referências do próprio Minecraft. Um BP externo não passa a funcionar automaticamente só por copiar o RP. Referências de runtime sem origem resolvível, recursos ausentes e colisões precisam ser revisados. Se houver arquivos diferentes para o mesmo caminho, a exportação para antes de criar a pasta; escolha a origem correta ou resolva o conflito no projeto.

Depois, abra o pack exportado no aplicativo e teste no Minecraft com as mesmas versões, RP/BP e dados de entrada usados na criação. A prévia e a existência dos arquivos não provam compatibilidade nativa integral.

A exportação sai do pack da aba em foco. Antes de gravar, o resumo diz qual pack sai, quantos arquivos, e o que ficou de fora. Só saem os tipos de arquivo que um resource pack usa: um documento pessoal que estava na pasta, ou a configuração de uma ferramenta em pasta oculta como `.vscode`, fica de fora, a não ser que você marque **Incluir mesmo assim**. Aba com alteração sai pelo texto dela, mesmo ainda não salva. Arquivo sem alteração sai do disco, com o que mudou fora do aplicativo. Aba de outro pack com alteração não entra, e o resumo cita qual.

Registrar a UI não basta para ela aparecer no jogo: uma tela precisa abrir essa UI. Use **Arquivo → Ligar a uma tela do jogo**. O assistente grava no pack um arquivo com o nome da tela, só com o trecho `modifications`, na forma que a wiki mostra. Essa ligação ainda não foi validada no jogo pelo aplicativo, e o resumo da exportação lembra disso.

Essa opção não altera a função Salvar/Salvar como nem substitui a exportação ZIP/MCPACK existente. A exportação direta para pasta usa os diálogos do aplicativo desktop.
