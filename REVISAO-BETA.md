# Revisão da beta — 22/10/2026

Continuação do checkout existente e dos anexos de presets/dependências, seleção, Grid/Stack, animações, LANG, treinamento, edição herdada, texturas por estado, edição exclusiva por contexto e Central de Variáveis/Definições. Snapshot inicial: `%TEMP%/bedrock-ui-recovery-20261022-163416`.

## Entregas verificadas

- Contratos de presets, dependências transitivas e diagnósticos de exportação preservando o JSON original.
- Ações/bindings/condições, copiar/colar entre UIs, seleção múltipla e movimento com projeção durante o gesto.
- Grid/Stack com ordem/células nativas, seleção contextual e desagrupamento explícito da hierarquia.
- Inspector com propriedades/texto, origem/alcance, herança/templates/factories; referências no código.
- Texturas por estado seguindo parâmetros e variantes reais; composição PokeCraft exportada/reaberta sem alterar originais.
- Crafting Table 3×3 em contexto exclusivo sem mudar a composição normal 2×2.
- Timeline integrada e segmentos nativos suportados, LANG, configurações/painéis persistentes, guias de alinhamento/espaçamento e exercícios temporários.
- Central incremental de Variáveis/Definições, renomeação por escopo com Undo entre documentos e registros `_ui_defs`.
- 234 testes unitários aprovados, 24 casos GUI aprovados e execução Windows validada pelo pacote ASAR e lançador portátil.
- Windows `0.7.14-beta.2` reconstruído; medições antes/depois no relatório técnico.

## Limites

A comparação no Minecraft permanece pendente por indisponibilidade de alvo Bedrock nesta sessão. Renderers/serviços internos não suportados, dados externos, alças Bézier completas e runtime Linux não são declarados concluídos. Consulte `beta/KNOWN_ISSUES.md`.

Evidências: `beta/RELATORIO-TECNICO-0.7.14-beta.2.md`. Uso: `beta/COMO-USAR-0.7.14-beta.2.md`. Nenhuma publicação remota foi feita.
