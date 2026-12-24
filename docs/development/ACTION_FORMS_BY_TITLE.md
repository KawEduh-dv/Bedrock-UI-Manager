# Action Forms por título, em arquivos separados

Implementação de desenvolvimento posterior à R64. Modelos baseados na estrutura fornecida em `UI Tester RP/ui/jsonui_infinity_template.json`, preservada em `src/action-form-template-model.js` com SHA-256 do arquivo lido. O pack de origem não é alterado.

## Criar pelo aplicativo

1. Na Home ou no menu Arquivo, abra **Action Form por título**.
2. Digite o título exato recebido do BP, por exemplo `fnaf1cam`. O nome do arquivo é sugerido automaticamente e pode ser alterado.
3. Escolha **Lista** ou **Grade 3 × 3**. A lista usa factory para a quantidade recebida; a grade segue o modelo de nove posições fornecido. Para quantidades maiores, use a lista ou adapte a grade explicitamente.
4. Para outro formulário, clique no ícone **+**, preencha outro título e arquivo. Títulos e namespaces repetidos são recusados.
5. Confirme no ícone de aplicar. Serão abertas abas não salvas para o roteador, cada layout e o catálogo.
6. Abra `fnaf1cam.json` e edite `menu` no preview. A definição fica separada de outros formulários.
7. Na aba `server_form.json`, selecione `template_router`. Em **Simular # / $**, mude `#title_text` para conferir a variante e depois um título não cadastrado para conferir o formulário padrão. Configure também `#form_text` e a coleção `form_buttons` no cenário. A simulação não modifica o BP.
8. Use **Arquivo → Exportar UI para pasta**. A exportação de qualquer membro leva o conjunto completo, registra os layouts em `_ui_defs.json` e gera manifest quando necessário. A pasta de destino é nova; nenhum roteador existente é sobrescrito.

O modelo anterior de faixa lateral continua disponível em uma seção recolhível no mesmo assistente, com título, descrição e cores anteriores.

## Estrutura e preservação

- `server_form.json`: factory nativa com `long_form` apontando para `template_router`; `custom_form` mantém a rota de Modal Forms.
- `fnaf1cam.json`, `shop.json`, etc.: namespaces próprios, `menu`, conteúdo de scroll e template dos botões.
- `ui/_ui_defs.json`: registro dos layouts. O exportador consolida os arquivos presentes.
- Cada rota lê `#title_text` em `#template_title` e controla `#visible`. O fallback nega a união dos títulos cadastrados.
- Os botões usam `form_buttons`, `collection_details`, `button.form_button_click` e os bindings nativos de texto e ícone; não são criados IDs de resposta artificiais.
- Câmera, seleção, scroll e dados simulados não são gravados no JSON exportado.
- O vínculo do conjunto é metadata interna de documentos e da recuperação local, não uma propriedade extra da JSON UI.

## Integração e validação que ainda faltam

O assistente cria um conjunto novo. Mesclar automaticamente um roteador arbitrário de outro add-on ainda não foi implementado. A exportação recusa colisões conflitantes; preserve o roteador do pack e revise a integração.

No BP, o Action Form deve enviar o título cadastrado, o corpo e os botões. No Minecraft, testar: título correspondente, título diferente, zero/uma/várias opções, retorno dos índices, ícones, scroll e Modal Form. Também comparar os tamanhos nas mesmas resolução física, escala de GUI e versão.

Evidência atual: testes unitários de roteamento, validação de nomes, exportação/reabertura e recuperação; GUI de criação pelo menu, alternância de títulos e exportação de conjunto a partir da aba do layout. Isso não comprova fidelidade ou funcionamento nativo no Minecraft.
