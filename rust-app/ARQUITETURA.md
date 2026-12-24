# Decisão de arquitetura e evidências

## Executável de referência

- Arquivo: `Bedrock UI Manager 0.7.14-beta.3.exe`, 118.429.259 bytes.
- SHA-256: `c7badeafb23c175fe0d2b8d01fb203dedebc8f71decd50c1e3d142cf49a44b9a`.
- Empacotamento observado: NSIS 3 Unicode, com `$PLUGINSDIR/app-64.7z` e `resources/app.asar` dentro do payload. O script local de empacotamento confirma o alvo portátil do electron-builder.
- Extração: 75 arquivos externos; 231 arquivos no ASAR, incluindo dependências. O executável não foi alterado.
- Dos 81 arquivos fora de node_modules no ASAR, 27 são idênticos aos arquivos locais correspondentes, 22 diferem e 32 estão ausentes no caminho correspondente. Ausência de bundles com hash antigo não significa necessariamente ausência da função no fonte local.
- API distribuída: 59 métodos; 19 não aparecem na API do `preload.cjs` local. O `main.cjs` distribuído tem 62.873 bytes; o local, 34.218. Ambos declaram a mesma versão, portanto a comparação não se apoia apenas no número de versão.
- Não foram encontrados source maps em `dist/assets`. O bundle compilado recuperado não equivale ao código-fonte original dos módulos.

Inventário, hashes, comparação e evidências de execução ficam em `artifacts/rust-migration`. A extração foi realizada com 7-Zip e a dependência ASAR já presente no cache do projeto. A análise REA por CLI do backend foi mantida em `rea-backend-analysis.json`, com resumo em `rea-summary.json`. Ela é estática e não prova execução de todos os caminhos. A análise ampla inicial não produziu um relatório JSON completo; foi substituída pela análise direcionada do backend.

## Comparação das opções

| Opção | Vantagem para este projeto | Custo / limitação observada |
|---|---|---|
| Rust + Slint | UI nativa, sem navegador; DSL declarativa e caminhos mobile | Reconstruir Monaco, preview canvas, editor de pixels, timeline e painéis; revisar licença escolhida e atribuição |
| Rust + egui/eframe | Bom modelo para ferramentas e desenho imediato; sem navegador | Reescrever toda a interface e editores; equivalência de texto, acessibilidade, foco e layout precisa ser demonstrada |
| Rust + Iced | UI Rust com estado e mensagens; sem navegador | Mesmo custo de reconstrução dos editores; não reaproveita diretamente os recursos DOM/canvas recuperados |
| Tauri 2 + Rust | Reaproveita a interface comprovada; substitui IPC, filesystem e processo principal por Rust | Continua usando WebView; no Windows, WebView2 usa Chromium; lógica visual permanece JavaScript |

**Escolha para esta implementação: Tauri 2.** A preferência por UI nativa foi considerada. A distribuição tem Monaco carregado sob demanda, preview canvas e múltiplos editores integrados, comprovados pelo bundle e pela interface em execução. Substituí-los junto com o backend colocaria a preservação funcional e visual em risco significativo. Isso é uma avaliação de engenharia, não um benchmark entre frameworks.

Tauri não embute Electron ou uma distribuição própria de Chromium. Ele usa o WebView do sistema; isso **não elimina Chromium no Windows**. RAM, CPU e tempo de inicialização não são assumidos melhores por essa escolha. Precisam de medições comparáveis.

Referências primárias consultadas:

- [Arquitetura Tauri e WebViews por plataforma](https://github.com/tauri-apps/tauri/blob/dev/README.md).
- [Versões dos WebViews](https://tauri.app/reference/webview-versions/).
- [Configuração e frontend local Tauri](https://v2.tauri.app/develop/).
- [Licenças do Slint](https://github.com/slint-ui/slint/blob/master/LICENSE.md).
- [Instalação Rust](https://rust-lang.org/tools/install/).

## Limites da recuperação

A aparência é recuperada dos arquivos distribuídos, não redesenhada a partir de uma suposição. Os módulos de interface compilados continuam empacotados. A recuperação não inclui nomes originais de todos os símbolos, comentários removidos nem estrutura original dos módulos. Nenhuma conclusão sobre funções desconhecidas foi inferida somente pela ausência no inventário.

Os arquivos Node recuperados são referência de comportamento e não entram no runtime novo. Recursos específicos de Electron são substituídos por comandos Rust; operações não equivalentes são registradas no progresso e não devem ser consideradas migradas integralmente.
