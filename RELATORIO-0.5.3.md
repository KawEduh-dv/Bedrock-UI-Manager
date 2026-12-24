# Compatibilidade 0.5.3

## Causas

Beacon depende de coleções do motor para #button_visible, #active e #selected. Sem dados, a visibilidade resolvia para false e escondia botões e ícones. Agora há coleções de exemplo restritas ao namespace beacon (speed, haste, resist, jump, strength, regen, extra, confirm e cancel), editáveis pela simulação. Isso representa uma configuração de prévia, não o estado de um beacon real.

Pokémon e Torre extraem campos e caminhos de imagens de strings com tamanho fixo. O resolver repetia bindings de inicialização em passagens posteriores, sobrescrevendo variáveis já recortadas. Agora executa cada etapa concluída uma vez, preserva a ordem entre escritores do mesmo binding e espera dependências pendentes. O teste inclui a sequência real #dir → recorte → nome/textura.

Outra interferência vinha de abas de packs diferentes com o mesmo namespace. O registro agora prioriza o documento ativo e desconsidera dependências de abas cujos arquivos não estão nas fontes efetivas do pack atual.

## Cenários

O botão Cenários do pack reconhece as definições main_pokedex/lateral_pokedex e hud.eternity_hud. Oferece menu principal e equipe Pokémon e HUD Torre com dados de exemplo baseados nos protocolos dos scripts locais, sem executar esses scripts. Carrega a entrada server_form/hud_screen, aplica valores somente na simulação e preserva o JSON. Abra a pasta do resource pack correspondente antes de usar. A Torre espera um payload que começa com an:, não um título arbitrário. Pokémon usa prefixos pkdx/tmmg e coleções form_buttons com textos codificados.

## Verificação

52 testes unitários passaram, incluindo beacon real com os ícones de efeito/confirmar/cancelar, resolver de recortes, overlay real da Torre sobre vanilla e equipe Pokémon com textura ~0001. Integração Electron validou importação das pastas reais, abertura dos cenários, resolução de namespaces e preservação do JSON. Capturas locais foram inspecionadas em test/addon-compat/. A auditoria adicional percorreu sete entradas Pokémon: nenhum erro JavaScript ou referência de namespace não resolvida. Entradas abertas sem o payload correspondente ainda podem gerar caminhos de textura incompletos; esses diagnósticos não foram escondidos.

## Arquivos

src/reactive.js, src/layout.js, src/app.js, src/addon-scenarios.js; test/addon-compat.test.js e test/addon-compat-ui.js; versão/iniciador e README.

## Limites

Não há execução dos sistemas de batalha, servidor, gameplay ou JavaScript do Minecraft. Os cenários não reproduzem todos os estados dos addons. Alguns alinhamentos, renderers nativos e eventos ainda podem diferir do jogo. Ao trocar de pack, abra sua pasta para indexar as texturas e namespaces correspondentes; abas abertas não constituem um workspace isolado completo por pack.
