# Comparação medida no Windows — 11/11/2026

Comparação do executável portátil original fornecido com a build Rust release, já com aquisição automática das fontes. São medianas de três execuções por versão; valores negativos na coluna de redução indicam piora.

| Medida | Electron original | Rust + WebView2 | Diferença medida |
|---|---:|---:|---|
| Executável e DLL necessária | 112,9 MiB | 11,1 MiB | 90,1% menor |
| Até abrir o arquivo | 11,91 s | 3,42 s | 71,3% menos tempo |
| RAM residente agregada | 569,3 MiB | 545,0 MiB | 4,3% de redução |
| Memória privada comprometida | 430,0 MiB | 359,8 MiB | 16,3% de redução |
| CPU em 20 ciclos JSON/Visual | 1,672 s | 1,469 s | 12,1% de redução |

## Condições

- Mesmo pack de 28.925 bytes e 120 controles, mesma base vanilla mínima, mesmas três fontes e viewport 1534 × 941.
- Perfis novos e ordem alternada. O cache de disco do Windows não foi limpo; isto não é um teste de boot frio do sistema.
- Inicialização: lançamento até a aba e namespace do arquivo aparecerem. O original inclui sua extração portátil NSIS; a versão Rust já é um executável direto.
- RAM: soma dos working sets da árvore de processos, incluindo renderers, GPU e utilitários. Páginas compartilhadas podem ser contadas mais de uma vez. Memória privada é memória comprometida privada, não RAM residente.
- CPU: tempo acumulado nos processos durante 20 ciclos JSON/Visual, após carregar Monaco e aguardar 10 segundos. Não é percentual global de CPU do computador.
- CPU em repouso teve mediana de 0,000 ms no original e 15,625 ms no Rust em janelas próximas de dois segundos; essa amostragem curta não demonstra consumo ocioso zero.

## Tamanho e dependências

O original tem 118429259 bytes. O Rust tem 11504640 bytes mais 160880 bytes de WebView2Loader.dll. O runtime WebView2 instalado no sistema não entra nesse tamanho e continua sendo necessário. O cache das 21 fontes obtidas do jogo ocupa aproximadamente 29,8 MiB separadamente do executável; os arquivos de fonte não são embutidos no pacote.

## Limites da conclusão

A migração é parcial. Estes resultados não provam equivalência de todas as funções, desempenho em packs grandes nem que uma UI nativa Rust teria estes mesmos números. Três amostras e diferenças pequenas de RAM/CPU exigem cautela; processos externos, cache e tarefas do WebView podem influenciar o resultado. A redução de tamanho e do tempo de abertura é o ganho mais claro deste cenário.

## Amostras

| Versão | Rodada | Abertura (s) | RAM (MiB) | CPU no teste (ms) |
|---|---:|---:|---:|---:|
| original | 1 | 11,91 | 575,6 | 2.375,000 |
| rust | 1 | 3,42 | 560,8 | 1.515,625 |
| rust | 2 | 3,62 | 545,0 | 1.468,750 |
| original | 2 | 14,65 | 569,3 | 1.671,875 |
| original | 3 | 9,08 | 549,0 | 1.671,875 |
| rust | 3 | 3,12 | 542,7 | 1.296,875 |

Dados brutos e processos individuais: artifacts/rust-migration/benchmark-raw.json. Resumo numérico: artifacts/rust-migration/benchmark-summary.json. As capturas benchmark-original.png e benchmark-rust.png registram o cenário.

Reprodução: rtk proxy node scripts/benchmark-rust-migration.cjs depois de preparar a interface, compilar release e executar o teste real de UI com fontes.

## Beta.7 × beta.8 — troca de telas JSON UI, 13/11/2026

Quatro trocas reais entre duas telas pequenas pelo explorador, com a mesma biblioteca vanilla completa e perfis temporários separados. O cache de prévia acertou nas duas versões, sem novos cálculos de layout nesse cenário.

| Medida | Beta.7 | Beta.8 final |
|---|---:|---:|
| Mediana da troca de tela | 4.021 ms | 279 ms |
| Registro repetido do monitoramento | 1.915,5 ms | 6,9 ms |
| Abertura inicial nesta sequência | 18.308 ms | 58.329 ms |
| Salvamento nesta sequência | 17,3 ms | 49,2 ms |

O ganho demonstrado é na troca de telas já preparadas: o registro idêntico de pastas reutiliza o snapshot, em vez de fazer outra varredura. As alterações externas pendentes continuam sendo detectadas, conforme três testes de regressão.

A abertura inicial piorou nesta sequência e permanece em investigação. Uma execução por versão e cargas/caches do sistema não controlados impedem uma conclusão causal sobre a inicialização ou o salvamento. Não extrapolar para packs complexos ou para toda a interface. O hash da beta.8 medida coincide com o do executável validado pelo teste nativo.

Dados: `artifacts/rust-migration/menu-cache-comparison.json`. Reprodução: `rtk proxy node scripts/test-rust-editor-performance.cjs --menus --exe=CAMINHO_DO_EXE`; para builds anteriores à beta.7, acrescente `--legacy-port`.
# Inicialização e monitoramento — beta.8 / beta.9 (14/11/2026)

Três aberturas de cada EXE com a mesma biblioteca vanilla instalada e fixture de duas telas pequenas; perfis de app novos a cada execução. Ordem: beta.8, beta.9, beta.9, beta.8, beta.8, beta.9. Caches do Windows compartilhados; uma compilação de testes coincidiu com a primeira execução beta.8. Não é uma medição de boot frio nem um benchmark de todos os packs.

| Medição | Beta.8 | Beta.9 |
|---|---:|---:|
| Abertura completa, mediana | 16.309 ms | 13.687 ms |
| Registro inicial do monitor, mediana | 5.002,5 ms | 304 ms |
| Aberturas individuais | 53.953 / 16.309 / 15.773 ms | 13.920 / 10.284 / 13.687 ms |

Redução observada da mediana de abertura: 16,1%. A mudança específica elimina o catálogo JSON intermediário, a ordenação e consultas adicionais por caminho na varredura de monitoramento; no Windows, os metadados são obtidos das entradas do diretório. O monitor continua verificando mudanças em disco.

Benchmark manual separado, perfil Rust de testes sem otimizações, três pares sobre a biblioteca: algoritmo anterior 3.476,4 / 1.995,0 / 2.038,5 ms; novo 286,6 / 283,2 / 308,8 ms. Os snapshots completos foram comparados e coincidiram nos três pares. Esses números isolam a varredura, não a abertura inteira.

Relatório local: `artifacts/rust-migration/startup-comparison-beta9.json`. As medições anteriores permanecem abaixo para histórico.
