# Histórico de versões

As versões mais novas vêm primeiro. Os números das seções abaixo vêm dos relatórios de cada versão, que não são reescritos.

## Próxima versão

- A interface passa a rodar no endereço próprio `bedrock-ui://app`, e não em `file://`. Preferências, rascunhos e histórico de desfazer são copiados uma vez, na primeira abertura.
- Abrir o aplicativo não chama mais o PowerShell. O jogo só é procurado no primeiro som.
- O nome Bedrock UI Manager aparece em todas as telas, e a versão vem só do `package.json`.
- `INICIAR.cmd` procura as builds novas e explica quando não há o que abrir.

## 0.7.14

Executável Windows reconstruído, texturas por estado, edição exclusiva por contexto e Central de Variáveis e Definições.

## 0.7.13

Reabertura atualizada, rastreamento de origem, hashes e comparação limpa de fidelidade.

## 0.7.5

Correções de edição visual, presets e abertura preparada. Veja [relatório](RELATORIO-0.7.5.md).

## 0.7.4

Cenários por condições e heranças, NPC estudante/professor, navegação Ctrl+clique, Alt+Shift+F e Tab, proporções `%x`/`%y`, slots e biblioteca vanilla local com importação GitHub/ZIP/pasta em worker. Veja [relatório técnico e escopo dos anexos](RELATORIO-0.7.4.md).

## 0.7.3

Clique vanilla da instalação local do Minecraft, recorte 3D pelos ancestrais, caches de estados, seleção de raiz por referências e overlays sem namespace/caminhos de controles. Veja [validação e limitações](RELATORIO-0.7.3.md).

## 0.7.2

In Game sem reconstrução contínua após as animações; estados de hover reutilizados; Ctrl+arraste com interação; editor com atualização de prévia separada da digitação; contexto de bancada 3×3; Play-Cam com composição correta; tema claro e transformações derivadas. Veja [testes, medições e limites](RELATORIO-0.7.2.md).

## 0.7.0

Inventário com abas/categorias, busca e composições 2×2/3×3; destaque da seleção no código e dos parâmetros relacionados; Ctrl+arraste por contenção; menus compactos; cenários dinâmicos e ferramentas de dependências locais. Cache de layout e recursos, profiling opcional e tema de código com cores semânticas. Veja [validação, medições e limitações](RELATORIO-0.7.0.md).

## 0.6.0

Prévia 3D de jogador/cavalo, importação de modelos e skins, inventário de teste com cenários e receitas importadas, comparação com captura PNG e correções do Pocket Beacon. Acesse **Ferramentas de prévia**. Renderização local aproximada, sem executar o motor do jogo. Veja [relatório e limitações](RELATORIO-0.6.0.md).

## 0.5.3

Beacon recebe coleções de prévia para seus botões/ícones. Cadeias de bindings que recortam textos agora preservam a sequência, incluindo usos nos packs Pokémon e Torre. Abra a pasta do pack e use **Cenários do pack**: menu principal/equipe Pokémon ou HUD Torre. Os payloads são exemplos editáveis em Simular #/$ e não executam scripts. [Relatório](RELATORIO-0.5.3.md).

## 0.5.2

Veja [RELATORIO-0.5.2.md](RELATORIO-0.5.2.md). Inspeção exibe hierarquia e layout; campos numéricos ajustam a posição calculada. Mover stack pai começa desativado. Reordenação de filhos mostra alterações antes de aplicar. Textos de labels podem ser simulados sem destruir bindings. O título vanilla do HUD agora ativa sua factory ao preencher `#hud_title_text_string`. O preview oferece Pixel Perfect, Alta qualidade e Automático.

## Relatórios

- [0.7.12](RELATORIO-0.7.12.md)
- [0.7.11](RELATORIO-0.7.11.md)
- [0.7.10](RELATORIO-0.7.10.md)
- [0.7.9](RELATORIO-0.7.9.md)
- [0.7.8](RELATORIO-0.7.8.md)
- [0.7.7](RELATORIO-0.7.7.md)
- [0.7.6](RELATORIO-0.7.6.md)
- [0.7.5](RELATORIO-0.7.5.md)
- [0.7.4](RELATORIO-0.7.4.md)
- [0.7.3](RELATORIO-0.7.3.md)
- [0.7.2](RELATORIO-0.7.2.md)
- [0.7.0](RELATORIO-0.7.0.md)
- [0.6.0](RELATORIO-0.6.0.md)
- [0.5.3](RELATORIO-0.5.3.md)
- [0.5.2](RELATORIO-0.5.2.md)
- [0.5.1](RELATORIO-0.5.1.md)
