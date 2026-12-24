import {requireAddon,requireVanillaBase} from '../test/environment.js';
import fs from 'node:fs/promises';import path from 'node:path';import {createHash} from 'node:crypto';
import {parseUI,Registry,controls,Document,attachNamespace} from '../src/model.js';import {layout} from '../src/layout.js';
import {scriptTextProducers} from '../src/protocol-discovery.js';
import {parse,printParseErrorCode} from 'jsonc-parser';
const configPath=process.argv.slice(2).find(arg=>!arg.startsWith('--')),config=configPath?JSON.parse(await fs.readFile(configPath,'utf8')):{output:'artifacts/real-addons',vanilla:await requireVanillaBase(),sources:[{name:'BR_RP',root:requireAddon('BR_RP')},{name:'BR_BP',root:requireAddon('BR_BP')},{name:'Bedrock-Ui-Plus',root:requireAddon('Bedrock Ui+ Beta V0.5')}]};
const out=config.output||'artifacts/real-addons',cachePath=path.join(out,'index.json');await fs.mkdir(out,{recursive:true});
let previous={packs:[]};try{previous=JSON.parse(await fs.readFile(cachePath,'utf8'));}catch{}
const reportOnly=process.argv.includes('--report-only'),protocolOnly=process.argv.includes('--protocols-only'),report=reportOnly||protocolOnly?previous:{generatedAt:new Date().toISOString(),packs:[],pairs:[],protocolEdges:[],notes:['Análise estática; scripts nunca executados. Chamadas detectadas não comprovam por si só o tipo do receptor.','Layout headless não confirma fidelidade visual nem runtime. Dados/coleções exclusivos do jogo permanecem pendentes.']};
async function list(root,base=root,files=[]){for(const entry of await fs.readdir(base,{withFileTypes:true})){const absolute=path.join(base,entry.name);if(entry.isSymbolicLink())continue;if(entry.isDirectory())await list(root,absolute,files);else if(entry.isFile())files.push({absolute,relative:path.relative(root,absolute).replaceAll('\\','/')});}return files;}
const increment=(counts,key)=>{counts[key]=(counts[key]||0)+1;};
const vanilla=[],vanillaNamespaces=new Map();let vanillaGlobals={};
if(!reportOnly&&!protocolOnly&&config.vanilla)for(const file of await list(config.vanilla)){if(!file.relative.startsWith('ui/')||!file.relative.endsWith('.json'))continue;const result=parseUI(await fs.readFile(file.absolute,'utf8'));if(result.issues.length)continue;if(file.relative.endsWith('_global_variables.json'))vanillaGlobals=result.data;if(result.data.namespace){vanilla.push(result.data);vanillaNamespaces.set(file.relative,result.data.namespace);}}
if(protocolOnly){
 report.pairs=[];report.protocolEdges=[];report.protocolGeneratedAt=new Date().toISOString();
 for(const pack of report.packs){const rows=pack.producers.filter(row=>!row.file.endsWith('.js'));for(const file of pack.files.filter(file=>file.extension==='.js')){
  const text=await fs.readFile(path.join(pack.root,file.relative),'utf8');if(Buffer.byteLength(text)>32*1024*1024)throw Error('Script excede 32 MiB: '+file.relative);
  const hash=createHash('sha256').update(text).digest('hex');if(file.analysisVersion!==4||file.sha256!==hash){file.producers=scriptTextProducers(text);file.analysisVersion=4;file.sha256=hash;delete file.parseError;}
  rows.push(...(file.producers||[]).map(row=>({...row,file:file.relative})));
 }pack.producers=rows;}
}
for(const source of reportOnly||protocolOnly?[]:config.sources){
 const started=performance.now(),files=await list(source.root),old=new Map((previous.packs.find(p=>p.root===source.root)?.files||[]).map(f=>[f.relative,f]));
 const pack={name:source.name,root:source.root,files:[],ui:[],uiDefs:[],globals:[],atlases:[],textureMetadata:[],producers:[],manifest:null,errors:[],counts:{files:files.length,definitions:0,bindings:0,factories:0,modifications:0,animations:0},types:{},properties:{},langKeys:0};let changed=0;
 const dataFiles=[];
 for(const file of files){
  const stat=await fs.stat(file.absolute),extension=path.extname(file.relative).toLowerCase(),record={relative:file.relative,bytes:stat.size,mtimeMs:stat.mtimeMs,extension};
  // Cache text parsing inputs by metadata AND content hash; no pack file is written.
  if(['.json','.jsonc','.js','.mcfunction','.lang'].includes(extension)){
   if(stat.size>32*1024*1024){pack.errors.push({file:file.relative,reason:'Arquivo excede limite de análise textual de 32 MiB.'});pack.files.push(record);continue;}
   const text=await fs.readFile(file.absolute,'utf8');record.sha256=createHash('sha256').update(text).digest('hex');if(old.get(file.relative)?.sha256!==record.sha256)changed++;
   if(['.json','.jsonc'].includes(extension)){
    const errors=[],data=parse(text.replace(/^\uFEFF/,' '),errors,{allowTrailingComma:true,disallowComments:false});if(errors.length){pack.errors.push({file:file.relative,reason:'JSONC inválido',issues:errors.slice(0,8).map(error=>({...error,message:printParseErrorCode(error.error)}))});pack.files.push(record);continue;}
    if(file.relative==='manifest.json')pack.manifest=data;
    if(Array.isArray(data?.ui_defs))pack.uiDefs.push({file:file.relative,paths:data.ui_defs});
    if(file.relative.endsWith('_global_variables.json'))pack.globals.push({file:file.relative,values:data});
    if(data?.texture_data)pack.atlases.push({file:file.relative,texture_data:data.texture_data});
    if(file.relative.startsWith('textures/')&&extension==='.json'&&!data?.texture_data)pack.textureMetadata.push({file:file.relative,data});
    const isUI=file.relative.startsWith('ui/')||typeof data?.namespace==='string';
    if(isUI&&data&&typeof data==='object'&&!Array.isArray(data)&&!/(?:^|\/)_(?:ui_defs|global_variables)\.json$/i.test(file.relative)){
     const declaredNamespace=data.namespace,inferred=vanillaNamespaces.get(file.relative);if(!declaredNamespace&&inferred)attachNamespace(data,inferred);
     const definitions=controls(data),ui={file:file.relative,namespace:data.namespace??null,namespaceOrigin:declaredNamespace?'declared':inferred?'vanilla:'+file.relative:'unresolved',definitions:definitions.map(n=>({name:n.name,type:n.value.type,anim_type:n.value.anim_type})),bindings:[],references:[],expressions:[],collections:[],factories:[],parameters:[],layoutResults:[],preservation:null};
     pack.counts.definitions+=definitions.length;dataFiles.push({ui,data,text});pack.ui.push(ui);
     function visit(value,keys=[]){if(!value||typeof value!=='object')return;for(const [key,child]of Object.entries(value)){
      increment(pack.properties,key.startsWith('$')?'$parameter':key);const current=[...keys,Array.isArray(value)?Number(key):key];
      if(key==='type'&&typeof child==='string')increment(pack.types,child);
      if(key==='anim_type')pack.counts.animations++;
      if(key==='modifications'&&Array.isArray(child))pack.counts.modifications+=child.length;
      if(key==='bindings'&&Array.isArray(child)){pack.counts.bindings+=child.length;child.forEach((binding,index)=>ui.bindings.push({path:[...current,index],...binding}));}
      if(key==='factory'){pack.counts.factories++;ui.factories.push({path:current,value:child});}
      if(['collection_name','binding_collection_name'].includes(key))ui.collections.push({path:current,value:child});
      if(key.startsWith('$'))ui.parameters.push({path:current,value:child});
      if(key.includes('@')&&!key.startsWith('$'))ui.references.push({path:current,reference:key.split('@').slice(1).join('@'),kind:'inheritance'});
      if(typeof child==='string'){
       if(['grid_item_template','next'].includes(key)||key==='anims'||Array.isArray(value)&&keys.at(-1)==='anims')ui.references.push({path:current,reference:child.replace(/^@/,''),kind:key});
       if(child.startsWith('('))ui.expressions.push({path:current,value:child});
      }else visit(child,current);
     }}visit(data);
    }
   }else if(extension==='.js'){
    const cached=old.get(file.relative);if(cached?.sha256===record.sha256&&cached.analysisVersion===4){record.producers=cached.producers||[];record.parseError=cached.parseError;}
    else try{record.producers=scriptTextProducers(text);}catch(error){record.parseError=String(error.message);}
    record.analysisVersion=4;pack.producers.push(...(record.producers||[]).map(row=>({file:file.relative,...row})));if(record.parseError)pack.errors.push({file:file.relative,reason:record.parseError});
   }else if(extension==='.mcfunction'){
    for(const [index,line]of text.split(/\r?\n/).entries()){if(/^\s*#/.test(line))continue;const match=line.match(/\b(title|titleraw)\s+(.+?)\s+(title|subtitle|actionbar)\s+(.+)$/);if(match)pack.producers.push({file:file.relative,line:index+1,channel:match[3],method:match[1],argument:match[4],exact:match[1]==='title',...(match[1]==='title'?{message:match[4]}:{interpretation:'RawMessage requer interpretação adicional.'})});}
   }else if(extension==='.lang')pack.langKeys+=text.split(/\r?\n/).filter(line=>line&&!line.startsWith('#')&&line.includes('=')).length;
  }
  pack.files.push(record);
 }
 const registry=new Registry();registry.set([...dataFiles.map(f=>f.data),...vanilla]);const globals=Object.assign({},vanillaGlobals,...pack.globals.map(file=>file.values));let resolved=0,pending=0;
 for(const {ui,data,text}of dataFiles){
  for(const reference of ui.references){reference.status=/^[$#(]/.test(reference.reference)?'dynamic':registry.lookup(reference.reference,data)?'resolved':'pending';if(reference.status==='resolved')resolved++;else pending++;}
  // All definitions are inspected, but only a structural headless layout is
  // claimed. Vanilla dependencies and runtime scenarios are a separate phase.
  for(const entry of controls(data).filter(n=>!n.value.anim_type))try{const scene=layout(data,entry.name,registry,480,270,globals, {includeHidden:true});ui.layoutResults.push({name:entry.name,items:scene.items.length,warnings:scene.warnings});}catch(error){ui.layoutResults.push({name:entry.name,error:String(error.message)});}
  const copy=path.join(out,'copies',source.name,ui.file);await fs.mkdir(path.dirname(copy),{recursive:true});await fs.writeFile(copy,text);const reopened=new Document({text:await fs.readFile(copy,'utf8')});ui.preservation=reopened.valid&&reopened.text===text&&JSON.stringify(reopened.data)===JSON.stringify(data);
 }
 pack.references={resolved,pending};pack.elapsedMs=performance.now()-started;pack.textFilesChanged=changed;report.packs.push(pack);console.log(JSON.stringify({pack:pack.name,files:pack.counts.files,ui:pack.ui.length,definitions:pack.counts.definitions,producers:pack.producers.length,errors:pack.errors.length,elapsedMs:Math.round(pack.elapsedMs)}));
}
for(const bp of reportOnly?[]:report.packs)for(const rp of report.packs)if(bp!==rp&&bp.manifest?.dependencies?.some(dep=>dep.uuid===rp.manifest?.header?.uuid))report.pairs.push({from:bp.name,to:rp.name,reason:'manifest UUID dependency'});
const channels={title:'#hud_title_text_string',subtitle:'#hud_subtitle_text_string',actionbar:'#hud_actionbar_text_string'};
for(const producerPack of reportOnly?[]:report.packs)for(const producer of producerPack.producers){const binding=channels[producer.channel];if(!binding)continue;
 for(const consumerPack of report.packs.filter(pack=>report.pairs.some(pair=>pair.from===producerPack.name&&pair.to===pack.name)))for(const ui of consumerPack.ui){
  const consumers=ui.bindings.filter(row=>JSON.stringify(row).includes(binding));if(consumers.length)report.protocolEdges.push({producerPack:producerPack.name,producer:{file:producer.file,line:producer.line,offset:producer.offset,channel:producer.channel,exact:producer.exact,...(producer.message!==undefined?{message:producer.message}:{parts:producer.parts})},consumerPack:consumerPack.name,consumer:ui.file,binding,bindings:consumers.map(row=>row.path),status:'Canal e dependência correlacionados; significado do payload e receptor JS ainda exigem validação.'});
 }
}
for(const pack of report.packs){const counts={resolved:0,pending:0,dynamic:0};for(const ui of pack.ui)for(const reference of ui.references)if(Object.hasOwn(counts,reference.status))counts[reference.status]++;pack.references=counts;}
await fs.writeFile(cachePath,JSON.stringify(report,null,2)+'\n');
const md=['# Compatibilidade com add-ons reais — descoberta inicial','',...report.notes.map(note=>'- '+note),'','| Pack | Arquivos | JSON UI | Definições | Bindings | Factories | Produtores candidatos | Referências pendentes |','|---|---:|---:|---:|---:|---:|---:|---:|',...report.packs.map(p=>`| ${p.name} | ${p.counts.files} | ${p.ui.length} | ${p.counts.definitions} | ${p.counts.bindings} | ${p.counts.factories} | ${p.producers.length} | ${p.references.pending} |`),'','## Relações de manifest','',...report.pairs.map(p=>`- ${p.from} → ${p.to}: ${p.reason}`),'','## Canais BP → RP','',`Foram encontrados ${report.protocolEdges.length} vínculos candidatos de canal. Não representam ${report.protocolEdges.length} protocolos independentes nem comprovados.`,...report.packs.filter(p=>p.producers.length).map(p=>`- ${p.name}: `+Object.entries(p.producers.reduce((a,r)=>(a[r.channel]=(a[r.channel]||0)+1,a),{})).map(([k,v])=>`${k}: ${v}`).join(', ')),'','## Interfaces e resultados por arquivo','',...report.packs.flatMap(p=>['',`### ${p.name}`,'',...p.ui.map(u=>`- ${u.file} · namespace ${u.namespace} · ${u.definitions.length} definições · ${u.bindings.length} bindings · cópia/reabertura ${u.preservation?'preservada':'FALHOU'} · layouts estruturais ${u.layoutResults.filter(r=>!r.error).length}/${u.layoutResults.length}`)]),'','## Limites e próxima investigação','', '- O índice JSON completo contém arquivos, hashes textuais, definições, propriedades, expressões, parâmetros, bindings, dependências e locais das chamadas JS. Scripts são analisados com Acorn, nunca executados.','- Referências vanilla ainda não foram incluídas neste levantamento; pendente não significa incompatível.','- Metadados/atlas/configs JSON e LANG foram lidos. Resolução de texturas e comparação visual ainda precisam de testes.','- Cópia byte a byte/reabertura é prova de preservação; não é validação de exportação nem comportamento no Minecraft.','- Bossbar/Raid, divergências do inventário/How to Play e tremor ainda não estão validados.','- Continuação: resolver dependências vanilla da versão, rastrear partes do payload, testar conversões e cenários, e abrir amostras no app.','',`Índice persistente: ${cachePath}`];
const reportText=md.join('\n').replace('- Referências vanilla ainda não foram incluídas neste levantamento; pendente não significa incompatível.',config.vanilla?'- Base vanilla incluída para dependências e namespaces omitidos: '+config.vanilla+'. Sua versão exata ainda exige confirmação; pendente não significa incompatível.':'- Sem base vanilla neste levantamento; pendente não significa incompatível.')+'\n\nReferências dinâmicas (parâmetros, separadas das ausentes): '+report.packs.map(pack=>pack.name+': '+pack.references.dynamic).join('; ')+'.\n';
await fs.writeFile(config.report||'docs/development/V0.8_REAL_ADDON_COMPATIBILITY.md',reportText+'\n');
