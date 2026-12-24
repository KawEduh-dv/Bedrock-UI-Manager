# Plano da revisão completa

A auditoria encontrou 237 defeitos em 10 frentes: 15 P0, 44 P1, 65 P2, 98 P3 e 15 P4. Muitos IDs têm a mesma raiz. As correções são feitas por raiz, não por ID.

Estado atual de cada defeito: `DEFEITOS.md`. Escolhas de produto: `DECISOES.md`. Pedido original: `PROMPT_ORIGINAL.md`.

## Linha de base, antes de qualquer correção

| Verificação | Resultado |
| --- | --- |
| Build | Passou, 27 s |
| Testes unitários | 583: 572 aprovados, 7 reprovados, 4 ignorados |
| Testes de interface | 246: 58 aprovados, 188 reprovados |

Os 7 unitários reprovados dependem de packs de terceiros que não existem nesta máquina.

## Mesma raiz, IDs diferentes

| Raiz | IDs |
| --- | --- |
| `documentSources` sem base vanilla | DES-01, INS-001, UX-01, DADOS-06, ANIM-03, BIB-01, BLD-01 |
| Busca dos samples em Documentos redirecionado | BLD-02, TEX-13, UX-19, FID-17 |
| JSON inválido aborta o render | DADOS-07, UX-02, DES-23 |
| Diagnósticos do documento anterior | UX-03, TEX-15 |
| Trabalho não salvo fora do aviso de fechar | DADOS-03, TEX-01, LAC-01 |
| Queda do renderer | DADOS-08, BLD-04 |
| Instância única | DADOS-21, BLD-10 |
| Salvar no original | UX-05, DADOS-19 |
| Regravação de bloco inteiro | DES-02, DADOS-12 |
| Materialização de herança | LAC-02, ANIM-01, INS-010 |
| Conflito do Alt | INS-003, DES-07 |
| Shift e proporção | INS-004, DES-05, DES-06 |
| `text_wrapping` inventada | BIB-04, FID-15 |
| `frame_step` de flip_book | ANIM-09, ANIM-10, BIB-06 |
| Offset com `%x`, `%y` e termos | FID-04, INS-011 |
| Alinhamento automático de texto | FID-07, INS-017 |
| Seleção fora de sincronia | DES-10, INS-022 |
| Barra da Hierarquia | UX-12, DES-19 |
| Checkbox no tema claro | UX-10, BIB-23 |
| Erros técnicos crus | DADOS-22, UX-13, TEX-16, BIB-24 |
| Nome, versão e links antigos | BLD-11, BLD-12, UX-27, UX-28, UX-29 |

## Frentes de correção

Cada frente trabalha numa worktree própria (`scripts/dev-worktree.mjs`) e é fundida em `manager/revisao-completa` só depois de build e testes.

### Onda 1: dados e base

| Frente | Escopo |
| --- | --- |
| `arquivos` | Codificação, conflito, `.bak`, Salvar no original, queda do renderer, instância única |
| `recuperacao` | Trabalho não salvo, recuperação em disco, JSON inválido, diagnósticos, Monaco |
| `exportacao` | ZIP, MCPACK, pasta, `_ui_defs`, Novo pack, projeto por aba |
| `heranca` | Gravação mínima, comentários, herança, parâmetros, vínculo de animação |
| `texturas` | Cache, vigilância, editor externo, modo de imagem |
| `infra` | Suíte de testes, samples, fontes, segurança do Electron, nome e versão |

### Onda 2: experiência de edição

| Frente | Escopo |
| --- | --- |
| `desenho` | Ferramentas, pai do novo controle, gestos, Alt, Shift |
| `inspector` | Validação, prévia fantasma, arraste numérico, restrições de layout |
| `animacoes` | Timeline, sprites, loop, easing, diagnósticos |
| `fidelidade` | Motor de layout, texto, imagem, expressões |
| `ux` | Menus, abas, status, tema, acessibilidade |
| `biblioteca` | Vocabulário, busca, lições, exemplos |

### Onda 3: acabamento

Desempenho medido, itens P3 e P4 restantes, regressão completa, repetição dos scripts de reprodução da auditoria, build portátil testado e bateria do Minecraft pronta.

## Regra de conclusão

Um defeito só vira corrigido com teste de regressão executado e aprovado. O que depende do jogo fica marcado como pendente de validação. O que não for corrigido fica listado com o motivo.
