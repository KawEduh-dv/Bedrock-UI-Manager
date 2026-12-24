from pathlib import Path
import json,os,re
root=Path('docs/development');base=Path(os.environ['STUDIO_ATTACHMENTS'])
specs=[('CONTEXT_SOURCE.md','9ef7a6ec-b3c6-4622-a078-95b4f3678a52','CTX','CONTEXT-UNIVERSAL',['src/context-editing.js','src/app.js','src/runtime-schema.js','src/expression.js','src/scenario-transaction.js']),('NAVIGATION_SOURCE.md','f4fd753e-0d84-406e-befa-93f4ecdc742d','NAV','NAVIGATION-BIDIRECTIONAL',['src/reference-token.js','src/referenced-editing.js','src/app.js','src/completion.js'])]
criteria={
'CTX':[
'Inspecionar BR_RP/BR_BP/Ui+ e pastazita sem alterar originais; listar caminhos, expressões e canais observados com origem real.',
'No controle selecionado criar regra visual para fonte conhecida, salvar/reabrir/exportar; comparar expressão e resultado nativos e rejeitar operador sem tradução.',
'Criar Pokedex/Storage/Shop e fallback em Action Form; variar #title_text e conferir uma única composição, coleções e índices de resposta preservados.',
'Investigar título de Furnace na versão-alvo; provar origem de binding ou documentar fonte alternativa comprovada; não usar #output_name como nome sem prova.',
'Adicionar condição de visibilidade a imagem, label, painel e botão com binding disponível; conferir que simulação e JSON exportado concordam.',
'Criar/duplicar/renomear/excluir variantes; editar só uma variante compartilhada com especialização válida e comprovar outra intacta.',
'Testar regras Pokemon/Pokemon Shop sobrepostas; prioridade, exclusividade e fallback devem produzir o mesmo resultado no preview e na expressão exportada.',
'Abrir UI com condições reais; descobrir regras interpretáveis e preservar byte a byte expressões complexas sem edição automática.',
'Navegar da fonte ao binding, condição e controle; cada etapa abre o arquivo/controle correto com origem e dependentes calculados.',
'Alterar título simulado e binding local; atualizar controles, hierarquia e Inspector sem recriar instância nem modificar o documento.',
'Extrair títulos e padrões de ActionFormData/HUD do BP por análise estática; apresentar valores comprovados e candidatos, sem executar scripts.',
'Distinguir troca de composição da abertura de screen; bloquear exportação de navegação sem mecanismo compatível identificado.',
'Criar e exportar cada preset contextual com dependências, fallback e expressões válidas; preservar presets anteriores.',
'Instrumentar mudanças de binding em pack grande; medir atualização localizada, listeners, seleção, texturas e Undo/Redo sem flicker.',
'Executar Action Forms, addons, Furnace/fonte alternativa, Inventory isolado, Anvil, HUD e factories; salvar/reabrir/exportar e registrar separadamente testes Minecraft.',
'A matriz mantém IDs anteriores e novos, handoff/progresso/testes/bloqueadores atualizados sem declarar release antes da validação integral.',
'Após implementação, publicar guia pt-BR de dez passos com Action Forms e Furnace ou fonte alternativa comprovada, distinguindo limitações e validação no jogo.'
],
'NAV':[
'Identificar tokens alias/namespace/definição separadamente em controls, factories, templates, grids e herança com posições estruturais.',
'Ctrl+clique no alias lista só os usos resolvíveis da instância no escopo; comparar duas instâncias da mesma definição sem misturar resultados.',
'Ctrl+clique no namespace abre declaração e destaca linha; namespaces duplicados mostram candidatos e pack, preservando histórico.',
'Ctrl+clique na definição da referência abre sua linha exata e seleciona Hierarquia/Inspector.',
'Ctrl+clique na declaração lista usos diretos e cadeia indireta resolvível com arquivo/linha/controle; abrir resultado seleciona instância.',
'Navegar painel de referências pelo teclado e abrir/copiar/ir para origem; exibir linha, coluna, trecho e pack calculados; medir lista grande.',
'Resolver variáveis locais/globais, animações, templates, bindings, controles, texturas, UI Defs e factories sem confundir escopos homônimos.',
'Alt+Esquerda/Direita percorre três arquivos e restaura aba, cursor, seleção e scroll.',
'Abrir origem/usos/dependências pelo Inspector, Hierarquia e botão direito do preview com mesma resolução do editor.',
'Editar referência sem salvar, remover arquivo e verificar índice incremental estrutural sem resultados obsoletos.',
'Importar packs com namespace repetido e dependências ausentes; mostrar candidatos/origem sem escolher arbitrariamente.',
'Medir indexação e Ctrl+clique em bibliotecas grandes; alterar só um arquivo e verificar invalidação localizada sem varredura global por clique.',
'Executar testes A–J nos packs realmente disponíveis, inclusive ida/volta, arquivo não salvo, namespace repetido, interface e tempos; registrar ausências.',
'Registrar novos IDs e evidências preservando anteriores, continuar pendências e manter gate0.8 reprovado até conclusão integral.'
]}
rows=json.loads((root/'V0.8_REQUIREMENTS.json').read_text(encoding='utf-8'));adds=json.loads((root/'V0.8_REQUIREMENTS.additions.json').read_text(encoding='utf-8'));groups=json.loads((root/'V0.8_FUNCTIONAL_GROUPS.json').read_text(encoding='utf-8'))
for filename,attachment,prefix,gid,files in specs:
 source=(base/attachment/'Texto colado.txt').read_text(encoding='utf-8-sig');(root/filename).write_text(source,encoding='utf-8');lines=source.splitlines();sections=[(i+1,re.match(r'## (\d+)\. (.*)',line)) for i,line in enumerate(lines) if re.match(r'## (\d+)\. (.*)',line)]
 for line,m in sections:
  number=int(m[1]);id=f'{prefix}-{number:03d}'
  if any(r['id']==id for r in rows):continue
  process=(prefix=='CTX' and number==16) or (prefix=='NAV' and number==14);accept=criteria[prefix][number-1];origin=f'{filename}:{line}';description=m[2].strip()
  row=dict(id=id,origin=origin,section=gid,description=description,files=files,acceptance=accept,test=accept,status='Não aplicável' if process else 'Pendente',functionalGroup=gid,dependencies='P0-WORKSPACE permanece prioritário; preservar fontes e recursos existentes.',implementation='Existem bases de resolução, contexto local, análise estática e referências nos arquivos listados; a aceitação integral deste complemento ainda não foi implementada/verificada.',remaining=accept,testResult='Não executado integralmente para este requisito novo; testes das bases existentes não constituem validação deste módulo.',evidence=[])
  if process:row.update(reason='Orientação de continuidade/rastreabilidade, não funcionalidade independente. Permanece vinculada ao grupo e instrução vigente de auditoria.',files=['docs/development/'+filename,'docs/development/V0.8_HANDOFF.md'])
  for f in row['files']:
   if not Path(f).exists():raise Exception(f)
  rows.append(row);adds.append(dict(id=id,origin=origin,description=description))
 if not any(g['id']==gid for g in groups['groups']):groups['groups'].append(dict(id=gid,title='Contextos condicionais universais' if prefix=='CTX' else 'Navegação bidirecional estrutural',priority='Após P0-WORKSPACE',status='Pendente',records=[r['id'] for r in rows if r['functionalGroup']==gid],files=files,acceptance='Executar integralmente os critérios específicos de cada registro e anexo preservado.',test='Casos concretos definidos em cada registro; validação em arquivos reais, exportação e ida/volta quando aplicável.',testResult='Anexo registrado; módulo integral ainda não validado.',testedScope='Bases anteriores apenas; não equivale ao complemento completo.',evidence=[]))
for filename,data in [('V0.8_REQUIREMENTS.json',rows),('V0.8_REQUIREMENTS.additions.json',adds),('V0.8_FUNCTIONAL_GROUPS.json',groups)]: (root/filename).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Registros',len(rows),'adendos',len(adds),'grupos',len(groups['groups']))
