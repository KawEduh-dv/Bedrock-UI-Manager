# Referência analisada — JSON UI Dumper

Indicação do usuário: https://github.com/TheoristMC/JSON-UI-Dumper/tree/main . Inspeção somente leitura em24/10/2026 pelo conector GitHub: README, árvore, metadados do repositório, src/utils/parseProperties.ts e server/main.ts. Nenhum código externo instalado/executado, nenhum arquivo/projeto do usuário enviado ao servidor.

O README descreve um catálogo gerado dos Bedrock Samples com versões stable/preview. O backend consulta Mojang/bedrock-samples e mantém cache; não instrumenta o processo do Minecraft. O parser agrega propriedades/valores observados, trata _global_variables e _ui_defs e ignora variáveis locais em sua agregação. Isso é evidência estática de uso, não lista exaustiva de propriedades válidas nem dump de bindings/geometria em runtime.

Uso planejado no Studio: implementação própria de índice local incremental de propriedades/valores observados na versão selecionada, com origem/arquivo/linha, distinção entre observação, documentação e dado de runtime. Aproveitar o índice já existente, sem backend externo obrigatório nem denylist que oculte controles válidos. Complementa autocomplete/Inspector/diagnósticos; não substitui comparação Minecraft.

A API do repositório retornou license:null e não havia arquivo LICENSE na árvore inspecionada. Não foi copiado código do projeto. README Git blob observado: c1d354a4560f08ebdbdbecdbcd09a744b5fa976d.

Referências: [README](https://github.com/TheoristMC/JSON-UI-Dumper/blob/main/README.md), [parser](https://github.com/TheoristMC/JSON-UI-Dumper/blob/main/src/utils/parseProperties.ts), [backend](https://github.com/TheoristMC/JSON-UI-Dumper/blob/main/server/main.ts).
