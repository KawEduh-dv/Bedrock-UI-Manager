# Atualização R36 —26/10/2026

Investigação de fonte, sem nova execução REA nativa. A indisponibilidade de Ghidra descrita no histórico foi superada na r35 (ver REA_NATIVE_SETUP_PLAN_R34.md); o EPERM de Minecraft permanece sem mudança e não foi repetido.

Correção local: drawModel aceita câmera de referência cacheada (até8 por geometria) para escala/origem estáveis quando cursor altera yaw/pitch ou pose da cabeça. Não muda o enquadramento dos renderers sem interação. live_horse_renderer acompanha o mouse na simulação por padrão; #look_at_cursor=false explícito desativa. É uma política do preview, não uma propriedade nativa nova exportada. Eventos que produzem os mesmos ângulos limitados não redesenham o preview. 100 movimentos além dos mesmos limites produziram0 mudanças, teste unitário.

446 unitários passaram. GUI de eventos reais testou fixture Visual/InGame e depois horse_screen.json/geometria real dos Samples, com câmera estável e JSON intacto. Registro artifacts/v08-r36-samples-horse-camera.json; captura artifacts/v08-r36-entity-camera.png. A inspeção visual confirma cavalo ainda fora do fundo e sobre slots; LIVE-002 permanece Em desenvolvimento. Não usar esta correção de interação como prova de enquadramento nativo, equipamentos, materiais ou fidelidade Minecraft. O pequeno controle30% e a projeção pela largura continuam incompatíveis com a referência humana; ainda falta determinar contrato nativo comparável.

---

# live_horse_renderer — investigação controlada,24/10/2026

## Limite da evidência

A captura do usuário mostra o cavalo centralizado dentro do fundo no Minecraft e um modelo pequeno/vazando no Studio. Isso comprova discrepância visual, mas não determina a matriz de projeção nativa. Não aplicar um offset específico a horse_screen para mascarar a causa.

A tentativa REA open_binary para Minecraft.Windows.exe da instalação Microsoft.MinecraftUWP1.26.5203.0 foi recusada: filesystem-read/access_denied, EPERM, retryable=false. O caminho resolveu para C:/XboxGames/7792D9CE-355A-493C-AFBD-768F4A77C3B0/Content/Minecraft.Windows.exe. Não houve descompilação ou execução deste binário pelo REA; nenhuma permissão foi alterada. Ghidra/IDA/Kuna não configurados. Evidência PE anterior no cohtml permanece em REA_EVIDENCE.json e não revela o contrato de live_horse_renderer.

Nenhuma observação nativa nossa de horse_screen ocorreu: a automação Computer Use foi interrompida por Escape enquanto o Launcher carregava. As fotos são evidência humana; enquadramento/DPI/estado ainda não foram normalizados no laboratório.

## Arquivos reais consultados

Samples: C:/Users/KawEduh.DESKTOP-1MNB16I/Documents/bedrock-samples-main/bedrock-samples-main/resource_pack.

ui/horse_screen.json: horse_renderer tem54x54; horse_custom_panel usa30%x30%, offset[0,30%]; horse_custom usa type custom/renderer live_horse_renderer, layer4, anchors center e binding #entity_id. Instância do painel em[25,18]. Background é imagem separada layer3. O retângulo do controle não define sozinho o tamanho projetado do cavalo.

ui/horse_screen_pocket.json: renderer40%x40%, offset[5%,30%]; half_screen_renderer alterna horse_custom_panel e camel_custom_panel por #is_camel. Camel usa28%x28%, offset[5%,35%]. Mesmo renderer é usado em mais de uma entidade. Não restringir o contrato a um cavalo marrom.

ui/ui_common.json: entrada/saída usa animações size com eventos screen.entrance_push/pop e screen.exit_push/pop, reset screen_animation_reset. Isso anima o controle UI e não descreve os ossos da entidade.

entity/horse_v3.entity.json: identifier minecraft:horse, min_engine_version1.17.10, geometry.horse.v3/geometry.horse.baby, material horse_leather_armor, render controller controller.render.horse.v4. Versões v1/v2 têm regras diferentes; não selecionar apenas pelo nome mais novo. Scripts incluem escala de bebê, movimento, olhar, rear/eat/tail e queries Molang. Não executar scripts arbitrários de add-ons.

render_controllers/horse.v4.render_controllers.json: texturas por variant/mark_variant; armadura pelo slot4; Saddle/Bit/Bridle dependem de is_saddled, Reins também has_rider; Bag/MuleEar desativados nesta definição de cavalo. Bebê tem outra geometria e texturas. A existência desse pipeline da entidade não prova que o renderer nativo usa todos esses passos da mesma forma na UI.

models/entity/horse_v3.geo.json:64x64,22bones/23cubos, bounds4x3,offset[0,1.5,0]. baby_horse.geo.json:64x64,10bones/10cubos,bounds3x3.5,offset[0,1.25,0]. animations/horse_v3.animation.json contém seis definições de ossos; não confundir com keyframes JSON UI.

## Diferenças comprovadas no Studio

src/entity-studio.js usa uma geometria global e horse_brown fixo. Não resolve #entity_id para snapshot da entidade, variante, marcações ou equipamento. Partes opcionais são ocultadas permanentemente. Não há pipeline geral de render controller/material/Molang. Seguir o cursor depende de #look_at_cursor=true, uma configuração do editor sem contrato nativo comprovado.

src/entity-model.js projeta cubos em canvas2D ortográfico e ordena faces por profundidade média, sem depth buffer. O modo chamado native usa enquadramento pela largura do pequeno controle, padding.92 e minY. O nome do modo não constitui equivalência nativa; não afirmar fidelidade.

## Próxima ação verificável

Construir fixture comparável de adulto/bebê, variante, sela/armadura e cursor com metadados iguais; distinguir fundo UI, retângulo renderer e bounds projetados. Capturar pixels/geometria no laboratório. Corrigir enquadramento e resolver estados por mecanismo geral comprovado, sem exceções por nome de tela e sem inferir #entity_id a partir de nomes de recursos.

## Fontes primárias

- https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/ui/horse_screen.json
- https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/entity/horse_v3.entity.json
- https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/render_controllers/horse.v4.render_controllers.json
- https://learn.microsoft.com/en-us/minecraft/creator/reference/content/visualreference/render_controller.v1.8.0?view=minecraft-bedrock-stable
- https://learn.microsoft.com/en-us/minecraft/creator/reference/content/visualreference/actor_resource_definition.v1.10.0?view=minecraft-bedrock-stable
