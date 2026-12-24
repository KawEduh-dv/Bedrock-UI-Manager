# Reprodução da auditoria contra o código corrigido

Etapa REPRODUCAO-AUDITORIA da onda 3 (frente infra3), feita em 09/11/2026 sobre o HEAD 8b615f4 da branch fix/infra3 (base c490d3e, com as ondas 1 e 2 fundidas), com `pnpm build` antes de rodar.

A pergunta era: os scripts que a auditoria usou para achar cada defeito marcado como corrigido ainda acham o defeito? Esta página lista o que ainda reproduz, o que não reproduz e o que não deu para concluir, com a evidência de cada um. Nada foi corrigido nesta etapa.

## Resultado

Dos 220 defeitos marcados como corrigidos em `estado-defeitos.json`:

| Resultado | Quantos |
| --- | --- |
| Não reproduz | 191 |
| Ainda reproduz, inteiro ou em parte | 4 |
| Inconclusivo: o script não chega ao ponto que mede | 20 |
| Sem script: achado durante a correção, fora da auditoria | 5 |

Os 4 que ainda reproduzem são parciais. Em todos, o caso principal citado na evidência foi corrigido e sobrou um caso vizinho:

1. **INS-013**: clicar no filho de um stack, no canvas, seleciona o stack, e a explicação 'Elemento clicado: s2 · Contêiner selecionado: stack', com o botão 'Inspecionar filho clicado', fica em y=2014. A área visível do Inspector vai de 80 a 933. A nota de restrição que a correção pôs no topo só aparece quando o filho é selecionado pela árvore.
2. **ANIM-19**: criar animação de size ou offset falha quando o valor tem soma com espaços, como `['100% - 10px', 12]` e `['10%', '5% + 2px']`, uma forma comum nos samples. A mensagem é 'Quantidade de componentes incompatível com size/offset.' e o diálogo fica aberto. default, fill, %c e %sm funcionam.
3. **BIB-26**: em inglês, o menu principal continua mostrando 'Ferramentas'. Falta essa chave em `src/i18n/app.en.json`, e as vizinhas (Arquivo, Editar, Exibir, Recursos e Ajuda) estão lá.
4. **BIB-28**: o rótulo 'Texto completo do formulario', sem acento, continua na receita do minuto (`src/reference-recipes.js:290`). O teste `test/help-typography.test.js` não lê os rótulos de `inputs` das receitas, por isso não pegou.

Os quatro foram para newProblems no resultado da etapa.

## Como foi feito

- `scripts/reproduzir-auditoria.mjs` monta a lista: para cada defeito corrigido, o primeiro script citado na evidência (nome do arquivo ou prefixo como `s07`, `16.log` ou `a21`). Ao todo são 149 scripts para 207 defeitos, e 13 defeitos não têm script. O script copia cada área de `artifacts/audit/<área>` do repositório principal para `artifacts/audit/<área>` desta pasta, troca o caminho antigo, roda tudo pela fila (`artifacts/heavy-slot.mjs`) e grava a saída de cada script e um `resultados.json`. Ele não julga: os scripts da auditoria imprimem observações, não asserções. O julgamento abaixo é a comparação da saída nova com a evidência de cada defeito (`node scripts/revisao-defeito.mjs ID`).

  ```
  node scripts/reproduzir-auditoria.mjs --from=<repo da auditoria>/artifacts/audit --fila=<repo>/artifacts/heavy-slot.mjs --timeout=420
  node scripts/reproduzir-auditoria.mjs --from=... --only='^dados/s0[89]' --out=artifacts/reproducao-4
  node scripts/reproduzir-auditoria.mjs --from=... --list
  ```

- Rodadas: a rodada 1 passou pelos 149 scripts (cerca de 1 hora na fila). A rodada 2 repetiu 19 scripts depois dos ajustes, a rodada 4 repetiu 5 e a rodada 6 repetiu 4. Também rodaram variantes escritas para esta etapa, todas guardadas em `artifacts/audit/<área>`: `dados/s17-espera.mjs`, `ux/31-dialogo.mjs`, `texturas/s04-explorador.mjs`, `animacoes/35-duas-animacoes.mjs`, `animacoes/33-oficial-editar.mjs` e `desenho/s03-quick.mjs`. `build/14-lifecycle.mjs` rodou com uma cópia do HEAD sem dist, feita com `git archive`.
- **Rodada sem base vanilla.** Nesta máquina os samples ficam em `C:\Users\Coneg\Documents`. Depois da correção do BLD-02, o app acha a base mesmo com Documentos no OneDrive, então os scripts 'sem base' da rodada 1 rodaram com a base e não mediam nada. Os 8 scripts desse caso rodaram de novo com `USERPROFILE` e `HOME` apontando para uma pasta vazia. A Biblioteca confirmou `files: 0`. Os julgamentos de DES-01, INS-001, UX-01, BIB-01, BLD-01, DADOS-06, ANIM-03 e UX-18 vêm dessa rodada.
- **Linha de base dos testes.** Para os inconclusivos, a tabela cita o teste de regressão do defeito e o resultado dele em `artifacts/wt/integracao2/artifacts/fusao2/ui-regressao-2/results.json`. Esse arquivo é a linha de base da onda 2, com os 348 aprovados. Os testes unitários citados rodaram de novo nesta etapa e estão marcados como 'passou agora'.

### Ajustes nos scripts

Cada ajuste existe para o script chegar ao ponto que mede, quando outra correção mudou a interface no caminho. Nenhum muda o que o script observa. Todos estão em `adaptations` no próprio `scripts/reproduzir-auditoria.mjs`, com o porquê.

| Ajuste | Por quê |
| --- | --- |
| Fechar a aba entre um caso e outro com `studioTest.closeTab(i, {discard: true})` em vez do botão direito (scripts de dados) | Desde o UX-17, o botão direito abre o menu da aba, que depois cobre o botão Abrir. |
| Clicar em 'Restaurar todos' se a caixa Rascunhos guardados abrir junto com o app (todas as áreas) | Na auditoria, os rascunhos voltavam sozinhos como abas. Hoje a caixa pergunta antes e cobre a janela. |
| Esc depois de 'Renomear' em `animacoes/12-comportamento-excluir.mjs` | Desde o ANIM-24, Renomear abre uma caixa própria em vez de `prompt()`. |
| `build/11-security.mjs` em modo de teste | Desde o BLD-09, `window.studioTest` não existe fora do modo de teste, e o script esperava por ele. |
| Scripts de ux em modo de produção esperam a página carregada, não `studioTest` | Mesmo motivo. |
| Pasta temporária nova para os perfis da Biblioteca | Os scripts usavam a pasta da sessão da auditoria, com perfis que ainda tinham rascunhos de 06/11. Só os packs de teste são copiados de lá. |
| Copiar `fake-editor.exe` e `fake-editor.cs` | São o editor externo falso dos scripts de texturas. |

## Observações fora dos defeitos

- **Explorador vazio logo depois de renomear um arquivo fora do app.** Em `texturas/s04-novos-renomeados.mjs`, a lista do Explorador saiu vazia 1,7 s depois do rename. Com 2,5 s a mais (`s04-explorador.mjs`), ela aparece certa, com `renomeado.png`. Visto uma vez, sem medir quanto dura.
- **Arrastar a alça SE para além da NW grava size [1, 0.67].** Em `desenho/s15-resize.mjs`, 'cross se past nw' termina com o controle em 1 x 0,67, uma altura menor que 1 px e fracionária. O desenho novo grava pixels inteiros (DES-17), mas o redimensionamento que inverte o retângulo não.
- `animacoes/08-roundtrip-oficial.mjs` conta '217 next alterado' ao recompilar as cadeias oficiais pela função interna. No fluxo real, `animacoes/33-oficial-editar.mjs` mostra que editar `anim_portal_scale_big` mantém `anim_portal_scale_small` e o arquivo passa de 9705 para 9715 caracteres, com os 12 comentários. Por isso não foi tratado como defeito.
- Muitos scripts chegam ao fim com outra marcação de interface: seletores, rótulos e caixas novas. Os inconclusivos abaixo são esses casos. Para fechá-los, é melhor confiar nos testes de regressão do que reescrever os scripts da auditoria.

## Detalhe

### Ainda reproduz (4)

| ID | Defeito | Evidência desta rodada |
| --- | --- | --- |
| INS-013 | Restrições de layout: edição sem efeito aceita calada, explicação escondida e sem caminho para o resultado | inspector/18-more.mjs 2 (a parte '18.log 2' da evidência): clicar no filho s2 no canvas seleciona o stack, e a explicação 'Elemento clicado: s2 · Contêiner selecionado: stack' fica em y=2014 com o botão 'Inspecionar filho clicado' em y=2043, enquanto a área visível do Inspector vai de 80 a 933 (scrollTop 0); o status só diz 'Alterações não salvas'. A nota de restrição que a correção pôs no topo aparece quando o filho é selecionado pela árvore (inspector/16-misc e test/inspector-flow-child-ui.js), não neste caminho. |
| ANIM-19 | Criar animação de size falha em controles com default, fill ou %sm | animacoes/31-casos-reais.mjs: os valores citados (size default, fill, 100%c, 50%sm e color com $var) agora criam a animação. No mesmo script, size ['100% - 10px', 12] e offset ['10%', '5% + 2px'] (forma com espaços, comum nos samples) ainda falham com 'Quantidade de componentes incompatível com size/offset.' e o diálogo fica aberto. |
| BIB-26 | Tradução para inglês incompleta | biblioteca/s25-settings.mjs: com o idioma English, legendas, nota, Biblioteca e documentElement.lang ('en', também depois de reiniciar) saem em inglês, mas o menu principal continua mostrando 'Ferramentas'. A chave 'Ferramentas' (src/workspace-chrome.js:265) não existe em src/i18n/app.en.json; as vizinhas Arquivo, Editar, Exibir, Recursos e Ajuda existem. |
| BIB-28 | Erros de digitação nos textos de ajuda | Estático: src/reference-recipes.js:290 ainda mostra o rótulo 'Texto completo do formulario' (sem acento) na receita do minuto; o teste test/help-typography.test.js não lê os rótulos de inputs das receitas. |

### Inconclusivo (20)

| ID | Defeito | Evidência desta rodada |
| --- | --- | --- |
| DADOS-02 | Proteção de conflito é anulada ao reabrir o arquivo ou exportar cópia sobre ele | dados/s09-conflicts.mjs (rodada 4): os casos 1 e 2 rodam (a aba limpa acompanha o disco; a suja acusa ao salvar), mas o script para antes do caso 3 (reabrir e Ctrl+S): o botão Abrir fica coberto por uma caixa nova. test/disk-conflict-ui.js passa na linha de base. |
| UX-05 | 'Salvar no original' sobrescreve referência protegida sem aviso e remove a proteção | ux/25-diversos.mjs não consegue abrir ref.json como referência protegida (o caminho que ele usa não abre mais a aba), então Salvar no original não tem o que gravar: disco intacto e sem .bak, mas sem a aba ◇. Mesmo teste do DADOS-19 (test/protected-save-ui.js), que passa na linha de base. |
| DADOS-19 | Salvar no original sobrescreve referência protegida sem confirmação | dados/s09-conflicts.mjs para antes do caso 7 (mesmo motivo do DADOS-02). test/protected-save-ui.js passa na linha de base. |
| DADOS-22 | Erros técnicos crus, sem próxima ação, em toast que some em 6,5 s | dados/s08-save-failures.mjs lê só o toast, que agora fica vazio nas falhas (o aviso fica no status e no console de falhas). Não deu para conferir o texto das mensagens por este script. test/error-messages-ui.js passa na linha de base. |
| UX-15 | Salvar JSON inválido grava sem aviso e o status volta a 'Pronto' | ux/18-erros.mjs não chega ao Ctrl+S com JSON inválido: a edição do script não suja mais o documento e, depois, a caixa nova 'Arquivo não encontrado no disco' cobre o botão Abrir. Pela D8 o app grava e avisa; test/invalid-document-ui.js passa na linha de base. |
| UX-14 | Abrir pasta vazia ou sem pack mostra sucesso enganoso | ux/18-erros.mjs para antes do passo da pasta vazia (mesma caixa 'Arquivo não encontrado no disco' cobrindo o botão Abrir). test/projeto-ui.js ('pasta vazia ou sem pack explica o que aconteceu') passa na linha de base. |
| TEX-08 | Editor externo nunca abre a imagem selecionada, duplica arquivos e não detecta a gravação | texturas/s06-editor-externo.mjs procura o botão 'Abrir cópia em editor externo', que deixou de existir porque o arquivo editável abre no próprio lugar (a correção). test/external-editor-flow-ui.js passa na linha de base. |
| TEX-17 | Acentos são recusados na cópia de recursos e na importação | texturas/s13-diversos.mjs cai antes do passo E2 (mesmo botão 'Abrir cópia em editor externo'). test/resource-accent-ui.js passa na linha de base. |
| TEX-20 | Pasta em junção ou link é ignorada sem aviso | texturas/s13-diversos.mjs C: a textura em textures/ligada (junção) continua missing com a frase genérica 'Caminho não encontrado nas fontes de recursos'. A correção escolheu avisar em outro lugar (aviso da pasta ligada com um clique para incluir), que o script não lê. test/resource-links-ui.js passa na linha de base. |
| DES-21 | Inserção rápida mantém o menu aberto sobre o canvas e usa rótulos crus | desenho/s41-create-drag.mjs e s03-quick.mjs procuram na Inserção rápida um item com o texto cru 'button', que não existe mais (o item agora tem nome legível); por isso não medem se o menu fecha. test/quick-insert-ui.js ('mostra Painel, Texto, Imagem, Botão... e fecha o menu depois de inserir') passa na linha de base. |
| INS-019 | Setas em offset percentual mudam o percentual, e a forma com espaços é recusada | inspector/14-multi-nudge.mjs para antes das setas: procura uma textarea no primeiro grupo do painel múltiplo, que hoje tem campos de texto ('Valores diferentes · o valor digitado vale para todos'). O caso de 10% com setas fica com test/offset-nudge-percent.test.js. |
| INS-021 | Animação no Inspector: campo não sinaliza vínculo por anims e criação em filho não orienta | inspector/12-anim-bound.mjs chega aos passos 1 a 3 (arraste com offset '@b.mv' recusado com 'A posição vem de uma animação e não foi alterada'; Posição X desabilitado), mas cai antes do passo 6, o do campo sem sinal de vínculo por anims, procurando 'Posição X calculada'. test/property-animation-indicator-ui.js passa na linha de base. |
| ANIM-26 | Usuário novo não vê início, fim e easing durante a criação | animacoes/10-keyframes.mjs (o script que a evidência cita por último) não passa pelo diálogo de criação, então não mede De, Para e Curva. Coberto por test/animation-create-from-to-ui.js. |
| FID-08 | Hotbar do HUD aparece como retângulos verdes sintéticos | fidelidade/hud-probe.mjs só lista geometria: os 9 hotbar_slot_button seguem como button sem estados na layer 25 e hotbar_slots_renderer com w 0, que é a forma do sample. A pintura (os retângulos verdes) só aparece numa captura do hud_screen, que este script não faz. Coberto pela D106 e pelos testes citados no estado. |
| UX-09 | Submenus quebrados: 'Exibir' abre com 77 px, sobrepõem itens e não fecham ao escolher | ux/28-exibir.mjs não acha '#workspace-menu > summary' (o menu mudou de marcação) e não mede os submenus. test/menu-panels-ui.js passa na linha de base. |
| BIB-03 | Enums poluídos: Inspector grava valores que não existem e a Biblioteca os ensina | biblioteca/s46-enum-ui.mjs (rodadas 1 e 6) não acha o select de text_alignment no editor de propriedade (.property-editor[data-property=text_alignment] select); o Inspector mudou de marcação. test/enum-values.test.js passou agora (junto com documentation-target: 8 de 8). |
| BIB-08 | Biblioteca abre em entrada obscura e a paginação quebra as categorias | biblioteca/s07-book-flows.mjs (rodadas 1 e 6) não acha '#reference-book .reference-pages button', que mudou de marcação. test/reference-book-categories-ui.js passa na linha de base. |
| BIB-18 | Documentos de treino nunca são fechados | biblioteca/s15-exercises2.mjs não sai dos exercícios nesta versão do fluxo, então não conta as abas treino_* que sobram. test/learning-center-flows-ui.js passa na linha de base. |
| BIB-12 | Abrir fonte online falha ou abre outro endereço | Mesmo script do BIB-08, que para antes. test/documentation-target.test.js passou agora e test/reference-local-help-ui.js passa na linha de base. |
| BIB-13 | Documentação contextual do Inspector depende de internet e não usa a Biblioteca | biblioteca/s09-inspector-docs.mjs (rodadas 1 e 6) não acha '.property-editor[data-property=text_alignment] strong'. test/reference-local-help-ui.js passa na linha de base. |

### Sem script (5)

| ID | Defeito | Evidência desta rodada |
| --- | --- | --- |
| INS-024 | (achado durante a correção, fora da auditoria) | Achado durante a correção, sem script da auditoria. test/flow-reattach.test.js passou agora (junto com os outros 3 abaixo: 11 de 11) e test/flow-reattach-ui.js passa na linha de base. |
| BLD-20 | (achado durante a correção, fora da auditoria) | Achado durante a correção, sem script da auditoria. test/game-fonts-errors.test.js passou agora. |
| BLD-21 | (achado durante a correção, fora da auditoria) | Achado durante a correção, sem script da auditoria. test/samples-papel.test.js passou agora; ux/05-samples.mjs e texturas/s00 desta rodada abrem a base com papel vanilla. |
| DES-25 | (achado durante a correção, fora da auditoria) | Defeito do próprio teste, sem script da auditoria. test/container-selection-ui.js passa na linha de base. |
| UX-31 | (achado durante a correção, fora da auditoria) | Achado durante a correção, sem script da auditoria. test/severity-counts.test.js passou agora; a caixa de exportação desta rodada escreve '1 informação de contexto' (lacunas/a01, a03). |

### Todos os corrigidos, por área

#### dados (30)

| ID | Resultado | Evidência |
| --- | --- | --- |
| DADOS-06 | não reproduz | dados/s27-fresh-no-pack.mjs rodado sem base: toast vazio ao abrir e ao selecionar, Inspector com 20 campos. |
| DADOS-01 | não reproduz | dados/s07-invalid-files.mjs (rodadas 1 e 2): utf16le abre válido e Ctrl+S sem edição não muda bytes; com edição cresce 2 bytes (continua UTF-16); latin1 e binário abrem somente leitura ('arquivo fora de UTF-8 e UTF-16 · use Exportar cópia') e recusam gravar por cima. O caso utf16be não rodou: o caso anterior deixa um menu de aba aberto (UX-17) e o script perde 60 s no clique seguinte. |
| DADOS-15 | não reproduz | dados/s08-save-failures.mjs (rodada 4): com o arquivo +R o disco fica intacto e a aba suja; depois de tirar o +R o arquivo salva. Os casos C bak reprovam no script porque ele simula a falha em fs.copyFile, que o io.cjs não usa mais; a cópia .bak é feita por writeFile + rename e, se falhar, não impede o salvamento pedido (comentário de writeBackup em io.cjs). |
| DADOS-02 | inconclusivo | dados/s09-conflicts.mjs (rodada 4): os casos 1 e 2 rodam (a aba limpa acompanha o disco; a suja acusa ao salvar), mas o script para antes do caso 3 (reabrir e Ctrl+S): o botão Abrir fica coberto por uma caixa nova. test/disk-conflict-ui.js passa na linha de base. |
| DADOS-23 | não reproduz | dados/s20-more.mjs: a checagem procura a palavra 'Conflito' e reprova, mas o status mostra 'Arquivo alterado fora do editor · suas alterações continuam nesta aba' assim que o disco muda, com a aba suja. Salvar como (s09 caso 6) fica para a segunda rodada. |
| DADOS-19 | inconclusivo | dados/s09-conflicts.mjs para antes do caso 7 (mesmo motivo do DADOS-02). test/protected-save-ui.js passa na linha de base. |
| DADOS-08 | não reproduz | dados/s17-renderer-crash.mjs: depois da queda, Salvar e fechar encerra o app (windows 0). O script procura a aba recuperado_a, mas hoje o rascunho volta pela caixa Rascunhos guardados e sem prefixo (BIB-25); com essa leitura (dados/s17-espera.mjs, mesma sequência, 6 s de espera) a caixa traz a.json. |
| DADOS-21 | não reproduz | dados/s24-instances-export-fail.mjs termina em 4 s porque a segunda instância sai na hora (instância única), antes do ponto em que o script grava o rascunho nela. O caso coberto é o da test/single-instance-ui.js. |
| DADOS-22 | inconclusivo | dados/s08-save-failures.mjs lê só o toast, que agora fica vazio nas falhas (o aviso fica no status e no console de falhas). Não deu para conferir o texto das mensagens por este script. test/error-messages-ui.js passa na linha de base. |
| DADOS-03 | não reproduz | dados/s19-misc.mjs: textura pintada com o mouse (3 pixels) pergunta ao fechar ('Há alterações não salvas.'). |
| DADOS-18 | não reproduz | dados/s10-close-crash.mjs caso 4: com recuperação desligada o status diz só 'Alterações não salvas'. O caminho volta com o rascunho (ux/31-dialogo.mjs e dados/s17-espera.mjs mostram o caminho na caixa). Os casos 1, 3 e 5 do script procuram abas recuperado_ ao reabrir, leitura que não vale mais. |
| DADOS-07 | não reproduz | dados/s16-flow-g.mjs: abrir quebrado.json mostra 'JSON inválido na linha 3' e clicar no diagnóstico leva a 3:29 do próprio arquivo; console []. (A comparação 'disco valido? false' do script é exata com o texto esperado e falha porque o Monaco recua o texto digitado; o JSON gravado é válido.) |
| DADOS-09 | não reproduz | dados/s06-quote-typing.mjs: as 18 combinações (CRLF, LF e objeto na mesma linha, 0 a 300 ms por tecla) dão JSON válido com a linha '  "$k": 7,'. |
| DADOS-20 | não reproduz | dados/s22-encoding-more.mjs (store_common, 408 KB): a gravação do histórico leva 1 a 6 ms (antes 3014 ms) e o renderer vai de 522 para 905 MB em 1000 teclas (antes de 284 para 1305 MB); de 200 a 1000 teclas cresce 207 MB, abaixo do limite de 300 MB do test/undo-memory-ui.js. |
| DADOS-29 | não reproduz | dados/s07-invalid-files.mjs rodada 2: profundo_2k (96 ms) e profundo_200k (113 ms) abrem só no código com 'mais de 256 níveis'; grande_5mb abre em 190 ms com 'elementos demais para a prévia'; pageErrors vazios, sem RangeError. Os casos de 20 mil níveis, minificado 5 MB e 30 MB caíram nos casos alternados que o script perde (mesmo motivo do DADOS-01). |
| DADOS-16 | não reproduz | dados/s11-exports.mjs h reprova, mas a falha simulada não acontece: ela troca fs.writeFile só para nomes .zip, e o app hoje grava num .tmp e renomeia (atomicWrite em main.cjs, exportZip). O ZIP saiu inteiro. A falha no meio fica coberta por test/export-destinos-ui.js. |
| DADOS-10 | não reproduz | dados/s11-exports.mjs a e b: ZIP de pasta ui/ mantém o prefixo ui/; .mcpack sem manifest recebe um. |
| DADOS-11 | não reproduz | dados/s11-exports.mjs g: com outra aba inválida, a exportação para pasta não grava nada (dirs [], exported null). O caso g-invalido seguinte do script não chegou a rodar (clique preso por 30 s). |
| DADOS-05 | não reproduz | dados/s19-misc.mjs: vanilla editado exporta para pasta (2 arquivos). |
| DADOS-04 | não reproduz | dados/s12-import.mjs c e c2: MCPACK importado com edição não salva exporta com a edição; Ctrl+S + ZIP mantém a edição (hasEdit true); reimportado preserva bytes e comentário. FALHAS []. |
| DADOS-13 | não reproduz | dados/s19-misc.mjs: com bem_vindo.json ativa, a exportação sai só com ui/tela.json; s20-more: novo em subpasta exporta uma vez, no caminho ui/sub/novo.json. |
| DADOS-14 | não reproduz | dados/s11-exports.mjs d: manifest e _ui_defs com BOM exportam para pasta (6 arquivos). |
| DADOS-17 | não reproduz | dados/s11-exports.mjs i: o .lang editado e não salvo entra no ZIP (chave=editado); s20-more: Salvar todos grava o .lang. |
| DADOS-24 | não reproduz | dados/s20-more.mjs: zip interno inválido não impede importar (fica como arquivo comum, com aviso); nomes Unicode passam no ZIP e na reimportação. |
| DADOS-25 | não reproduz | dados/s19-misc.mjs: o script reprova porque conta 2 entradas, mas são a pasta pack-<hash> e o .json dela: 3 importações do mesmo arquivo deixam uma cópia só. |
| DADOS-26 | não reproduz | dados/s16-flow-g.mjs: abrir o pack avisa 'Arquivos com JSON inválido ficaram de fora: ui/quebrado.json' e, depois, ui/outro_quebrado.json. |
| DADOS-12 | não reproduz | dados/s14-structural.mjs: Ctrl+D mantém 4 de 4 comentários e os literais 1.50, 1e1 e 1.0. Delete reprova no script (4 para 3), mas o comentário que sai é o /* comentário b */ do próprio controle excluído. Agrupar não rodou: o script seleciona o segundo controle com Ctrl+clique na árvore e o app respondeu 'Selecione ao menos dois controles irmãos'. |
| DADOS-30 | não reproduz | dados/s19-misc.mjs: EOL misto (3 CRLF e 3 LF) e CR puro preservados ao digitar no Monaco. O comentário de _ui_defs (s11 k) fica para a segunda rodada. |
| DADOS-27 | não reproduz | dados/n04-document.mjs: a edição de size duplicado grava [9,9] na última ocorrência, que é a que vale. O script conta só os erros de leitura (issues 0); o aviso de chave repetida vem do motor de diagnósticos (structure.duplicate-key, test/duplicate-keys.test.js), que o script não chama. |
| DADOS-28 | não reproduz | dados/s25-delete-ref.mjs: Delete em base herdada abre 'Excluir base? Esta definição é usada em 1 lugar...' e nada é apagado sem resposta. |

#### lacunas (9)

| ID | Resultado | Evidência |
| --- | --- | --- |
| LAC-09 | não reproduz | lacunas/a21-corrida-salvar.mjs: 0 conflito falso e 0 EPERM nos 40 pares e nos 20 pares autosave + manual (20 gravaram). As chamadas diretas sem versão de referência agora são recusadas de propósito ('falta a versão de referência', contrato do DADOS-02), então os pares simultâneos crus não gravam mais. |
| LAC-01 | não reproduz | lacunas/a06-exemplo-fechar.mjs: exemplo editado mostra 'rascunho guardado' e fechar a janela pergunta ('Há alterações não salvas.'). O script lê a recuperação em localStorage e procura abas ao reabrir; hoje o rascunho fica no processo principal e volta pela caixa Rascunhos guardados (ver UX-04). |
| LAC-04 | não reproduz | lacunas/a17-inspector-sem-blur.mjs: offset 33 digitado sem sair do campo e Ctrl+S grava [33,20] no disco; texto 'Depois' idem; fechar com campo em edição pergunta ('Há alterações não salvas.'). Sem exceção DOM. |
| LAC-05 | não reproduz | lacunas/a01-objetivo-pack.mjs: UI nova salva sem Registrar; a pasta e o .mcpack saem com _ui_defs listando ui/tela.json e ui/minha_tela.json, e o resumo mostra 1 aviso. |
| LAC-06 | não reproduz | lacunas/a02-objetivo-sem-pack.mjs: sem pack, importar imagem e animar respondem 'Abra um pack ou crie um com Novo pack, na tela Início'; o manifest exportado diz 'UI exportada pelo Bedrock UI Manager'. Ligar a UI a uma tela do jogo não está neste script (coberto por test/projeto-ui.js). |
| LAC-07 | não reproduz | lacunas/a12-contexto-ancestral.mjs: abrir só o JSON deixa projeto null e Explorador 'Sem addon aberto'; o MCPACK é recusado ('Abra um pack ou crie um com Novo pack'), então nada pessoal sai. |
| LAC-08 | não reproduz | lacunas/a03-projetos.mjs: a aba de A mostra o bloco de 40 (do próprio pack) com B ativo; as abas mostram o pack no nome; a exportação avisa 'Aba de outro pack fica de fora desta exportação'. |
| LAC-02 | não reproduz | lacunas/a10-modifications.mjs: uma seta em controle herdado deixa modifications 1, controls 0 e o comentário; o arquivo vai de 356 a 418 bytes (só o override), sem copiar a árvore vanilla. |
| LAC-03 | não reproduz | lacunas/a18-caminho-e-excluir.mjs: Delete no controle herdado grava no arquivo do pack um modifications remove; Ctrl+S salva o pack e a pasta exportada leva a exclusão. |

#### texturas (22)

| ID | Resultado | Evidência |
| --- | --- | --- |
| TEX-13 | não reproduz | texturas/s00-explorar.mjs: fontes = vanilla (13461 arquivos, achada fora de OneDrive\Documentos) + projeto; textura vermelha pronta, sem erro. |
| TEX-01 | não reproduz | texturas/s17b-fechar-rascunho.mjs: com rascunho de textura sujo, fechar a janela deixa 1 janela aberta e mostra 1 aviso. |
| TEX-15 | não reproduz | texturas/s01b-diagnosticos.mjs: 1,2 s depois de abrir, o painel já lista a textura ausente do próprio main.json, e não os itens de bem_vindo.json. |
| TEX-02 | não reproduz | texturas/s03-navegacao.mjs passo 8: aba main_aa com o projeto B carregado pinta o vermelho do próprio pack (estado ready, projeto aa). |
| TEX-03 | não reproduz | texturas/s02-edicao-externa.mjs: as 8 referências (sem extensão, .png, caixa alta, ./, TGA, fora de textures/, $variável e acento) atualizam em 214 a 234 ms. |
| TEX-04 | não reproduz | texturas/s03-navegacao.mjs passo 3: arquivo trocado no disco com outra aba ativa aparece verde ao voltar, e o vermelho restaurado também; o vigia cobre as raízes (roots 2, files 13467). |
| TEX-05 | não reproduz | texturas/s04-novos-renomeados.mjs: novo.png e subpasta criados fora ficam prontos; arquivo apagado vira missing e volta ao restaurar. Na variante s04-explorador.mjs (2,5 s a mais de espera), o Explorador lista renomeado.png. Com a espera original (1,7 s), a lista do Explorador saiu vazia; ver observações. |
| TEX-06 | não reproduz | texturas/s08-corrida.mjs: durante o lock exclusivo a textura fica pronta com 'A leitura será repetida sozinha'; ao soltar vai para o azul novo; vizinho mudando com o alvo travado não derruba a textura. |
| TEX-07 | não reproduz | texturas/s08-corrida.mjs: 75 rodadas de duas gravações, 0 finais obsoletos; s09-pesado-trava.mjs com 2500 controles: 24 rodadas, 0 obsoletos. |
| TEX-11 | não reproduz | texturas/s05-redraw-apagado.mjs: depois de apagar o arquivo, o draw seguinte já pinta o estado missing (sem ficar no cinza de carregando). |
| TEX-21 | não reproduz | texturas/s08-corrida.mjs: 0 falhas de rename atômico (EPERM) em 75 gravações com o app aberto (antes 4). A contagem de handles (s19) e o rename da pasta do pack (s13 D) não rodaram nesta etapa. |
| TEX-22 | não reproduz | texturas/s09-pesado-trava.mjs: 238 ms para refletir 1 edição com 2500 controles (antes 1311 ms). |
| TEX-08 | inconclusivo | texturas/s06-editor-externo.mjs procura o botão 'Abrir cópia em editor externo', que deixou de existir porque o arquivo editável abre no próprio lugar (a correção). test/external-editor-flow-ui.js passa na linha de base. |
| TEX-09 | não reproduz | texturas/s07-superficies.mjs e2: com o arquivo trocado para ciano, o rascunho limpo reaberto parte do ciano (dirty false, canvas ciano). Os passos do editor externo (s06) ficam para a segunda rodada. |
| TEX-12 | não reproduz | texturas/s17-interferencias.mjs: durante a digitação de _abc, a gravação externa deixa o foco no campo (INPUT 'Caminho da textura'), não grava alvo_abc no documento (dirty false) e as teclas seguintes chegam (alvo_abcXYZ). No Monaco, linha, coluna e foco ficam iguais. |
| TEX-14 | não reproduz | texturas/s07-superficies.mjs c2: depois da edição externa, canvas e prévia do Explorador ficam azuis. O passo d (miniatura do seletor) não mede nada hoje: o script não acha miniatura nem antes nem depois. |
| TEX-18 | não reproduz | texturas/s13-diversos.mjs F: o alias da Store mspaint.exe é aceito. O passo B (pedir o .exe a cada clique) não rodou; test/external-editor-access-ui.js passa na linha de base. |
| TEX-10 | não reproduz | texturas/s10-pack-recentes-importar.mjs A1 e A2: apple.png e heart.tga do projeto vencem as versões vanilla de outra extensão (vermelho); C1: reabrir por Recentes acha o PNG criado fora, e o Explorador conta 9 de 9. |
| TEX-16 | não reproduz | texturas/s04-novos-renomeados.mjs: corrompido e truncado mostram 'A imagem ... não abre: o arquivo está corrompido ou não é uma imagem' no estado error. |
| TEX-17 | inconclusivo | texturas/s13-diversos.mjs cai antes do passo E2 (mesmo botão 'Abrir cópia em editor externo'). test/resource-accent-ui.js passa na linha de base. |
| TEX-19 | não reproduz | texturas/s14-telas.mjs: o projeto vence a pasta extra (vermelho). A frase que o script imprime é fixa no próprio script, não lida do app; o app hoje diz 'Base vanilla → pastas extras → pack aberto. Cada camada substitui as anteriores' (sourcePrecedence em src/resources.js), que bate com o comportamento. |
| TEX-20 | inconclusivo | texturas/s13-diversos.mjs C: a textura em textures/ligada (junção) continua missing com a frase genérica 'Caminho não encontrado nas fontes de recursos'. A correção escolheu avisar em outro lugar (aviso da pasta ligada com um clique para incluir), que o script não lê. test/resource-links-ui.js passa na linha de base. |

#### desenho (23)

| ID | Resultado | Evidência |
| --- | --- | --- |
| DES-01 | não reproduz | desenho/s29-novanilla.mjs rodado sem base de verdade (USERPROFILE e HOME numa pasta vazia; a primeira rodada achou a base pelo Documents e não valia): clique e árvore selecionam lbl, arraste vai a [140,80], redimensionar muda, Inspector com 5 campos, sem toast nem erro. |
| DES-22 | não reproduz | desenho/s41-create-drag.mjs não roda mais (procura o botão 'button' da Inserção rápida antiga), mas o que o defeito pedia era atualizar test/create-drag-ui.js, que passa na linha de base da onda 2 (ui-regressao-2/results.json: pass). |
| DES-23 | não reproduz | desenho/s24-context.mjs: abrir broken.json mostra 'JSON inválido na linha 1' com causa e status de edição visual pausada; sem TypeError. |
| DES-02 | não reproduz | desenho/s34-comments.mjs: desenhar, arrastar painel e folha, redimensionar, nudge, Inspector e duplicar mantêm 5 de 5 comentários. Excluir b tira só o comentário do próprio b (4 de 5). 'decimals kept false' aparece só quando o valor 20.0 do controle movido muda de fato. |
| DES-03 | não reproduz | desenho/s07-flowb.mjs: no fluxo B, image, label e button entram todos como filhos de panel (parent panel), sem encadear. |
| DES-04 | não reproduz | desenho/s25-pick.mjs: clicar dentro de panel, grid e stack e na borda do panel seleciona cada um; arrastar move (panel vai a 40,40); filhos do stack são selecionáveis. |
| DES-05 | não reproduz | desenho/s27-ratio.mjs segura Shift no arraste: 100x40 vira 110x44, a proporção do retângulo (2,5), como manda a D14, e não mais 110x110 da textura. Sem Shift (s15-resize) a imagem vai a 90x60 em e+30, sem travar. |
| DES-06 | não reproduz | desenho/s15-resize.mjs: Shift na alça SE do painel 120x80 mantém a razão 1,500 (180x120). |
| DES-07 | não reproduz | desenho/s13-select.mjs passo 6 segura Alt por 300 ms mais a captura de tela antes de clicar: a prévia In Game entra e os cliques não selecionam. É o comportamento decidido na D13 e na D71 (Alt segurado por mais de 300 ms sem gesto entra na prévia, e o clique dentro dela continua como In Game). Alt com gesto fica com test/canvas-modifiers-ui.js. |
| DES-08 | não reproduz | desenho/s30-rail.mjs: a ferramenta armada (Desenhar imagem) tem fundo rgb(53,78,46) e borda verde; as outras ficam rgb(60,65,67). |
| DES-09 | não reproduz | desenho/s13-select.mjs: com a e b selecionados, Delete apaga os dois (undo devolve) e a seta move os dois (a 21, b 121). |
| DES-10 | não reproduz | desenho/s14-move.mjs: clicar b na árvore e depois a no canvas leva a árvore para a. |
| DES-14 | não reproduz | desenho/s36-handles.mjs: imagem 8x8 a 150% arrastada pelo centro move para [132,120] e continua 8x8; cursor default no centro. |
| DES-15 | não reproduz | desenho/s36-handles.mjs: com o controle de 480x270, nas alças E, S e SE estão canvas e viewport, não os botões de redimensionar a viewport. |
| DES-12 | não reproduz | desenho/s10-zoom.mjs: com ferramenta armada, arrastar com o botão do meio move a câmera (translate muda) e a roda dá zoom. |
| DES-16 | não reproduz | desenho/s38-focus.mjs: depois de desenhar, o foco fica na prévia e as setas movem o controle de [40,25] para [42,26]. |
| DES-11 | não reproduz | desenho/s11-edge.mjs D: clique sem arraste não cria nada, a ferramenta continua armada e o status explica 'Área pequena demais para um controle'; arrastes de 0,5, 1 e 2 px não criam; 4 px cria 4x4. |
| DES-13 | não reproduz | desenho/s32-misc.mjs: no passo f (modo JSON) o botão Desenhar painel está desabilitado; o script esperava armar e parou aí. |
| DES-17 | não reproduz | desenho/s30-rail.mjs: desenho a 150% grava size [68,52] e offset [297,135], inteiros. |
| DES-18 | não reproduz | desenho/s30-rail.mjs: o retângulo começa exatamente no ponteiro (587, 465,69), sem deslocar. A guia não é medida pelo script. |
| DES-19 | não reproduz | desenho/s20-hier.mjs: os 6 botões da barra da Hierarquia têm 28 px com conteúdo de 26 px, sem sobrepor; select-child termina em 230, dentro do painel. |
| DES-20 | não reproduz | desenho/s20-hier.mjs conta linhas com o atributo draggable (0), mas o arraste da árvore hoje é por ponteiro (src/tree-drag.js), que o script não testa. desenho/s32-misc.mjs d: Ctrl+X em a (20,20) e Ctrl+V em grp mantém a posição na tela (a vai a -180,-80 dentro de grp, que está em 200,100). |
| DES-21 | inconclusivo | desenho/s41-create-drag.mjs e s03-quick.mjs procuram na Inserção rápida um item com o texto cru 'button', que não existe mais (o item agora tem nome legível); por isso não medem se o menu fecha. test/quick-insert-ui.js ('mostra Painel, Texto, Imagem, Botão... e fecha o menu depois de inserir') passa na linha de base. |

#### inspector (22)

| ID | Resultado | Evidência |
| --- | --- | --- |
| INS-001 | não reproduz | inspector/03-fresh-crash.mjs rodado sem base (mesma pasta vazia): clique na árvore e no preview abrem o Inspector de title, toast vazio, errors []. |
| INS-002 | não reproduz | inspector/22-vars.mjs: arrastar com offset ["$x",10], "$off" ou ["(10 + 40)",10] não reescreve nada (JSON igual, posição igual); "100%y" vira "100%y+10px" e ["10px",10] vira ["20px",10], mantendo a forma. |
| INS-009 | não reproduz | inspector/16-misc.mjs: editar $button_font_size em um botão deixa 4 labels large (os estados desse botão) e 4 normal (o outro); o documento do usuário fica sujo e a aba do template não aparece suja; desfazer volta. |
| INS-010 | não reproduz | inspector/15b-button-font.mjs: font_size large grava $button_font_size na instância (JSON pequeno) e vale nos quatro estados; com o mouse fora o texto continua large. |
| INS-011 | não reproduz | inspector/scan-dimension.mjs: sobram 5 de 10059 sizes e 1 de 222 offsets que o parser não entende, todos grafias soltas dos samples ('70c%', 'fill%', '100%, 100%', 'default-4px'); antes eram 10 e 14. |
| INS-006 | não reproduz | inspector/21-focus.mjs (rodada 2): '12,5' em size X grava 12.5 (número) e '7,5' em offset X grava 7.5, sem cair para 100%. Os outros casos da evidência (abc, vazio, Infinity) não estão neste script. |
| INS-007 | não reproduz | inspector/13-state.mjs: a) trocar a seleção durante a roda grava 0.53 no JSON (motor 0.53, documento sujo); b) depois de 7 + Tab recusado, o motor volta a 0.5, igual ao JSON. |
| INS-008 | não reproduz | inspector/05-scrub.mjs: arraste de 60 px muda size X de 80 para 95 e offset X de 10 para 25; cursor ew-resize. |
| INS-005 | não reproduz | inspector/07-resize.mjs p a t: redimensionar filho de stack H e V e de grid grava só size (sem offset); s3 anda junto por ser irmão do stack. |
| INS-013 | ainda reproduz | inspector/18-more.mjs 2 (a parte '18.log 2' da evidência): clicar no filho s2 no canvas seleciona o stack, e a explicação 'Elemento clicado: s2 · Contêiner selecionado: stack' fica em y=2014 com o botão 'Inspecionar filho clicado' em y=2043, enquanto a área visível do Inspector vai de 80 a 933 (scrollTop 0); o status só diz 'Alterações não salvas'. A nota de restrição que a correção pôs no topo aparece quando o filho é selecionado pela árvore (inspector/16-misc e test/inspector-flow-child-ui.js), não neste caminho. |
| INS-012 | não reproduz | inspector/06-stack.mjs: o filho mostra 'Posição X calculada=140' e, à parte, 'Posição X do contêiner=100'; a nota diz que o offset desloca o filho. |
| INS-014 | não reproduz | inspector/05-scrub.mjs: durante o arraste de Posição X e de Largura, campo e motor andam juntos (125, 115); soltar Largura não abre caixa. |
| INS-015 | não reproduz | inspector/21-focus.mjs (rodada 2): editar size X e apertar Tab leva o foco a size Y. O script cai mais adiante, num campo que fica desabilitado depois de 'Ver origem'. |
| INS-016 | não reproduz | inspector/18-more.mjs 1: com a e b selecionados, a seta move os dois ([11,10] e [81,10]). Os outros pontos (valor inválido no painel múltiplo, troca de aba) não estão no script. |
| INS-018 | não reproduz | inspector/15-button-text.mjs: Adicionar para label lista min_size, max_size, font_type, line_padding, text_alignment e use_child_anchors. |
| INS-019 | inconclusivo | inspector/14-multi-nudge.mjs para antes das setas: procura uma textarea no primeiro grupo do painel múltiplo, que hoje tem campos de texto ('Valores diferentes · o valor digitado vale para todos'). O caso de 10% com setas fica com test/offset-nudge-percent.test.js. |
| INS-020 | não reproduz | inspector/23-mods.mjs: arraste em layer dá 10 sem modificador, 100 com Shift e 1 com Alt (sem fração); roda com foco: passo 1, Alt 1, Shift 10; roda sem foco não muda o valor. |
| INS-022 | não reproduz | inspector/18-more.mjs 2: depois do clique real no filho, a árvore marca stack, o controle selecionado. |
| INS-021 | inconclusivo | inspector/12-anim-bound.mjs chega aos passos 1 a 3 (arraste com offset '@b.mv' recusado com 'A posição vem de uma animação e não foi alterada'; Posição X desabilitado), mas cai antes do passo 6, o do campo sem sinal de vínculo por anims, procurando 'Posição X calculada'. test/property-animation-indicator-ui.js passa na linha de base. |
| INS-003 | não reproduz | inspector/09b-alt-natural.mjs: clique, mouse na alça (e-resize) e Alt: inGame false, o arraste redimensiona pelo centro para 180x50 ('Alt: redimensionando pelo centro'); Alt+clique mantém a seleção sem entrar em In Game. |
| INS-004 | não reproduz | inspector/07-resize.mjs: painel 100x50 com Shift vai a 140x70 (razão 2); imagem 80x40 sem modificador vai a 120x40, sem travar; 18-more 5: keep_ratio false vai a 120x40. |
| INS-017 | não reproduz | inspector/17b-save.mjs g só lê o valor de text_alignment (undefined, o label não tem a propriedade), sem olhar a pintura. A pintura foi conferida em fidelidade/probes.png (FID-07): label top_right sem text_alignment desenha à direita. |

#### animacoes (32)

| ID | Resultado | Evidência |
| --- | --- | --- |
| ANIM-03 | não reproduz | animacoes/04-instalacao-limpa.mjs rodado sem base: Criar e aplicar fecha o diálogo e grava title_anim_alpha; 0 erros ao selecionar em Design. |
| ANIM-33 | não reproduz | Estático: test/animation-event-diagnostics.test.js não cita mais development_resource_packs (0 ocorrências). |
| ANIM-01 | não reproduz | animacoes/22-base-exportar.mjs: mover um keyframe deixa a caixa com offset [100,30] e anims ["@x.entra"]; só a definição entra muda. |
| ANIM-02 | não reproduz | animacoes/12-comportamento-excluir.mjs D e E (rodada 2, com Esc depois do Renomear): excluir definição e vínculos do fade-in deixa o botão visível, sem alpha 0; remover o vínculo do slide mantém offset [120,40]. |
| ANIM-04 | não reproduz | animacoes/28-arraste-animado.mjs: arrastar em Design muda a posição base com o aviso 'A posição base mudou e a animação continua igual' e o controle continua 'Animado por anims · motion.quadro_anim_offset'. |
| ANIM-12 | não reproduz | animacoes/16-fidelidade.mjs: a definição com duration 0 aplica o valor na hora (alpha 1 em t=0) e a cadeia não atrasa: 0,5 em 1,5 s e 0 em 2,5 s. |
| ANIM-09 | não reproduz | animacoes/17-sprite.mjs: mudar o FPS de bell mantém frame_step 8 (número); 08-roundtrip-oficial.mjs não lista mais frame_step trocado por vetor (só 1 initial_uv adicionado). O script 17 cai no passo seguinte, procurando o campo 'Passo UV X'. |
| ANIM-10 | não reproduz | animacoes/16-fidelidade.mjs: bell (frame_step 8, uv_size 16) anda 16 px por quadro; frame_step 0 (slot) e ausente (tnt) também andam (16 e 427 em 1,5 s). |
| ANIM-11 | não reproduz | animacoes/26-ingame-flip.mjs: no In Game os flip_book seguem rodando até 6,85 s (running true, uv mudando e voltando ao início). |
| ANIM-06 | não reproduz | animacoes/18-flipbook-novo.mjs: criar a spritesheet fecha o diálogo e grava frame_step 16 (número) e uv_size [16,16] no controle. O script cai depois, ao procurar de novo dialog.animation-create-dialog. |
| ANIM-05 | não reproduz | animacoes/12-comportamento-excluir.mjs A: Loop transforma 80 para 120 em ida e volta (80, 120, 80) em dois segmentos; o movimento não some; Ctrl+Z volta. |
| ANIM-08 | não reproduz | animacoes/35-duas-animacoes.mjs: a segunda animação de alpha entra ao lado da primeira (anims com quadro_anim_alpha e quadro_anim_alpha_2) e o status avisa '@motion.quadro_anim_alpha também anima alpha no mesmo evento; as animações rodam juntas'. |
| ANIM-07 | não reproduz | animacoes/20-ida-volta-app.mjs: depois de editar e salvar, as chaves continuam uma de cada (child@m.base_anim sem chave child extra) e seg_a aponta para seg_b, que aponta para seg_c, sem _segment_N. |
| ANIM-13 | não reproduz | animacoes/20-ida-volta-app.mjs: em Design o fade-out com play_event mostra alpha 1 (o from), não o to. |
| ANIM-14 | não reproduz | animacoes/13-curvas.mjs: 31 de 31 curvas iguais à referência; in_out_back e in_out_elastic batem nos 6 pontos. |
| ANIM-15 | não reproduz | animacoes/23-diag-exportar.mjs: Diagnósticos lista easing desconhecido, tipo scale e next ausente (6 itens), e a exportação mostra 6 avisos antes de continuar. |
| ANIM-16 | não reproduz | animacoes/20-ida-volta-app.mjs: dest mantém destroy_at_end 'caixa' junto com end_event. |
| ANIM-17 | não reproduz | animacoes/11-ciclo-controle.mjs C: Copiar animação diz 'Animação copiada' e o botão Colar animação independente aparece. |
| ANIM-18 | não reproduz | animacoes/15-transporte.mjs: em Frames, 60 e clicar fora leva a 1 s; com foco no campo, clicar em 1 s na régua fica em 1 s. |
| ANIM-19 | ainda reproduz | animacoes/31-casos-reais.mjs: os valores citados (size default, fill, 100%c, 50%sm e color com $var) agora criam a animação. No mesmo script, size ['100% - 10px', 12] e offset ['10%', '5% + 2px'] (forma com espaços, comum nos samples) ainda falham com 'Quantidade de componentes incompatível com size/offset.' e o diálogo fica aberto. |
| ANIM-20 | não reproduz | animacoes/20-ida-volta-app.mjs: var_anim com from $vf abre com os campos de keyframe, status sem erro, erros [] e o JSON preservado ($vf\|default 0.2). |
| ANIM-21 | não reproduz | animacoes/15-transporte.mjs e 06-fluxo-e.mjs: ao chegar ao fim, running false e o botão volta a '▶ Reproduzir'; Parar também. |
| ANIM-22 | não reproduz | animacoes/15-transporte.mjs: depois de criar com 3 s, os keyframes de 0 e 3 s aparecem e a agulha fica em 924 px dentro dos 1050 px da timeline (zoom 246). |
| ANIM-23 | não reproduz | animacoes/21-compartilhada.mjs: escolher m.reuse grava anims ["@m.reuse"] em h com a mensagem '@m.reuse foi aplicada em h'; m.child (herdada) aparece no editor avançado. |
| ANIM-24 | não reproduz | animacoes/12-comportamento-excluir.mjs C: Renomear pelo menu abre a caixa 'Renomear animação' (sem erro de prompt). O caminho pelo Inspector não está neste script. |
| ANIM-25 | não reproduz | animacoes/36-arraste-keyframe.mjs: com a agulha em 0 (alpha 0), arrastar deixa o offset base [120,40] e cria a faixa quadro_anim_offset. |
| ANIM-26 | inconclusivo | animacoes/10-keyframes.mjs (o script que a evidência cita por último) não passa pelo diálogo de criação, então não mede De, Para e Curva. Coberto por test/animation-create-from-to-ui.js. |
| ANIM-27 | não reproduz | animacoes/08-roundtrip-oficial.mjs: das 181 definições oficiais, só 1 é recusada por misturar tipos (antes 35); as cadeias com wait entram. Continuam fora as de duração dinâmica (63) e com loop (14), que pedem o editor avançado. |
| ANIM-29 | não reproduz | animacoes/10-keyframes.mjs: o menu da régua tem 'Sair de Animações'; docs/ANIMATION_INSPECTOR_GUIDE.md:32 manda sair pela aba Design ou por esse menu. |
| ANIM-31 | não reproduz | animacoes/38-desempenho.mjs: com 301 segmentos o commit leva 92 a 109 ms (antes 1,6 a 2,8 s); quadros p95 8 ms. O limite de 100 etapas da prévia é medido em 39-limite-cadeia.mjs, fora desta rodada. |
| ANIM-34 | não reproduz | animacoes/10-keyframes.mjs: Delete no primeiro keyframe explica 'O primeiro keyframe (0 s) não pode ser excluído' e não conta no histórico (undo 4 seguiu 4); os tempos ficam limpos (2, não 1,999999). |
| ANIM-30 | não reproduz | animacoes/32-misc.mjs C e a captura 32f-1024x640.png: em 1024x640 o transporte fica numa linha (Reproduzir, Parar, tempo, modo, keyframe, Auto-key e ⋯), a faixa aparece e a prévia não é cortada. O script cai depois, no passo F, procurando #animations-tab. |

#### fidelidade (15)

| ID | Resultado | Evidência |
| --- | --- | --- |
| FID-17 | não reproduz | Sem script próprio (a evidência é da lib.mjs da auditoria): test/vanilla-base.test.js passa; e os scripts sem base desta rodada (s29, 03, 09) abrem com documentSources. |
| FID-01 | não reproduz | fidelidade/bake-stretch.mjs: a textura derivada de 32x32 em size [160,40] sai 160x40 com o conteúdo só em x 60 a 99 (proporcional e centrado, como a prévia). |
| FID-03 | não reproduz | fidelidade/defaults-probe.mjs: em chat_settings_menu_screen os rótulos de opção ficam com offset [34,3] (o default aninhado de one_line_layout) e x 236 contra o pai em 202. |
| FID-04 | não reproduz | fidelidade/probes.mjs: em pai 200x40, '50%x' dá x=10, '100%y' dá y=10, '50%x + 50%' dá 110 e '10px + 5px' dá 15, os valores esperados da evidência. |
| FID-05 | não reproduz | fidelidade/probes.mjs: line_padding 0 dá 20 de altura em duas linhas, 1 dá 22 e sem line_padding 24. A linha única de 12 px (10 + 2 de padding padrão) é a regra da D104. |
| FID-06 | não reproduz | fidelidade/probes.mjs e probes.png: texto default de botão sai numa linha (179 px) sem ser cortado pelo pai de 60; palavra longa quebra com hífen ('Palavragra-') e a linha que não cabe termina em '...'. |
| FID-07 | não reproduz | fidelidade/probes.png: 'meio' (anchor top_middle) aparece centralizado e 'direita' (top_right) alinhado à direita; 'centro' tem anchor top_left e fica à esquerda. |
| FID-08 | inconclusivo | fidelidade/hud-probe.mjs só lista geometria: os 9 hotbar_slot_button seguem como button sem estados na layer 25 e hotbar_slots_renderer com w 0, que é a forma do sample. A pintura (os retângulos verdes) só aparece numa captura do hud_screen, que este script não faz. Coberto pela D106 e pelos testes citados no estado. |
| FID-09 | não reproduz | fidelidade/tile-axis.mjs e tile-axis.png: csbBannerBackground com tiled y ocupa os 420 de largura (pixel fora dos 300 é do banner, 121,122,80) e o verticalgradient com tiled x mostra o degradê inteiro (topo 30,13,63; base 175,81,180). |
| FID-10 | não reproduz | fidelidade/exprs.mjs: 0 de 733 expressões dos samples recusadas no léxico (antes 46); probes2: variables em objeto aplica ('objeto') e a expressão com palavra sem aspas avalia ('true'). |
| FID-11 | não reproduz | fidelidade/probes.mjs: sib_inherit fica com h=30 ao lado do irmão de 30; img_c com default_size_scales_to_ratio fica 26x40. |
| FID-12 | não reproduz | fidelidade/probes2.mjs: factory por #collection_length gera 3 filhos (fac_name) e por lista de ids gera 2 (fac_ids). O script cai no fim, ao imprimir uma sonda que não existe mais, depois dessas linhas. |
| FID-13 | não reproduz | fidelidade/probes2.mjs: grid_none com size [64,'default'] mede 32 de altura; grid_v vertical põe slot_0_1 abaixo de slot_0_0. |
| FID-16 | não reproduz | Estático: index.html seleciona 100% no zoom inicial. |
| FID-15 | não reproduz | Estático: nenhuma ocorrência de text_wrapping em src/. |

#### biblioteca (24)

| ID | Resultado | Evidência |
| --- | --- | --- |
| BIB-01 | não reproduz | biblioteca/s10-first-run.mjs rodado sem base (files: 0): clique em title dá 13 editores, toast vazio, ERR []. |
| BIB-25 | não reproduz | O script s34 não reinicia o app nesta versão do fluxo, então não mede o prefixo. Nas reaberturas desta rodada (dados/s17-espera.mjs, ux/31-dialogo.mjs) o rascunho volta como a.json e queda3.json, sem 'recuperado_'; src/recovery.js tira o prefixo antigo (plainDraftName) e test/recovery.test.js 'recuperar duas vezes não repete o prefixo' passou agora. |
| BIB-22 | não reproduz | biblioteca/s35-actionform.mjs (rodada 2): o resumo da exportação do Action Form novo tem 0 erros, 0 avisos e 1 informação de contexto. |
| BIB-02 | não reproduz | biblioteca/s34-var-rename.mjs (rodada 4, perfil novo): a prévia lista 1 declaração e 1 referência em audit_common e 2 declarações em audit_screen; depois de aplicar, o template e a instância usam $card_heading e os rótulos continuam 'Cartão A' e 'Cartão B'. |
| BIB-03 | inconclusivo | biblioteca/s46-enum-ui.mjs (rodadas 1 e 6) não acha o select de text_alignment no editor de propriedade (.property-editor[data-property=text_alignment] select); o Inspector mudou de marcação. test/enum-values.test.js passou agora (junto com documentation-target: 8 de 8). |
| BIB-04 | não reproduz | biblioteca/d02-samples.mjs: text_wrapping tem 0 usos nos samples e não aparece mais no vocabulário do app (ver FID-15: nenhuma ocorrência em src/). |
| BIB-05 | não reproduz | biblioteca/s05-recipes-click.mjs: durante a receita de fade o hash do canvas muda (2 valores); no meio o painel e o filho ficam com alpha efetivo 0,5. |
| BIB-07 | não reproduz | biblioteca/d02-samples.mjs ainda lista 5 tipos fora do vocabulário porque lê só controlKinds de src/ui-schema.js. Os 5 tipos e as chaves citadas (requires, control_name, property_bag_for_children, factory_variables, qr_code_renderer) estão em src/samples-ui-vocabulary.js, que a Biblioteca e o ui-schema importam. |
| BIB-08 | inconclusivo | biblioteca/s07-book-flows.mjs (rodadas 1 e 6) não acha '#reference-book .reference-pages button', que mudou de marcação. test/reference-book-categories-ui.js passa na linha de base. |
| BIB-09 | não reproduz | biblioteca/d01-catalog.mjs: anim_type, from, duration, easing e play_event caem em 'animation / Propriedades de animação'; binding_type tem os valores na seção de binding. |
| BIB-10 | não reproduz | biblioteca/s03-book.mjs: 'cor' traz color primeiro; 'flipbook' acha flip_book, 'alfa' acha alpha e 'button.menu_exit' tem 5 resultados. |
| BIB-15 | não reproduz | biblioteca/s41-book-pack.mjs (rodada 4): Biblioteca e Central de Aprendizado mostram 1 botão Maximizar na primeira e na segunda abertura. |
| BIB-16 | não reproduz | biblioteca/s12-learning.mjs mede o seletor cru de cada lição (14 ficam em área escondida), mas hoje o alvo é resolvido na hora de mostrar (src/learning-target.js); nenhuma lição exibe o aviso de área não visível, e Mostrar área deixa a nota vazia. |
| BIB-17 | não reproduz | biblioteca/s15-exercises2.mjs (rodada 6, perfil novo): ajustar a referência para common.empty_panel marca '✓ Definir training.missing...' e habilita 'Concluir e continuar'. |
| BIB-18 | inconclusivo | biblioteca/s15-exercises2.mjs não sai dos exercícios nesta versão do fluxo, então não conta as abas treino_* que sobram. test/learning-center-flows-ui.js passa na linha de base. |
| BIB-12 | inconclusivo | Mesmo script do BIB-08, que para antes. test/documentation-target.test.js passou agora e test/reference-local-help-ui.js passa na linha de base. |
| BIB-13 | inconclusivo | biblioteca/s09-inspector-docs.mjs (rodadas 1 e 6) não acha '.property-editor[data-property=text_alignment] strong'. test/reference-local-help-ui.js passa na linha de base. |
| BIB-19 | não reproduz | biblioteca/d05-claims.mjs confirma que common.label, $caption e #player_level não existem nos samples; em src/ nenhuma lição ou receita os cita mais, nem 'Referência de tamanho' ou 'Exportar UI para pasta'. |
| BIB-21 | não reproduz | biblioteca/s31-collections.mjs (rodada 4): a coleção do grid aparece como 'audit_items · 2 campos' (sem undefined) e a cena gera os slots. O caso de stack com factory (s43) não está nesta rodada. |
| BIB-23 | não reproduz | biblioteca/s53-light-check.mjs: no tema claro, caixa marcada tem ✓ branco sobre fundo rgb(60,133,39); a desmarcada fica clara (246,248,242), sem ✓. |
| BIB-24 | não reproduz | biblioteca/s10-first-run.mjs (com e sem base): nenhum erro técnico cru no toast. O histórico e a severidade não são medidos por este script, mas as capturas desta rodada mostram o botão 'Avisos recentes' com contador no rodapé (animacoes/32f-1024x640.png, ux/shots/02-apos-tour.png); test/notice-history-ui.js passa na linha de base. |
| BIB-26 | ainda reproduz | biblioteca/s25-settings.mjs: com o idioma English, legendas, nota, Biblioteca e documentElement.lang ('en', também depois de reiniciar) saem em inglês, mas o menu principal continua mostrando 'Ferramentas'. A chave 'Ferramentas' (src/workspace-chrome.js:265) não existe em src/i18n/app.en.json; as vizinhas Arquivo, Editar, Exibir, Recursos e Ajuda existem. |
| BIB-28 | ainda reproduz | Estático: src/reference-recipes.js:290 ainda mostra o rótulo 'Texto completo do formulario' (sem acento) na receita do minuto; o teste test/help-typography.test.js não lê os rótulos de inputs das receitas. |
| BIB-06 | não reproduz | biblioteca/d07-ex.mjs: a demo de flipbook da Biblioteca sai com "frame_step":16 (número). |

#### ux (21)

| ID | Resultado | Evidência |
| --- | --- | --- |
| UX-01 | não reproduz | ux/09-valido-sem-base.mjs rodado sem base (mesma pasta vazia; o bem_vindo vira a versão sem textura, com 1 diagnóstico): seleção, aba JSON e abrir valido.json sem 'reading get', erros acumulados 0 nos 5 passos. |
| UX-19 | não reproduz | ux/05-samples.mjs: defaults ok:true, 13461 arquivos, errors [], toast vazio. |
| UX-27 | não reproduz | ux/10-dialogo-invisivel.mjs não roda mais: abre em modo produção e espera window.studioTest, que deixou de existir em produção (BLD-09). Estático: nenhuma string visível de src ou index.html diz Studio; os namespaces studio_* são nomes preservados de propósito. |
| UX-28 | não reproduz | ux/12-invalido-com-base.mjs não mede isto (mapeamento pelo prefixo). Estático: INICIAR.cmd e scripts/finalize-beta-evidence.mjs não citam mais Bedrock-UI-Studio nem 'Bedrock UI Studio'. |
| UX-29 | não reproduz | Sem script próprio: test/documentation-links.test.js passa (README e CHANGELOG sem link quebrado). |
| UX-05 | inconclusivo | ux/25-diversos.mjs não consegue abrir ref.json como referência protegida (o caminho que ele usa não abre mais a aba), então Salvar no original não tem o que gravar: disco intacto e sem .bak, mas sem a aba ◇. Mesmo teste do DADOS-19 (test/protected-save-ui.js), que passa na linha de base. |
| UX-07 | não reproduz | ux/14-dirty-e-atalhos.mjs: digitar no JSON põe ● na aba e no título da janela; Ctrl+Z volta a 'Pronto · arquivos locais' sem ●. |
| UX-04 | não reproduz | ux/31-queda3.mjs lê o localStorage do Chromium e a edição dele (seta na árvore) não suja mais o documento, então nada mede. Variante ux/31-dialogo.mjs: digitar no JSON, esperar só 5 s, matar a árvore de processos pelo PID e reabrir: a caixa Rascunhos guardados traz queda3.json com o caminho. |
| UX-02 | não reproduz | ux/07-abrir-invalidos.mjs: os 10 arquivos (quebrado, vazio, array, número, nulo, string, binário, não UI, BOM) mostram 'JSON inválido na linha N' com causa; binário abre somente leitura; errors []. |
| UX-03 | não reproduz | ux/35-diag-obsoleto.mjs: cada aba mostra os próprios diagnósticos (com_erro 4, sem_erro 1, bem_vindo 3) logo ao abrir e ao trocar, sem esperar edição. |
| UX-15 | inconclusivo | ux/18-erros.mjs não chega ao Ctrl+S com JSON inválido: a edição do script não suja mais o documento e, depois, a caixa nova 'Arquivo não encontrado no disco' cobre o botão Abrir. Pela D8 o app grava e avisa; test/invalid-document-ui.js passa na linha de base. |
| UX-14 | inconclusivo | ux/18-erros.mjs para antes do passo da pasta vazia (mesma caixa 'Arquivo não encontrado no disco' cobrindo o botão Abrir). test/projeto-ui.js ('pasta vazia ou sem pack explica o que aconteceu') passa na linha de base. |
| UX-06 | não reproduz | ux/16-teclado-foco.mjs: com o modal aberto e o foco nele, Delete e Ctrl+Z deixam os 4 controles. |
| UX-08 | não reproduz | ux/29-abas.mjs: aba ativa tem fundo próprio e faixa verde inset nos dois temas; as outras ficam transparentes. |
| UX-10 | não reproduz | ux/29-abas.mjs: caixa marcada no tema claro tem fundo verde rgb(60,133,39) com ✓ branco; desmarcada fica clara; 18x18 px. |
| UX-09 | inconclusivo | ux/28-exibir.mjs não acha '#workspace-menu > summary' (o menu mudou de marcação) e não mede os submenus. test/menu-panels-ui.js passa na linha de base. |
| UX-12 | não reproduz | ux/32-home-acoes.mjs não mede a barra; a medida está em desenho/s20-hier.mjs (DES-19): 6 botões de 28 px sem sobreposição, select-child dentro do painel. |
| UX-13 | não reproduz | ux/18-erros.mjs: Ctrl+S sem alteração diz 'Nada para salvar: este arquivo não tem alterações.'; arquivo apagado com a aba aberta marca a aba com ⚠ e abre a caixa 'Arquivo não encontrado no disco', sem código de erro cru. Os outros casos da evidência (EPERM, ZIP falso, sem rede) não chegaram a rodar. |
| UX-18 | não reproduz | ux/02-tour.mjs rodado sem base: depois do tour, bem_vindo.json aparece sem tabuleiro magenta (versão só com textos, 'Texturas e botões do jogo aparecem depois de instalar a base vanilla'), com 1 informação nos diagnósticos e o cartão 'Base vanilla não encontrada' com Escolher pasta e Instalar biblioteca (shots/02-apos-tour.png). |
| UX-16 | não reproduz | ux/32-home-acoes.mjs (rodada 2, modo de produção): em In Game o status não fica preso em 'Preparando recursos visíveis…' (1, 4 e 8 s e depois de Esc). A cor do status não é medida aqui. |
| UX-25 | não reproduz | ux/14-dirty-e-atalhos.mjs: depois de Ctrl+Y (sujo), Ctrl+Shift+Z mantém o documento sujo, ou seja, refaz. |

#### build (17)

| ID | Resultado | Evidência |
| --- | --- | --- |
| BLD-01 | não reproduz | build/02-no-samples-select.mjs rodado sem base: clique em title na Hierarquia dá 13 editores e toast vazio (o clique no canvas cai em área vazia e mostra 0, sem erro). |
| BLD-02 | não reproduz | build/01-paths.mjs: documents continua OneDrive\Documentos, mas o app abre sem toast de samples não encontrados; ux/05-samples.mjs e texturas/s00 carregam a base vanilla com 13461 arquivos. |
| BLD-05 | não reproduz | Sem script próprio: a linha de base da interface (integracao2/artifacts/fusao2/ui-regressao-2/results.json) tem 348 aprovados, 0 reprovados e 28 bloqueados. |
| BLD-06 | não reproduz | build/fixtures-check.mjs: as 4 linhas restantes são falso positivo do script (casam só pelo nome index.html e report.json; os testes leem a raiz ou pasta temporária). A suíte unitária inteira roda com 0 falhas. |
| BLD-07 | não reproduz | Script mapeado (11-security) não mede isto; verificação estática: nenhum arquivo de test, scripts ou src cita KawEduh; development_resource_packs só aparece como variável de ambiente (test/environment.js) e em pastas temporárias; test/test-hygiene.test.js passa (4/4). |
| BLD-03 | não reproduz | build/font-names.mjs não acha fonte da Mojang no dist: dist/assets só tem NotoSans-Regular e o codicon do Monaco (Minecraft-Seven, Five e Ten ficam só em src/fonts). |
| BLD-13 | não reproduz | Script mapeado (13-profile-commit) é perfil de CPU, não licença. Estático: dist/licenses/THIRD_PARTY_NOTICES.txt cita CodeMirror, Lezer, acorn, fflate, jsonc-parser, style-mod, crelt, w3c-keyname e Noto Sans; existe LICENSE e package.json tem license. |
| BLD-16 | não reproduz | build/05-pack-sim.mjs: todos os módulos rodam com o asar simulado; package.json dependencies = fflate e jsonc-parser; build/unused-imports.mjs: 0 imports mortos. |
| BLD-18 | não reproduz | build/15-corrupt-profile.mjs: resource-sources truncado, null e de tipo errado chegam a ready true, status Pronto e aviso claro de lista danificada; recent-files e editor-library truncados também abrem. |
| BLD-19 | não reproduz | Estático: .gitattributes, .editorconfig, .github e engines existem; git ls-files --eol src/app.js dá i/lf; não há hs_err nem replay_pid na raiz; test/repository-hygiene.test.js passa. |
| BLD-08 | não reproduz | build/06-startup.mjs: spawned [] nas 6 aberturas (com e sem samples); nenhum PowerShell disparado na inicialização. |
| BLD-09 | não reproduz | build/11-security.mjs (rodado em modo de teste, porque fora dele window.studioTest não existe mais): fetch, XHR, img e script em file:///C:/Windows/win.ini falham; Notification e geolocation dão denied; navegar para file é bloqueado; as chamadas do preload com caminho arbitrário são recusadas. build/06-startup.mjs confirma que em produção não há studioTest, require nem process. |
| BLD-11 | não reproduz | build/14-lifecycle.mjs, parte 1, com uma cópia do HEAD sem dist (git archive) e node_modules ligado: nenhuma janela abre e o Playwright desiste em 30 s, porque main.cjs (failToOpen) mostra a caixa nativa 'Faltam os arquivos da interface... rode pnpm install e pnpm build' e sai; nenhum processo ficou aberto. Estático: INICIAR.cmd não procura mais nomes antigos (UX-28). |
| BLD-12 | não reproduz | build/link-check.mjs: README 8 links, 0 quebrados. Estático: 'Bedrock UI Studio' não aparece em folder-export.cjs, index.html nem src; a versão só está em package.json. |
| BLD-04 | não reproduz | A parte do renderer morto em build/14-lifecycle.mjs não rodou (o script para na parte 1). A mesma raiz foi medida em dados/s17-renderer-crash.mjs (DADOS-08): Salvar e fechar com a página morta encerra o app e o rascunho volta. |
| BLD-10 | não reproduz | build/12-two-instances.mjs: a segunda execução no mesmo perfil não abre janela (o Playwright vê 'Target page... has been closed'), que é o efeito da instância única. |
| BLD-17 | não reproduz | A parte das importações em build/14-lifecycle.mjs não rodou. dados/s19-misc.mjs (DADOS-25) mostra 3 importações do mesmo arquivo com uma cópia só em userData/imports. |

#### Sem registro na auditoria (5)

| ID | Resultado | Evidência |
| --- | --- | --- |
| INS-024 | sem script | Achado durante a correção, sem script da auditoria. test/flow-reattach.test.js passou agora (junto com os outros 3 abaixo: 11 de 11) e test/flow-reattach-ui.js passa na linha de base. |
| BLD-20 | sem script | Achado durante a correção, sem script da auditoria. test/game-fonts-errors.test.js passou agora. |
| BLD-21 | sem script | Achado durante a correção, sem script da auditoria. test/samples-papel.test.js passou agora; ux/05-samples.mjs e texturas/s00 desta rodada abrem a base com papel vanilla. |
| DES-25 | sem script | Defeito do próprio teste, sem script da auditoria. test/container-selection-ui.js passa na linha de base. |
| UX-31 | sem script | Achado durante a correção, sem script da auditoria. test/severity-counts.test.js passou agora; a caixa de exportação desta rodada escreve '1 informação de contexto' (lacunas/a01, a03). |
