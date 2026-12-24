# Biblioteca de referência offline

Abra **Ajuda → Biblioteca de referência offline**. A Biblioteca reúne propriedades, tipos de controle, animações, curvas, renderers, bindings e exemplos práticos, com explicação, exemplo de JSON e demonstração. A linha de status mostra quantas entradas há e quantas a busca encontrou; esse número acompanha a versão do aplicativo.

## Buscar

Pesquise pelo identificador, por termos em português ou inglês ou por uma palavra com uma letra trocada. Filtre por categoria ou use **Somente favoritos**. **Relacionados** leva às propriedades usadas junto com a entrada aberta. Uma busca sem resultado não mantém a demonstração anterior na tela.

A estrela e as **Notas pessoais locais** ficam no perfil do aplicativo neste computador, não no pack. Cada nota aceita até 4000 caracteres. Se o armazenamento falhar, o status avisa, e as notas antigas não são apagadas.

## Demonstração

A demonstração usa o mesmo motor de prévia do editor, num canvas separado. Play e a agulha controlam só o tempo do exemplo. Eventos de botão são simulados: não fecham o aplicativo nem executam comandos no projeto. **Mostrar limites da demonstração** desenha a geometria e começa desligado.

O JSON do exemplo pode ser editado. **Aplicar JSON somente na demonstração** muda só o exemplo; texto inválido mantém a última prévia válida. **Restaurar exemplo** volta ao ponto inicial. A textura quadriculada é gerada para a demonstração e não sai na exportação. Nenhum documento, histórico de desfazer ou simulação do projeto muda por causa desses exemplos.

## Ocorrências no workspace

**Indexar ocorrências do workspace** procura nos JSONs já carregados, sem executar scripts nem baixar nada. A varredura pode ser cancelada e para em 100000 campos por execução; nesse caso ela avisa que o resultado é parcial. Cada ocorrência mostra arquivo, namespace e caminho no JSON e abre a origem exata. Encontrar uma chave num pack mostra que alguém a usou, não que o jogo a aceita. Quando os arquivos mudam, indexe de novo.

## Fontes e limites

A Biblioteca funciona sem rede. **Abrir fonte online** abre a documentação de origem só quando você pede. As descrições foram escritas para o aplicativo a partir dos samples oficiais e da Bedrock Wiki, e não substituem o teste na versão do Minecraft que você quer atingir. A demonstração mostra o motor da prévia; ela não prova que o jogo desenha igual.
