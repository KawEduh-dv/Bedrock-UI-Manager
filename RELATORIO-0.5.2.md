# Bedrock UI Studio 0.5.2

## Causas e correções

- Slots: além da hierarquia complexa legítima, o renderer local desenhava barras de durabilidade/armazenamento sem dados de visibilidade da coleção, incluindo herança indevida de uma flag global de carregamento. Agora consulta o binding de visibilidade da barra e seus valores total/atual. O reconhecimento de slots também aceita estruturas alternativas, sem depender só de nomes.
- Dev Console: send_button é filho de chat_stack_panel horizontal, dentro de outro stack vertical. Mover stack pai estava ligado por padrão, promovendo o arraste ao contêiner. Agora começa desligado. O filho pode receber offset sem mudar o fluxo dos irmãos; diagnóstico explica essa diferença. Reordenação usa a origem real de controls em definições herdadas, com confirmação das propriedades e undo atômico.
- Inspector: mostra arquivo/namespace, caminho JSON e hierarquia, tipo, pai, papel, coordenadas/dimensões, âncoras/offset, bindings e variáveis relevantes. Oferece seleção de ancestrais e navegação por propriedade ao JSON. Em modos de inspeção, passar o cursor mostra os dados do controle. Campos numéricos ajustam X/Y; largura/altura em pixels exigem confirmação. Offsets relativos simples são preservados; offsets dinâmicos encaminham à definição.
- Labels: texto estático atualiza documento/preview durante a digitação; font_scale_factor, font_type, quebra de linha e line_padding foram expostos. Texto dinâmico tem simulação por elemento com restauração. Converter um binding em texto estático exige ação explícita e confirmação.
- HUD: title é o identificador de um label; seu texto vem de #hud_title_text_string. O label só existe após a factory hud_title_text_factory criar a instância. Preencher título/subtítulo agora instancia esse conteúdo na prévia. A simulação não escreve no JSON original.
- Qualidade: desenho continua direto no canvas em zoom × devicePixelRatio. Pixel Perfect usa alinhamento à grade física e nearest-neighbor; Alta qualidade usa suavização de imagens; Automático escolhe conforme redução/ampliação. O zoom não muda o JSON. Em redução, pixels e letras pequenos têm limites físicos de legibilidade.
- Arquivos Pocket: seleção inicial considera contêineres com controles em vez de cair em generic_label. Perfil Pocket é aplicado ao abrir arquivos com sufixo _pocket.

## Arquivos principais

src/app.js, src/inspection.js, src/quality.js, src/geometry.js, src/layout.js, src/model.js, src/native-preview.js e src/renderer.js. Testes: test/inspection.test.js, test/inspection-ui.js, test/slot-inspection.test.js e test/storage-bars.test.js.

## Validação

48 testes unitários passaram, incluindo HUD e Dev Console reais, variantes estruturais de slot, movimento relativo, reordenação/undo e visibilidade de barras. A verificação de abertura/exportação preserva os 207 JSONs UI locais. Integração Electron passou para posição numérica e reordenação no Dev Console, texto dinâmico do HUD, simulação sem mutação, label estático ao vivo, undo e comparação dos modos em 67%, 183% e 200%. Capturas locais em test/inspection/.

## Uso

Selecione um controle e abra Inspector. Consulte HIERARQUIA E POSIÇÃO CALCULADA, ajuste X/Y ou selecione o pai. Use Anterior/Próximo no contêiner para reordenar com confirmação. Para examinar o elemento sob o cursor, escolha Estrutura/Hitboxes/Layout na barra. Para o título do HUD, em Simular #/$ edite #hud_title_text_string. Para texto dinâmico de um label selecionado, use Texto simulado do label. Escolha o modo na lista Qualidade do preview.

## Limites

Não há conversão automática de stacks em painéis. Mover entre contêineres arbitrários e resolver todas as expressões de layout continuam exigindo edição cuidadosa do JSON; a inspeção permite localizar o pai e as propriedades reais. Texto vertical segue a geometria do label: não foi inventada propriedade JSON não encontrada nos samples. Renderers nativos 3D/serviços e outros bugs de fidelidade de menus continuam parcialmente simulados. Estes testes não certificam que todos os menus e estados do Minecraft sejam reproduzidos.
