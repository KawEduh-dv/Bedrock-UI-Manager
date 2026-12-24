from pathlib import Path
import json
base=Path('docs/development');source=base/'WORKSPACE_FEEDBACK_2026-10-23.md'
source.write_text('''# Complementos humanos de 23/10/2026 — continuidade do P0

1. As setas da Hierarquia devem subir/descer a layer dos elementos.
2. Ao entrar em Animações, o botão deve virar Sair de Animações e retornar à edição normal ao clicar.
3. Timeline limpa/minimalista, focada em ícones com tooltips; ocultar ferramentas de criação/presets durante animação e restaurá-las ao sair.
4. In Game continua tremendo e inputs pesados: não considerar resolvido por teste estático ou amostra pequena.
5. Inventário de teste deve mostrar ícones e nomes pelos LANG disponíveis.
6. Importar pasta/subpastas para fontes do navegador de imagens; ao usar imagem externa não vanilla ausente no pack ativo, copiá-la no mesmo caminho, sem sobrescrever.
7. Descobrir automaticamente itens/texturas de add-ons ao abrir pack, ZIP ou UI; permitir fontes adicionais. Ler dados estáticos, não executar scripts.
8. Preservar todas as funcionalidades. P0 vigente, depois continuar os demais requisitos.
9. Pedido de retomada às 23h05 e repetição a cada 5h10 enquanto pendente. Cartão de automação com início/fuso fixos exige confirmação do usuário; não afirmar ativo antes disso.
10. Usuário autorizou desligamento normal do Windows somente após TODO o projeto concluído/validado, auditoria integral aprovada; aviso60s, sem forçar aplicativos. Nunca desligar ao encerrar etapa parcial/por falha/limite. Não foi executado desligamento.
''',encoding='utf-8')
p=base/'V0.8_REQUIREMENTS.json';rows=json.loads(p.read_text(encoding='utf-8'));ap=base/'V0.8_REQUIREMENTS.additions.json';adds=json.loads(ap.read_text(encoding='utf-8'));gp=base/'V0.8_FUNCTIONAL_GROUPS.json';groups=json.loads(gp.read_text(encoding='utf-8'));group=next(g for g in groups['groups'] if g['id']=='P0-WORKSPACE')
new=[('WORK-017','Fontes recursivas de imagens e cópia aditiva para o pack ativo','Testado',['src/texture-materialization.js','src/texture-browser.js','resource-copy.cjs'],'Importar pasta/subpastas, aplicar imagem externa não vanilla ausente no destino com metadados; não sobrescrever recursos existentes nem copiar vanilla.','GUI nativa em pasta temporária e testes da fronteira de cópia; fonte e destino verificados byte a byte.','artifacts/v08-contextual-fixes-ui.log'),('WORK-018','Descoberta estática automática de itens de add-ons com ícones e LANG','Em desenvolvimento',['src/inventory.js','src/inventory-tools.js','src/resources.js','main.cjs'],'Associar IDs de itens declarados a minecraft:icon, item_texture.json e LANG de pack/ZIP/UI, fontes adicionais e ícones não resolvidos explícitos. Não executar scripts.','GUI com definição em pasta e MCADDON RP/BP; ID/textura/LANG encontrados, imagem decodificada e ZIP preservado. Cobertura de packs reais ainda pendente.','artifacts/v08-contextual-fixes-ui.log'),('WORK-019','Setas da Hierarquia alteram layer local com histórico','Testado',['src/app.js','index.html'],'Subir/descer layer, incluindo herança e raiz; preservar base, ordem estrutural, seleção e Undo/Redo. Reordenação estrutural continua no menu de contexto.','GUI verificou layer4→5→4, definição base intacta, ordem visual, raiz negativa e Undo/Redo.','artifacts/v08-hierarchy-layer-final-ui.log'),('WORK-020','Saída de Animações e ferramentas contextuais compactas','Testado',['src/animation-workspace.js','src/animation-workspace.css','src/app.js'],'Botão alterna Animações/Sair de Animações e restaura edição; barra da timeline por ícones acessíveis; criação/presets ocultos só no modo animação, alinhamento preservado.','GUI confirmou alternância/ocultação/restauração, SVGs da timeline e regressão de guias/Shift/auto-key.','artifacts/v08-contextual-fixes-ui.log')]
for id,desc,status,files,accept,test,evidence in new:
 if any(r['id']==id for r in rows):continue
 origin='WORKSPACE_FEEDBACK_2026-10-23.md';adds.append({'id':id,'origin':origin,'description':desc});rows.append({'id':id,'origin':origin,'description':desc,'section':'P0-WORKSPACE','files':files,'acceptance':accept,'test':accept,'status':status,'functionalGroup':'P0-WORKSPACE','dependencies':'P0 persistente; preservar todas as funcionalidades existentes.','implementation':'Implementação e limites registrados no handoff atual.','remaining':'Validar em uso e na regressão integral da matriz; sem aprovação global da0.8.','testResult':test,'evidence':[evidence]});group['records'].append(id)
for r in rows:
 if r['id'] in ['WORK-004','WORK-007','WORK-009','WORK-010']:
  additions={'WORK-004':('artifacts/v08-drawing-default-snap-all-tools-ui.log','Corrigida entrada de candidatos inválidos no snap; seis ferramentas testadas sem Shift.'),'WORK-007':('artifacts/v08-final-input-ui.log','Fast path conservador para texto; fallback estrutural obrigatório. Ui+ real ainda ~0,8s por reconstrução, não resolvido. Cache de merges experimental retirado sem melhora mensurável.'),'WORK-009':('artifacts/v08-contextual-fixes-ui.log','Galeria de ícones com busca por nome LANG/ID; catálogo estático de itens, atlas e definições de RP/BP. Arraste de biblioteca para slot ainda pendente.'),'WORK-010':('artifacts/v08-contextual-animation-guides-ui.log','Timeline compacta com ícones, saída pelo botão de modo e ocultação contextual de criação; guias/Shift/auto-key revalidados.')}[r['id']]
  evidence,text=additions
  if evidence not in r['evidence']:r['evidence'].append(evidence)
  r['implementation']+=' '+text
  r['testResult']+=' '+text
p.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');ap.write_text(json.dumps(adds,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');gp.write_text(json.dumps(groups,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Matriz preservada; total',len(rows))
