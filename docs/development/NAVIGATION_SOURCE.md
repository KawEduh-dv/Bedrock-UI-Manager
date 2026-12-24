Entendi perfeitamente! Você quer que o Bedrock UI Studio tenha um sistema de navegação bidirecional entre referências, parecido com o Ir para Definição e Encontrar Todas as Referências do VS Code, mas adaptado ao JSON UI do Minecraft Bedrock.

E o mais importante: cada parte de `elemento@namespace.image` terá uma função diferente quando você segurar Ctrl e clicar.

Por exemplo:

Referência JSON UI

elemento

@

namespace

.

image

Ctrl + clique em `elemento`

Abre a lista de locais onde essa instância é usada ou referenciada, respeitando o escopo dela.

Ctrl + clique em `namespace`

Abre o arquivo que declara esse namespace e destaca sua declaração.

Ctrl + clique em `image`

Vai diretamente à definição original de `image` dentro de `namespace`.

Ctrl + clique na definição original `image`

Mostra todas as UIs que chamam essa definição, incluindo `elemento@namespace.image`, com arquivo, linha e controle.

Abaixo está o prompt para adicionar essa funcionalidade à versão 0.8.

# CODEX — BEDROCK UI STUDIO 0.8 BETA: NAVEGAÇÃO BIDIRECIONAL ENTRE ELEMENTOS, NAMESPACES E REFERÊNCIAS

## MISSÃO

Continue o desenvolvimento do Bedrock UI Studio no estado atual do projeto.

Adicione este requisito ao `V0.8_REQUIREMENTS`, preserve os IDs anteriores e implemente a funcionalidade junto das demais melhorias planejadas para a versão 0.8 Beta.

Quero um sistema universal de navegação entre arquivos JSON UI, semelhante ao VS Code, mas capaz de compreender a sintaxe, os namespaces e as referências do Minecraft Bedrock.

**O sistema precisa permitir ir da instância até sua definição original e da definição original até todas as instâncias que a utilizam.**

## 1. INTERPRETAR CORRETAMENTE AS REFERÊNCIAS

Exemplo:

`elemento@namespace.image`

Nesse exemplo:

- `elemento`: nome ou alias da instância local.
- `namespace`: namespace que contém a definição referenciada.
- `image`: nome da definição referenciada.

O editor deve reconhecer separadamente cada parte, não tratar a referência inteira como uma string indivisível.

Essa interpretação deve funcionar dentro de:

- `controls`.
- Templates.
- Factories.
- Grids.
- Stack Panels.
- Referências herdadas.
- Definições compartilhadas.
- Arquivos de add-ons.
- Arquivos vanilla.

## 2. CTRL + CLIQUE NO NOME ANTES DO @

Exemplo:

`elemento@namespace.image`

Ao segurar Ctrl e clicar em `elemento`, quero visualizar um menu:

**Encontrar usos desta instância**

O menu deve mostrar os arquivos e controles que referenciam a instância local, quando essas referências existirem.

Exemplo:

```
Usos de elemento

inventory_screen.json
  └── inventory_panel → elemento

custom_screen.json
  └── custom_container → elemento

[Ver todas as referências]
```

Os resultados devem ser calculados a partir do projeto real.

Se esse alias for local e não possuir usos externos resolvíveis, mostrar isso claramente, sem inventar referências.

Diferenciar usos do alias local de usos da definição compartilhada `namespace.image`.

## 3. CTRL + CLIQUE NO NAMESPACE

Exemplo:

`elemento@namespace.image`

Ao clicar em `namespace` com Ctrl:

1. Consultar o índice de namespaces.
2. Identificar o arquivo que declara `namespace`.
3. Abrir esse documento.
4. Posicionar o cursor na declaração `"namespace"`.
5. Destacar a declaração.
6. Preservar o arquivo anterior no histórico de navegação.

Se vários arquivos declararem o mesmo namespace, mostrar um menu com os arquivos candidatos, sem escolher arbitrariamente o primeiro.

Exemplo:

```
Namespace: common

common.json
custom_common.json
addon_common.json
```

Cada resultado deve incluir seu caminho completo e pack de origem.

## 4. CTRL + CLIQUE NA DEFINIÇÃO APÓS O PONTO

Exemplo:

`elemento@namespace.image`

Ao segurar Ctrl e clicar em `image`:

1. Resolver `namespace`.
2. Localizar a definição `image`.
3. Abrir o arquivo correto.
4. Posicionar o cursor na definição.
5. Selecionar `image` na Hierarquia.
6. Mostrar suas propriedades no Inspector.
7. Permitir editar a definição original.

Não abrir apenas o arquivo na primeira linha.

Quero chegar exatamente ao elemento responsável.

## 5. NAVEGAÇÃO INVERSA — PRINCIPAL REQUISITO

Agora o caminho contrário.

Imagine que o usuário acessou a definição original:

```
{
  "namespace": "common",
  "image": {
    "type": "image",
    "texture": "textures/ui/example"
  }
}
```

Ao segurar Ctrl e clicar na chave `image` da definição, quero abrir:

**Encontrar todos os usos de common.image**

Exemplo:

```
Referências encontradas

inventory_screen.json
  Linha 125
  elemento@common.image

start_screen.json
  Linha 78
  logo@common.image

custom_screen.json
  Linha 243
  background@common.image
```

Ao clicar em qualquer resultado:

- Abrir o arquivo.
- Ir para a linha.
- Destacar a referência.
- Selecionar o controle correspondente na Hierarquia, quando disponível.

**Não quero pesquisar manualmente onde essa definição foi chamada.**

O sistema também deve encontrar referências indiretas através de templates, quando sua relação puder ser resolvida.

## 6. MENU DE REFERÊNCIAS SEMELHANTE AO VS CODE

Implementar um pequeno painel de resultados com:

- Nome do elemento.
- Namespace.
- Arquivo.
- Caminho relativo.
- Linha e coluna.
- Tipo de referência.
- Preview do trecho JSON.
- Pack de origem.

Ações:

- Abrir.
- Abrir em outra aba.
- Ir para definição.
- Encontrar todas as referências.
- Copiar nome completo.
- Copiar caminho.
- Ver cadeia de dependências.

Permitir navegar pelos resultados usando teclado.

Se houver muitas referências, usar uma lista virtualizada.

## 7. SUPORTE A VARIÁVEIS E OUTRAS REFERÊNCIAS

Expandir o mesmo mecanismo para:

- `$variables`.
- `_global_variables.json`.
- Namespaces.
- Animações.
- Templates.
- Bindings resolvíveis.
- Referências de controles.
- Texturas.
- Arquivos registrados em `_ui_defs.json`.
- Definições utilizadas por factories.

Exemplos:

**Ctrl + clique em uma variável:** abrir sua declaração.

**Encontrar referências da variável:** mostrar todos os controles que a utilizam.

**Ctrl + clique em referência de animação:** abrir a animação correspondente.

**Ctrl + clique em textura:** localizar o recurso no Gerenciador de Texturas.

Não interpretar palavras idênticas em escopos diferentes como sendo necessariamente a mesma referência.

## 8. HISTÓRICO DE NAVEGAÇÃO

Adicionar:

- Alt + Esquerda: voltar.
- Alt + Direita: avançar.
- Ir para definição.
- Voltar ao último uso.
- Abrir arquivos recentes.

Exemplo:

```
inventory_screen.json
   ↓
common.json
   ↓
animation_defs.json
   ↓
Voltar
   ↓
common.json
   ↓
Voltar
   ↓
inventory_screen.json
```

Preservar abas, seleção, posição do cursor e scroll.

## 9. INTEGRAÇÃO COM HIERARQUIA E INSPECTOR

Ao selecionar qualquer elemento, oferecer:

**Referências e Origem**

Com:

- Arquivo de origem.
- Namespace.
- Nome da definição.
- Alias local.
- Definição base.
- Usos encontrados.
- Referências indiretas.
- Templates relacionados.

Ações:

**Abrir origem**

**Encontrar todos os usos**

**Ver dependências**

**Editar definição compartilhada**

**Editar instância local**, quando possível.

Adicionar essas ações também ao menu de botão direito do preview.

Assim a navegação não dependerá exclusivamente do editor JSON.

## 10. ÍNDICE DE SÍMBOLOS REAL

Implementar ou aprimorar um índice incremental do workspace contendo:

- Declarações de namespaces.
- Definições.
- Referências diretas.
- Instâncias.
- Variáveis.
- Animações.
- Templates.
- Bindings.
- Dependências.
- Arquivos de origem.

Utilizar análise estrutural do JSON com posições de tokens no documento, não uma pesquisa global ingênua por substrings.

Distinguir:

- Declaração.
- Referência.
- Instância.
- Template.
- Variável.
- Propriedade comum sem significado de referência.

Atualizar o índice quando um arquivo mudar ou for removido.

Considerar alterações não salvas.

Não exigir salvar os arquivos para encontrar referências novas.

## 11. PACKS E NAMESPACES REPETIDOS

O usuário pode importar:

- Vanilla Bedrock.
- BR_RP.
- Bedrock UI+.
- PokéCraft.
- Outros packs.

Namespaces e nomes podem aparecer em múltiplos arquivos ou packs.

O resolvedor precisa considerar:

- Projeto ativo.
- Pack de origem.
- Versão.
- Ordem de resolução e precedência comprovada.
- Referências disponíveis.
- Definições duplicadas.
- Dependências ausentes.

Quando houver ambiguidade, mostre os candidatos.

Não invente uma resolução definitiva.

## 12. PERFORMANCE

O índice deve ser incremental, eficiente e não bloquear a interface.

Evite procurar por todas as referências em milhares de arquivos a cada Ctrl + clique.

Cacheie resultados e invalide somente arquivos afetados.

Use processamento adequado para workspaces grandes.

## 13. TESTES OBRIGATÓRIOS

### Teste A — Ir para namespace

Ctrl + clique em `namespace` abre a declaração correta.

### Teste B — Ir para definição

Ctrl + clique em `image` abre sua definição original e a seleciona.

### Teste C — Navegação inversa

Ctrl + clique na declaração original de `image` mostra as referências, incluindo `elemento@namespace.image`.

### Teste D — Alias local

Ctrl + clique em `elemento` apresenta somente os usos relevantes do alias, sem misturá-los aos usos de todas as instâncias de `namespace.image`.

### Teste E — Múltiplas referências

A mesma definição usada por diversas telas deve listar todos os locais resolvidos.

### Teste F — Packs desconhecidos

Testar em:

- Vanilla.
- BR_RP.
- Bedrock UI+.
- PokéCraft.
- `pastazita_da_ui/ui`.

### Teste G — Arquivo não salvo

Editar uma referência sem salvar e verificar se o índice é atualizado.

### Teste H — Namespace repetido

Mostrar candidatos e sua origem sem navegar silenciosamente ao arquivo errado.

### Teste I — Hierarquia e Inspector

Testar os mesmos comandos fora do editor JSON.

### Teste J — Desempenho

Medir tempo de indexação e navegação em bibliotecas grandes.

## 14. INTEGRAR AO V0.8_REQUIREMENTS

Adicione os novos requisitos ao sistema de rastreabilidade.

Não apague IDs anteriores.

Atualize:

- `V0.8_PROGRESS.md`
- `V0.8_TEST_RESULTS.md`
- `V0.8_BLOCKERS.md`
- `V0.8_HANDOFF.md`

Não declare esse módulo validado até demonstrar navegação nos dois sentidos em arquivos reais.

Continue depois com os demais requisitos pendentes da versão 0.8 Beta.

## REGRA FINAL

**QUERO UM SISTEMA COMPLETO DE IR E VOLTAR ENTRE ELEMENTOS, INSTÂNCIAS, NAMESPACES E DEFINIÇÕES.**

Se clico na referência, encontro sua origem.

Se clico na origem, encontro quem a utiliza.

Se clico no namespace, encontro onde ele é declarado.

Se clico no alias local, encontro os usos daquela instância sem confundi-la com outras instâncias da mesma definição.

Tudo isso deve funcionar por Ctrl + clique, menu de contexto, Hierarquia e Inspector.

**Implemente esse comportamento universalmente em JSON UI e preserve o histórico, a performance e a compatibilidade com os outros módulos do Studio.**

Um detalhe que deixei explícito: `elemento` e `image` não são necessariamente a mesma coisa. O primeiro identifica uma instância local, enquanto `image` identifica a definição reutilizável. Separar os dois evita que a busca retorne centenas de resultados errados.

E, como você pediu, clicar na definição original de `image` vai permitir voltar para todas as UIs que a chamam — inclusive aquela onde você começou a navegação.