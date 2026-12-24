# Pedido direto — 23/10/2026

O usuário exige preservar todas as funcionalidades ao reorganizar o workspace e continuar as pendências enquanto houver orçamento. Relatou que outro PC com Windows Defender mostra uma tela azul bloqueando o aplicativo como perigoso.

## Evidências desta máquina

Portátil interno r2: `artifacts/internal-2026-10-23-r2/windows/Bedrock-UI-Studio-0.7.14-beta.3-windows-x64.exe`.

- SHA-256: `06503932798c518a6a98a8c1e24f26818c01ea0beb192cc52752fd919990bd1d`.
- Authenticode: `NotSigned`; nenhum certificado de editor.
- O launcher NSIS possui PE x86; o aplicativo em `win-unpacked/Bedrock UI Studio.exe` possui PE x64. A arquitetura do launcher não identifica a do aplicativo embutido.
- Relatórios `.security.json` e `.sha256` ao lado dos dois arquivos. A geração apenas lê os executáveis; não os assina nem os modifica.
- Três verificações em `artifacts/v08-windows-artifact-report-test.log` passaram, incluindo gate existente da 0.8, status/hash do EXE real e rejeição de arquivo não PE.
- A primeira execução do verificador precisou corrigir o PSModulePath herdado do PowerShell 7 ao invocar Windows PowerShell 5. O script usa os módulos padrão dessa edição sem alterar política de execução.
- Nenhuma varredura antimalware ou reputação SmartScreen foi executada. Isso não comprova ausência de malware.

## Distinção necessária

A descrição é compatível com SmartScreen por reputação/assinatura, mas o aviso desse outro PC não foi inspecionado. Se houver nome de ameaça ou detecção do antivírus, registrar produto, mensagem, ThreatID e hash antes de classificar como falso positivo.

Fontes consultadas em 23/10/2026:

- [Microsoft: reputação SmartScreen](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation): assinatura confiável identifica o editor, mas não garante ausência imediata de avisos. Certificado autoassinado não resolve a reputação. Cada build sem assinatura começa sem a reputação do editor.
- [Microsoft: FAQ de desenvolvedores](https://learn.microsoft.com/en-us/defender-xdr/developer-faq): SmartScreen é distinto do Defender Antivirus; contestações de detecção seguem o fluxo de envio do desenvolvedor.

## Próxima etapa

Preparar distribuição e assinatura legítimas com identidade verificável do editor. Não há certificado/serviço configurado; não comprar certificado, criar identidade fictícia, publicar na Store ou enviar binário privado a terceiros sem autorização. Não desativar Defender/SmartScreen, adicionar exclusões, remover Mark of the Web ou prometer que uma alteração de código elimina o aviso. O empacotamento agora gera relatórios de integridade/assinatura, mas a produção de um novo build com esse hook ainda precisa ser exercitada.
