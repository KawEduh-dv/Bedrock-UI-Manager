import fs from 'node:fs/promises';
const dir='docs/development/',source=dir+'WORKSPACE_JSON_DIAGNOSTICS_R52_SOURCE.md';
const text=`# R52 — vírgulas finais e campos numéricos de animação

Pedido humano: captura de27/10 mostra vírgula após segundo100% antes de fechar size; questiona ausência de diagnóstico. O parser de autoria aceita JSONC (comentários/vírgulas finais) de propósito. Acrescentado aviso por vírgula final em objeto ou lista, token exato, linha/coluna e Quick Fix individual com guarda de revisão. Não invalidar a prévia tolerante nem afirmar rejeição nativa sem teste. Strings contendo ,] ou ,} e separadores normais não geram aviso. Comentários entre vírgula e fechamento são reconhecidos estruturalmente pelo scanner.

Campos numéricos do Inspector de keyframes agora mostram até6casas em repouso e valor exato no título/foco (seleção integral). Somente apresentação: valor pequeno que seria arredondado a zero permanece completo; foco/blur sem digitação não grava nem adiciona Undo. Digitação explícita preserva todas as casas. Não aplicado ainda a todos os campos do app.

Falhas recuperadas: formatação no blur/na microtask de change alterava o valor antes do handler; removida. Restauração de precisão no foco mudava seleção, fazendo fill concatenar; foco agora seleciona número inteiro. GUI final prova edição19.123456789 sem truncar, fonte/Undo intactos no foco sem editar e Undo exato. Logs de tentativas permanecem em artifacts/v08-r52-numeric-events-ui.log e numeric-debug-ui.log; não são resultado aprovado.

Unitários:492total,491PASS,0FAIL,1SKIP(EXER2ausente). GUI fonte: numeric, comma-monaco, composite e properties PASS. Conteúdo empacotado:271entradas/45arquivos porhash. ASAR e launcher: conferir logs finais v08-r52-asar-comma-ui.log, v08-r52-asar-numeric-ui.log e v08-r52-portable-smoke-ui.log; apenas PASS comprova conclusão de cada teste.

Portátil interno0.7.14-beta.3 R52:118268866bytes;SHA25622f4c527bb3d2bf1b4227aed4d842ebe3c9025c8598d473750d27f20fc774a65. ASAR11639e4862ef3822b73dc4b0ac407149e1761a4e518897e3a648e9f9a4ab0a97. NotSigned; não há novo scan/reputação. Nenhum upload/web alterado, nenhum pack/mundo original alterado.0.8 não concluída e meta ativa.

Próxima ação: perfil real do tremor fullscreen/transições e edição prolongada; demais campos numéricos, cenários e fidelidade permanecem P0. Comparação Minecraft ainda exigida. REA Minecraft EPERM anterior permanece sem bypass. Último uso consultado41%restantes5h/13%semana, renovar antes da política humana estritamenteabaixo9%; não tratar metadado de desligamento antigo como processo atual.
`;
await fs.writeFile(source,text);
const rows=JSON.parse(await fs.readFile(dir+'V0.8_REQUIREMENTS.json','utf8')),adds=JSON.parse(await fs.readFile(dir+'V0.8_REQUIREMENTS.additions.json','utf8')),groups=JSON.parse(await fs.readFile(dir+'V0.8_FUNCTIONAL_GROUPS.json','utf8'));
for(const [id,description,files,acceptance,testResult,evidence]of [
 ['LIVE-106','Sinalizar vírgulas finais toleradas pelo parser e oferecer correção precisa',['src/diagnostic-engine.js','test/trailing-comma-diagnostic.test.js','test/trailing-comma-monaco-ui.js'],'Aviso em cada vírgula antes de ] ou }, ignorando comentários/strings; posição exata, Quick Fix sem editar automaticamente nem invalidar prévia JSONC.','R52 unidade e GUI Monaco PASS: duas vírgulas apontadas, fonte e prévia preservadas; Quick Fix e revisão obsoleta testados.',['v08-r52-comma-unit.log','v08-r52-comma-monaco-ui.log']],
 ['LIVE-107','Apresentação compacta de números nos campos de keyframe preserva precisão e histórico',['src/numeric-presentation.js','src/animation-workspace.js','test/numeric-presentation.test.js','test/animation-numeric-presentation-ui.js'],'Número longo compacto em repouso, exato no foco; foco/blur não editam documento nem Undo; edição explícita conserva precisão e Undo restaura valor original.','R52 unidade e GUI PASS com offset negativo longo,9casas explícitas, foco/blur sem mutação e Undo.',['v08-r52-numeric-unit.log','v08-r52-numeric-ui.log']]
])if(!rows.some(r=>r.id===id)){
 const row={id,origin:source,section:'P0 — feedback e precisão da edição',description,files:[...files,source],acceptance,test:'Unidade com posições/valores e GUI física; pacote verificado separadamente.',status:'Em desenvolvimento',functionalGroup:'LIVE-FIDELITY',dependencies:'P0 persistente, preservar features/documentos e gate integral0.8.',implementation:'Implementado na fonte e build internaR52.',testResult,remaining:'Validar pacote e experiência humana; ampliar cenários. Não implica fidelidade nativa integral.',evidence:[source,...evidence.map(s=>'artifacts/'+s)]};rows.push(row);adds.push(structuredClone(row));groups.groups.find(g=>g.id==='LIVE-FIDELITY').records.push(id);
}
for(const [file,value]of [['V0.8_REQUIREMENTS.json',rows],['V0.8_REQUIREMENTS.additions.json',adds],['V0.8_FUNCTIONAL_GROUPS.json',groups]])await fs.writeFile(dir+file,JSON.stringify(value,null,2)+'\n');
for(const file of ['V0.8_HANDOFF.md','V0.8_PROGRESS.md','V0.8_TEST_RESULTS.md','V0.8_BLOCKERS.md'])await fs.writeFile(dir+file,text+'\n---\n\n'+await fs.readFile(dir+file,'utf8'));
await fs.appendFile(dir+'V0.8_REQUIREMENTS.md','\nR52: LIVE-106 (vírgulas finais) e LIVE-107 (precisão na apresentação dos keyframes); IDs anteriores preservados. Ver WORKSPACE_JSON_DIAGNOSTICS_R52_SOURCE.md. P0 continua ativo e0.8 não liberada.\n');
console.log('R52 checkpoint saved.');
