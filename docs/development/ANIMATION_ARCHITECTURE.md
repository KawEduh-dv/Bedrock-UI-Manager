# Arquitetura de animação por keyframes

## Evidência e fluxo encontrado

AnimationTools em animation-workspace.js concentra seleção, edição, timeline DOM, descoberta, Inspector, persistência e preview. timeline.js valida pontos, importa e exporta cadeias nativas e tinha dois percursos diferentes de interpolação. animations.js resolve cada segmento nativo durante a amostragem. app.js compartilha um relógio global e reinicia seu tempo ao acionar controles. Isso limita a independência entre eventos concorrentes.

O gráfico antigo normalizava o eixo vertical a partir do valor inicial e final, invertendo visualmente fades descendentes. Ele revalidava e ordenava a mesma faixa em cada uma das 121 amostras. A duração do workspace usava frame_count/fps até para Aseprite, ignorando durações distintas nos metadados.

## Contratos e responsabilidades

| Camada | Fonte atual e contrato |
| --- | --- |
| Animation Data | animation-data.js guarda o vocabulário e valida keyframes ordenados, valores, tempos e propriedades. Os pontos do modelo são os dados editáveis. |
| Animation Timeline | animation-timeline.js mede duração por keyframes ou metadados da spritesheet e controla avanço e snap temporal. app.js usa o mesmo avanço do relógio. |
| Interpolation Engine | animation-interpolation.js interpola números, vetores e dimensões percentuais/px. timeline.js e animations.js importam o mesmo motor. |
| Animation Controller | animation-controller.js possui instâncias com tempo local e estados playing, paused, stopped e finished, grupos, prioridades e interrupção. Mantém o estado fora dos keyframes. |
| Animation Runtime | animation-runtime.js prepara cópias amostráveis, invalida a preparação ao editar, compõe canais e envia propriedades para o motor geométrico compartilhado. O workspace usa uma instância persistente. |
| Adaptador JSON UI | timeline.js importa/exporta from/to/duration/easing/next e preserva metadados nativos. Não exportar campos exclusivos do controller como se fossem atributos da engine. |

O grafo de dependências evita um ciclo entre Data, Interpolation e o adaptador. A função sampleTimeline usa o mesmo amostrador binário de timelineSampler. A preparação faz a cópia dos pontos uma vez e cada amostra lê esses dados. Anular track.sampler invalida a preparação depois de uma edição, além da mudança de identidade do modelo/pontos.

Os canais concorrentes são compostos por prioridade e ordem estável. Uma edição transitória do Inspector tem prioridade sobre o preview enquanto o campo é editado. Ao finalizar o gesto, a edição vira um keyframe e o override é removido. Canais de propriedades distintas coexistem.

## Migração implementada e pendências

O workspace foi conectado ao novo runtime. Interpolação foi extraída e compartilhada com a reprodução nativa existente. Gráfico de alpha, duração Aseprite, edição de cor RGB/RGBA e transporte compartilhado foram atualizados. Testes verificam correspondência entre keyframes e cadeia JSON exportada, seek reverso, override/release, invalidação, pausa independente, interrupção e prioridade.

O In Game agora mantém ocorrências de eventos serializáveis por documento. O transporte é monotônico e cada animação amostra seu tempo local a partir da última ocorrência do evento correspondente. Novo clique reinicia somente os consumidores desse evento. Reset explícito usa ordem de ocorrência e uma nova sessão limpa eventos anteriores. Para propriedades animadas explicitamente, antes do primeiro disparo a sessão usa o valor inicial. O modo de autoria conserva seek explícito. Histórico de ocorrências faz parte da chave do cache para impedir recuperar cenas com faixas ausentes após um replay.

Animações concorrentes da mesma propriedade usam a ocorrência mais recente no simulador, com ordem estável para eventos simultâneos. Isso não adiciona propriedades de prioridade ao JSON nem comprova as regras do Minecraft. O adaptador nativo ainda percorre next em tempo de amostragem. A descoberta de cadeias heterogêneas, loops descontínuos e parâmetros dinâmicos deve preservar a definição original ao produzir canais editáveis. Essas partes continuam abertas, assim como o editor de curvas mais completo, organização de grupos, transições visuais configuráveis e validação no Minecraft.

O controller tem operação de transição no runtime, mas o workspace de autoria usa seek explícito para respeitar o playhead. Não apresentar essa capacidade interna como configuração nativa já disponível em menus.

## Estratégia de validação

1. Criar e editar keyframes pelo preview e pelo Inspector, com Auto-key ligado/desligado.
2. Comparar alpha, offset, size, color, UV e clip em tempos intermediários com a cadeia exportada.
3. Salvar, reabrir, Undo/Redo e alternar Design/Animação preservando o documento.
4. Repetir eventos, interromper faixas, fechar/reabrir composição e medir resoluções completas por frame.
5. Conferir o mesmo artefato no Minecraft. Simulação não comprova emissão nativa de eventos.

## Referências de workflow

Pixel Composer documenta ativação de animação por propriedade, Auto-key no frame atual, curvas e eixos separados em https://docs.pixel-composer.com/animations/ e organização da lista/dopesheet em https://docs.pixel-composer.com/interfaces/animation_panel.html.

Blockbench documenta a inspeção de curvas pelo Graph Editor e os limites de exportação de expressões em https://blockbench.net/wiki/guides/animation-expressions/. A estrutura própria do Studio segue os formatos e os limites da JSON UI.
