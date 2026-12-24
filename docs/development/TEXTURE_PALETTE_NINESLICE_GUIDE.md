# Paleta e zoom nine-slice

Abra uma textura pelo lápis no Inspector ou pelos Recursos. No editor, a pasta acima das cores abre a biblioteca. Cada entrada tem sua faixa de cores; a busca ignora acentos. Carregar uma paleta muda as cores disponíveis, sem recolorir a imagem.

A engrenagem ao lado abre as opções. Escolha tamanho das amostras ou quantidade de cores, edite a amostra selecionada, ordene por matiz/saturação/brilho/luminância/R/G/B/alpha e escolha ordem crescente/decrescente. Os ícones de gradiente interpolam entre a primeira e a última cor; os ícones Desfazer/Refazer afetam só a paleta.

Use Nome do preset e Salvar para guardar até24 paletas locais RGBA. A biblioteca permite carregar ou excluir esses presets. Importar/Exportar GPL usa o formato GIMP: guarda RGB, sem transparência. Os seis presets de rampa e Studio são criações próprias; nenhuma paleta Aseprite foi redistribuída.

Na biblioteca, há42paletas offline:7Studio e35ColorBrewer. As faixas mostram as cores antes de carregar; pesquise ColorBrewer para filtrar os designs externos. Passe o mouse para ver autor/origem/licença. ColorBrewer usa Apache2.0, com crédito Cynthia Brewer e licença/NOTICE incluídos em dist/licenses na build.

O ícone de link abre a lista Lospec no navegador. Para importar, digite o slug(por exemplo sweetie-16) ou um link HTTPS de paleta Lospec e use o ícone de carregar. O Studio faz uma requisição pública JSON somente nessa ação, sem enviar projeto/texturas/binários. Após carregar, a paleta fica guardada localmente; pode ser reutilizada offline. Erros de rede/nome não substituem a paleta atual. O catálogo offline incluído é independente do catálogo remoto Lospec. A API não informa uma licença universal para todas as contribuições; origem/autor são preservados quando fornecidos.

Ao salvar uma textura sem caminho, aparece Salvar textura no pack. Digite, por exemplo, textures/ui/meu_botao.png e confirme pelo disquete. Cancelar não cria arquivos. O campo no rodapé permite escolher outro destino nas próximas cópias. Uma imagem já existente não é sobrescrita; escolha outro nome. PNG e metadados nine-slice usam o mesmo nome. Salvar cópia e aplicar muda somente o vínculo do controle escolhido, com Undo no JSON; o arquivo original permanece intacto.

Em Nine-slice, ative/ajuste as bordas e abra o ícone de teste em outros tamanhos. O viewer tem dimensões lógicas de saída separadas do zoom:25–800%, menos/mais,100% e Ajustar. Ctrl+roda amplia; a roda normal rola a área. Arraste as alças para testar formatos. A200%,40pixels de arraste alteram20pixels na dimensão lógica. Testar zoom/tamanho não altera a textura nem os metadados salvos; as bordas são editadas no painel anterior.

Transportes de animação/cenários agora ficam isolados por documento. Trocar abas e sair da timeline restaura o estado anterior, pausado. Estes testes não substituem a comparação da UI exportada no Minecraft.

Nas Transformações da imagem no Inspector, Aplicar à textura e ao JSON também pergunta o destino de cada PNG gerado (r36). Por exemplo, textures/ui/botoes/confirmar.png. Cancelar não modifica aquele controle nem cria arquivo. Em seleção múltipla, as cópias já confirmadas anteriormente continuam aplicadas; cada controle mantém seu Undo. O nome escolhido é usado na referência JSON sem a extensão PNG.
