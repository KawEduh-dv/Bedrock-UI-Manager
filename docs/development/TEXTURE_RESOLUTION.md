# Como a prévia escolhe o arquivo de uma textura

Uma referência como `textures/ui/botao` pode achar mais de um arquivo. Esta é a regra que a prévia usa. Ela está em `Resources.texturePath` e `sourceLayers`, em `src/resources.js`, e a janela Recursos lê a mesma lista.

## Entre fontes

As fontes formam camadas, da que perde para a que vence:

1. Base vanilla
2. Pastas extras (entre elas, vale a adicionada por último)
3. Pack aberto

A camada mais alta que tem a textura responde, qualquer que seja a extensão de cada arquivo. Um `apple.png` no pack vence um `apple.tga` da vanilla, e o contrário também. Uma referência que escreve a extensão não atravessa camadas: `textures/items/apple.tga` com `apple.png` no pack e `apple.tga` na vanilla abre o `.png` do pack.

A base é a página de sobrescrita da wiki ([Overwriting Assets](https://wiki.bedrock.dev/concepts/overwriting-assets)): texturas são sobrescritas pelo caminho, e cada pack entra por cima dos anteriores. A wiki não fala de extensões.

## Dentro de uma fonte

Quando a mesma fonte tem o nome com duas extensões:

1. Vale a extensão escrita na referência, se esse arquivo existir.
2. Sem extensão, ou com uma extensão que a fonte não tem, vale a ordem `.png`, `.tga`, `.jpg`, `.jpeg`.

Essa ordem é uma escolha da prévia. Nem os samples nem a wiki dizem o que o jogo faz: os samples têm 7 nomes com `.png` e `.tga` juntos, como `textures/blocks/tallgrass`, sem nada que diga qual vale. Por isso o nome ganha um aviso em Diagnósticos, e cada arquivo gêmeo tem a sua própria imagem no cache.

Os metadados (`nome.json`) valem para os dois arquivos, e também seguem a camada mais alta.

A exportação para pasta leva os dois arquivos, porque o grafo de dependências guarda a textura, não a extensão escrita.

Um nome com extensões repetidas, como `botao.png.png`, é a mesma textura de `botao`: a identidade tira todas elas, para continuar igual quando é aplicada de novo sobre uma chave. A referência que não escreve o nome do arquivo ganha o aviso de caminho fora do padrão.

## Pastas em link ou junção

O app não atravessa link nem junção. A exportação em ZIP também não atravessa, e a exportação em pasta recusa arquivo de fora da origem, então seguir o link só na prévia mostraria o que não sai no pack. Por isso a varredura conta o que pulou (`scan` com `links`, `describeLinks`) e avisa no Explorador, em Diagnósticos, quando uma textura está atrás do link, e na janela Recursos.

Para link de pasta, **Adicionar esta pasta** abre o destino como pasta extra, com o caminho do link como prefixo. Ela fica somente leitura e com vigilância própria, na pasta real. Como o app nunca atravessa o link, não existe ciclo: quem aponta para uma pasta que contém o pack é só avisado. Um link criado com o pack aberto aparece quando o pack abrir de novo.

## O que falta confirmar no Minecraft

1. Faça um pack com `textures/items/apple.png` em cor sólida e ative-o por cima da vanilla, que traz `apple.tga`. O item deve aparecer com a cor do pack.
2. Faça um pack com `textures/ui/teste.png` vermelho e `textures/ui/teste.tga` azul, e uma tela com três imagens: `textures/ui/teste`, `textures/ui/teste.png` e `textures/ui/teste.tga`. Anote a cor de cada uma.
3. Faça um pack com `textures/ui/botão azul.png` e uma tela que use essa imagem. Os samples não têm acento nem espaço em nenhum caminho, então a prévia avisa, sem bloquear.
4. Faça um pack com `textures/ui/dupla.png.png` e uma tela com `textures/ui/dupla` e `textures/ui/dupla.png.png`. Anote qual delas o jogo mostra.

Se o jogo divergir, ajuste `textureExtensions` e `texturePath`, e atualize esta página e o aviso.
