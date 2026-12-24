# Solicitação humana de 05/11/2026

Reestruturar o fluxo de animações desde a base, com Pixel Composer e Blockbench como referências de workflow, timelines, keyframes, interpolação, curvas, propriedades animáveis e controle temporal.

Os keyframes devem ser a fonte dos dados. Separar Animation Data, Animation Timeline, Interpolation Engine, Animation Controller e Animation Runtime. O controller deve gerenciar estados, prioridades, transições, interrupções e combinação de animações. Permitir criar, editar, combinar e reproduzir animações sem modificar constantemente o motor.

Primeiro analisar a estrutura existente e apresentar estratégia. Depois implementar de modo consistente e extensível, preservando funcionalidades e evitando regressões. O relato do tester inclui animação de alpha incorreta.

O arquivo JSON anexado em 1ab1142c-c9bd-4f87-b2c7-5072762d691c/Texto colado.txt é o caso real do contêiner data_driven_container. O usuário corrigiu o alvo explicitamente para esse arquivo. Os Samples adicionais estão em Documents/bedrock-samples-v1.26.70.22-preview-full.

O anexo Manager reenviado em ee25b9ff-45c2-4c73-8ae4-da3d6a045870/Texto colado.txt mantém todo o escopo de UI_MANAGER_SOURCE.md, além dos trabalhos em andamento. Fixtures adicionais fornecidas em Documents/ore_ui são deathdebug-pack.zip, doom-rp.mcpack, ore-ui-react-test.mcpack e slash-ui-to-open-doom-bp.mcpack. Ore-UI-Customizer-App-1.0.0-beta.32 continua como referência local.
