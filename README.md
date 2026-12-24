# Bedrock UI Manager

Editor desktop de JSON UI do Minecraft Bedrock, antes chamado Bedrock UI Studio. Abra um resource pack, edite as telas no visual ou no código e exporte o resultado.

A prévia é própria, em canvas: ela simula parte do jogo e não executa o motor do Minecraft. Confira sempre o resultado final no jogo.

A versão atual está no rodapé do aplicativo e em `package.json`. O que mudou em cada versão fica em [CHANGELOG.md](CHANGELOG.md).

## Início rápido

### Usar o programa

No Windows, abra o executável portátil. Ele não precisa de instalação.

Para resolver referências e mostrar texturas, o aplicativo usa os recursos vanilla. Na primeira abertura ele procura esses recursos e, se não achar, oferece escolher a pasta ou instalar a biblioteca (veja [Base vanilla](#base-vanilla)).

### Rodar pelo código-fonte

Precisa do Node.js 22.12 ou mais novo e do pnpm.

```sh
pnpm install
pnpm build
pnpm start
```

No Windows, `INICIAR.cmd` escolhe o que abrir, nesta ordem:

1. A build da versão de `package.json`, em `artifacts/personal-beta/windows`, `beta/builds/windows` ou `release`.
2. O código desta pasta, se o Electron e o `dist` existirem.
3. A build mais recente de outra versão, com aviso.

Sem nada disso, ele explica o que falta. `ABRIR-CHROMIUM.cmd` abre a versão web em uma janela do Chrome, do Edge ou do Chromium do Playwright.

### Gerar builds

| Comando | Resultado |
| --- | --- |
| `pnpm portable` | Portátil para Windows em `release/` |
| `pnpm beta:windows` | `Bedrock-UI-Manager-<versão>-windows-x64.exe` em `beta/builds/windows` |
| `pnpm beta:linux` | `Bedrock-UI-Manager-<versão>-linux-x64.tar.gz` em `beta/builds/linux` |

## Recursos

- JSON com comentários, preservação de propriedades desconhecidas, undo/redo e edição visual.
- Referências entre namespaces, variáveis, LANG, texturas com UV e nine-slice.
- Importação de pastas de resource pack, ZIP e MCPACK; base vanilla local pelos recursos do aplicativo.
- Simulação de bindings, controles interativos, animações e elementos temporários do HUD, separada do JSON.
- Seleção de componentes completos: clicar na imagem de um botão seleciona seu botão pai. Desmarque **Selecionar componentes** para editar filhos individualmente; Alt+clique alterna candidatos.
- **Simular renderers sem motor** mostra marcadores identificados para renderers nativos sem implementação. Esses marcadores não são uma reprodução visual do Minecraft.
- Texturas ausentes são indicadas por xadrez roxo/preto.

Os guias de uso ficam em `docs/`:

- [Ações e eventos](docs/ACTIONS_TUTORIAL.md)
- [Inspector de animação](docs/ANIMATION_INSPECTOR_GUIDE.md)
- [Animação de botão em poucos passos](docs/USER_BUTTON_ANIMATION_QUICKSTART.md)
- [Exportar para pasta](docs/FOLDER_EXPORT_GUIDE.md)
- [Biblioteca de referência offline](docs/OFFLINE_REFERENCE_GUIDE.md)

## Base vanilla

O aplicativo procura os samples oficiais nesta ordem e usa a primeira pasta com os recursos completos do jogo. Um pack comum não vale como base, mesmo tendo `ui/_ui_defs.json`:

1. A pasta escolhida no aviso de base ausente, que fica salva.
2. A variável de ambiente `STUDIO_SAMPLES`.
3. A pasta Documentos do sistema.
4. `Documents` dentro da pasta do usuário.
5. `Documents` ou `Documentos` dentro do OneDrive.

Cada pasta pode ser a própria `resource_pack`, a raiz do repositório `bedrock-samples` ou a pasta que contém o ZIP extraído. Uma biblioteca instalada pela Biblioteca Vanilla tem prioridade sobre essa busca. Sem base, o aplicativo explica o que falta e oferece escolher a pasta ou instalar a biblioteca.

## Erros e recuperação

Cada perfil abre uma janela só. Executar o aplicativo de novo traz a janela aberta e abre nela os arquivos .json, .jsonc e .lang pedidos.

Se o editor parar de funcionar, um aviso oferece recarregar com os rascunhos guardados ou sair. Os rascunhos voltam nos dois caminhos.

Um erro ao abrir, salvar ou exportar diz o que aconteceu e o que fazer, e fica na tela até ser resolvido ou fechado. O detalhe técnico fica em `logs/erros.log`, na pasta de dados do aplicativo, sem o conteúdo dos arquivos e sem a pasta do usuário.

## Limitações

Samples, texturas, sons e fontes Minecraft não estão incluídos neste repositório nem no aplicativo. Importe seus recursos locais.

Sem as fontes do jogo, a prévia usa Noto Sans e o rodapé mostra **Fontes substitutas**. Adicione suas cópias em **Configurações > Fontes do jogo**. Desenvolvimento e build pessoal: [instruções](src/fonts/README.md).

Os sons vanilla vêm do Minecraft instalado neste computador. O jogo só é procurado no primeiro som que você pede; sem ele, a prévia fica em silêncio.

Renderizadores 3D, serviços online, coleções sem dados e eventos internos do jogo ainda exigem simulações. Alguns arquivos vanilla são bibliotecas/templates, não telas completas. A seleção de uma raiz e a presença de controles não garantem que o menu completo possa ser reconstruído sem dados de execução.

## Testes

```sh
pnpm verify
pnpm test
pnpm test:ui:all
```

`pnpm verify` é o portão do projeto: verificações estáticas, formatação, build, conferência do `dist` e testes unitários. `pnpm verify --ui` inclui a suíte de interface. A mesma verificação roda no GitHub Actions a cada push.

Os testes de integração dependem de uma cópia local dos samples oficiais, encontrada pela mesma busca do aplicativo. `node test/audit-all-vanilla.js` abre todos os JSONs UI dessa cópia e verifica erros de execução, geometria finita e hashes dos originais. Isso não comprova fidelidade visual completa nem ausência de todos os bugs.

`examples/teste_arraste.json` é uma UI de exemplo com um botão composto.

### Suíte de interface e ambiente

O resumo de `pnpm test:ui:all` separa aprovados, reprovados, tempo esgotado e bloqueados. Teste bloqueado depende de algo que não está nesta máquina: ele sai com o código 77, diz o que falta e não torna a execução vermelha. Teste unitário na mesma situação aparece como ignorado, com o motivo.

Capturas e relatórios vão para `artifacts/test-results`. Para rodar os testes que dependem de arquivos externos, aponte estas variáveis:

| Variável | Conteúdo |
| --- | --- |
| `STUDIO_TEST` | `1` para esconder a janela e expor os ganchos de teste em `window.studioTest`. Sem ela, os ganchos não existem |
| `STUDIO_SAMPLES` | Pasta dos samples oficiais, quando eles não estão em Documentos |
| `STUDIO_RESOURCE_PACKS` | Pasta com os packs de terceiros, como `OreUI_API_RP`, `spire_of_echoes` e `pack.name` |
| `STUDIO_REAL_ADDONS` | Pasta com os arquivos reais de add-on, como `BR_RP.zip` e `Bedrock Ui+ Beta V0.5.zip` |
| `STUDIO_OLD_ARTIFACTS` | Pasta com a evidência antiga de `artifacts/`, como `real-addons` e `recovery-91790615` |
| `STUDIO_ATTACHMENTS` | Pasta com os textos anexados às sessões antigas |
| `STUDIO_INSTALLED_PACK` | Resource pack instalado, usado só para leitura |
| `STUDIO_EXECUTABLE` | EXE portátil ou descompactado, para rodar a suíte no build empacotado |
| `STUDIO_NETWORK_TESTS` | `1` para autorizar o download da biblioteca vanilla oficial |
| `STUDIO_BROWSER_CHANNEL` | Navegador dos testes web: `chrome` ou `msedge`. Sem ela, usa o primeiro que achar |
| `STUDIO_NO_DEV_FONTS` | `1` para ignorar `src/fonts` e ver o aplicativo como no executável, sem as fontes do jogo |

A triagem completa da suíte está em [docs/development/revisao-completa/TRIAGEM_TESTES.md](docs/development/revisao-completa/TRIAGEM_TESTES.md).

## Segurança

A interface roda no endereço próprio `bedrock-ui://app`, servido só de `dist`. Ela não lê arquivos do computador: os arquivos que você abre passam pelo processo principal, que atende apenas a janela do aplicativo e apenas o que foi escolhido nos diálogos. Só copiar e colar têm permissão; notificação, localização, câmera e microfone ficam negados.

O nome técnico continua `bedrock-ui-studio` em `package.json`, no identificador `local.bedrock.ui.studio` e na pasta de dados. Mudar esses nomes faria quem já usa o aplicativo perder o perfil.
