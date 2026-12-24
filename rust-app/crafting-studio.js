(() => {
  'use strict';
  const el=(tag,text,attrs={})=>{const n=document.createElement(tag);if(text)n.textContent=text;for(const[k,v]of Object.entries(attrs))n.setAttribute(k,v);return n;};
  const commands = new Map([
    ['Importar addon', 'importPack'],
    ['Gerador de receitas', 'crafting'],
    ['Crafting Preview Studio', 'crafting'],
    ['Atualizar fontes', 'refresh'],
    ['Fechar', 'close'],
    ['Salvar arquivos', 'save'],
    ['Uma imagem de cada receita', 'image'],
    ['Exportar tudo · PNG + GIF', 'download'],
    ['Exportar GIF animado', 'download'],
  ]);
  let iconFor;
  const button=(text,fn)=>{
    const b=el('button',text,{type:'button'});
    const command=commands.get(text);
    if(command && iconFor){
      b.classList.add('crafting-icon-caption');
      b.prepend(iconFor(command));
    }
    b.onclick=fn;
    return b;
  };
  const call=request=>window.studio.craftingStudio(request);
  const recipeFont='MinecraftSeven, StudioPixel, MinecraftNoto, monospace';
  const imageCache=new Map();
  async function image(data){if(!data)return null;if(imageCache.has(data)){const cached=imageCache.get(data);imageCache.delete(data);imageCache.set(data,cached);return cached;}const pending=(async()=>{const img=new Image();img.src=data;await img.decode();return img;})();imageCache.set(data,pending);while(imageCache.size>256)imageCache.delete(imageCache.keys().next().value);try{return await pending;}catch(error){if(imageCache.get(data)===pending)imageCache.delete(data);throw error;}}
  function nineSlice(ctx,img,metadata,x,y,w,h){
    const raw=metadata?.nineslice_size??0,base=metadata?.base_size||[img.width,img.height],factorX=img.width/base[0],factorY=img.height/base[1];
    let [l,t,r,b]=Array.isArray(raw)?raw:[raw,raw,raw,raw];l=Math.min(l,img.width/2);r=Math.min(r,img.width-l);t=Math.min(t,img.height/2);b=Math.min(b,img.height-t);
    const sx=[0,l*factorX,img.width-r*factorX,img.width],sy=[0,t*factorY,img.height-b*factorY,img.height],dx=[x,x+Math.min(l,w/2),x+w-Math.min(r,w/2),x+w],dy=[y,y+Math.min(t,h/2),y+h-Math.min(b,h/2),y+h];
    for(let row=0;row<3;row++)for(let col=0;col<3;col++){const sw=sx[col+1]-sx[col],sh=sy[row+1]-sy[row],dw=dx[col+1]-dx[col],dh=dy[row+1]-dy[row];if(sw>0&&sh>0&&dw>0&&dh>0)ctx.drawImage(img,sx[col],sy[row],sw,sh,dx[col],dy[row],dw,dh);}
  }
  function titleLines(ctx,title,width,maxLines){
    const lines=[];
    let remaining=title;
    while(lines.length<maxLines&&remaining){
      if(ctx.measureText(remaining).width<=width){lines.push(remaining);break;}
      const chars=Array.from(remaining),last=lines.length===maxLines-1;
      let end=chars.length;
      while(end>0&&ctx.measureText(chars.slice(0,end).join('')+(last?'…':'')).width>width)end--;
      if(last){lines.push(chars.slice(0,end).join('').trimEnd()+'…');break;}
      const boundary=chars.slice(0,end).findLastIndex(character=>/\s/.test(character));
      end=boundary>0?boundary:Math.max(1,end);
      lines.push(chars.slice(0,end).join(''));
      remaining=chars.slice(end).join('').trimStart();
    }
    return lines;
  }
  async function classicComposition(data,p){
    const layout=data.stationLayouts?.[p.station]||data.classicLayout;
    const font=[...document.fonts].find(face=>face.family.replace(/["']/g,'')==='MinecraftSeven');
    if(font&&font.status!=='loaded')await font.load().catch(()=>{});
    if(!font||font.status!=='loaded')await document.fonts.load('10px StudioPixel').catch(()=>{});
    // Export the crafting section only, without the player inventory or hotbar.
    const width=176,height=83,scale=Math.min(8,Math.max(1,Number(p.scale)||2)),result=document.createElement('canvas');result.width=width*scale;result.height=height*scale;
    const ctx=result.getContext('2d');ctx.scale(scale,scale);ctx.imageSmoothingEnabled=false;ctx.textBaseline='top';
    const panel=await image(data.skin?.panel?.data),slotImage=await image(data.skin?.slot?.data),arrow=await image(data.skin?.[layout.arrow.asset]?.data);
    if(!p.transparent){if(panel)nineSlice(ctx,panel,data.skin.panel.metadata,0,0,width,height);else{ctx.fillStyle=p.background||'#303030';ctx.fillRect(0,0,width,height);}}
    ctx.font='10px '+recipeFont;ctx.textAlign='center';ctx.fillStyle=panel&&!p.transparent?'#404040':'#eeeeee';
    if(p.labels){
      const label=layout.craftingLabel,maxWidth=label.maxWidth||width-16;
      const titles=titleLines(ctx,layout.title||data.labels.personal,maxWidth,label.maxLines||1);
      ctx.textAlign=label.align||'center';
      for(const [row,title] of titles.entries()){
        const half=ctx.measureText(title).width/2;
        const x=label.align==='left'?label.x:Math.min(width-8-half,Math.max(8+half,label.x));
        ctx.fillText(title,x,Math.round(label.y)+row*11);
      }
    }
    for(const decoration of layout.decorations||[]){const img=await image(data.skin?.[decoration.asset]?.data);if(img)ctx.drawImage(img,decoration.x,decoration.y,decoration.w,decoration.h);}
    ctx.textAlign='left';const images=await Promise.all(data.resolved.map(row=>image(row.icon.data))),fuelImage=await image(data.fuel?.icon?.data),bottleImage=await image(data.skin?.brewingBottle?.data),drawn=[];
    for(const [n,slot]of layout.slots.entries()){
      const key=n,factor=1,size=slot.size,x=slot.x,y=slot.y;
      drawn.push({x,y,size,n:key});if(p.slots){if(slotImage)nineSlice(ctx,slotImage,data.skin.slot.metadata,x,y,size,size);else{ctx.fillStyle='#777';ctx.fillRect(x,y,size,size);}}
      const index=slot.role==='result'&&data.recipe.results.length?data.recipe.inputs.length+Math.min(Number(p.outputIndex)||0,data.recipe.results.length-1):slot.index,row=slot.role==='fuel_illustration'?data.fuel:index===null?null:data.resolved[index],img=slot.role==='fuel_illustration'?fuelImage:index===null?null:images[index],iconSize=Math.min(size-2,16*factor);
      drawn[drawn.length-1].name=row?.name||'';
      if(img){const ratio=Math.min(iconSize/img.width,iconSize/img.height),w=Math.max(1,Math.round(img.width*ratio)),h=Math.max(1,Math.round(img.height*ratio));ctx.drawImage(img,Math.round(x+(size-w)/2),Math.round(y+(size-h)/2),w,h);}
      else if(row){ctx.fillStyle='#aa6034';ctx.font='8px '+recipeFont;ctx.fillText('?',x+size/2-2,y+size/2-4);}
      else if(bottleImage&&slot.role==='bottle_illustration')ctx.drawImage(bottleImage,Math.round(x)+1,Math.round(y)+1,16,16);
      if(row?.ingredient.count>1){ctx.font='10px '+recipeFont;ctx.textAlign='right';ctx.fillStyle='#333';ctx.fillText(String(row.ingredient.count),x+size,y+size-9);ctx.fillStyle='#fff';ctx.fillText(String(row.ingredient.count),x+size-1,y+size-10);ctx.textAlign='left';}
    }
    if(arrow)ctx.drawImage(arrow,layout.arrow.x,layout.arrow.y,layout.arrow.w,layout.arrow.h);
    return{canvas:result,drawn,logicalWidth:width,logicalHeight:height};
  }
  async function namedComposition(output,data,p){
    if(!p.alwaysNames)return output;
    const entries=[...data.resolved,...(data.fuel?[data.fuel]:[])].filter(r=>r?.name),rows=[...new Map(entries.map(r=>[r.name,r])).values()];
    if(!rows.length)return output;
    const scale=output.canvas.width/output.logicalWidth,extra=rows.length*14+8,result=document.createElement('canvas');result.width=output.canvas.width;result.height=output.canvas.height+Math.ceil(extra*scale);const ctx=result.getContext('2d');ctx.imageSmoothingEnabled=false;
    if(!p.transparent){ctx.fillStyle=p.background||'#303030';ctx.fillRect(0,0,result.width,result.height);}ctx.drawImage(output.canvas,0,0);ctx.scale(scale,scale);ctx.font='8px MinecraftSeven,sans-serif';ctx.textBaseline='middle';ctx.fillStyle='#fff';
    for(const[n,row]of rows.entries()){const y=output.logicalHeight+7+n*14,img=await image(row.icon?.data);if(img)ctx.drawImage(img,5,y-5,12,12);ctx.fillText(row.name,22,y+1,output.logicalWidth-28);}
    return{...output,canvas:result,logicalHeight:output.logicalHeight+extra};
  }
  window.__installCraftingStudio=host=>{
    iconFor=host?.commandIcon;
    let dialog,state={recipes:[],packs:[],roots:[],diagnostics:[]},selected=null,view=null,sequence=0,prefs={version:1,recipes:{}},pageIndex=0;
    let canvas,list,inspector,status,search,station,locale,mode,scale,zoom,transparent,labels,slots,tabs,priority,errors,stage,format,gridMode,animationScope,includeTags,frameDelay,fuelTypes;
    let exporting=false,cancelExport=false,pollTimer,opened=[],pan,metadata,activePack,namespaceFilter,typeFilter,sourceFilter,renderGeneration=0,listGeneration=0,playTimer,playGeneration=0,playButton,includeFuels,includeBrewingChain,alwaysNames,resizeObserver,resizeFrame;
    function stopPlayback(){++playGeneration;clearTimeout(playTimer);if(playButton){playButton.textContent='Reproduzir variações';playButton.setAttribute('aria-pressed','false');}}
    async function playVariations(){if(playButton.getAttribute('aria-pressed')==='true'){stopPlayback();await render();return;}if(!selected)return;stopPlayback();const ticket=playGeneration,id=selected,plan=await call({action:'variations',ids:[id],includeTags:includeTags.checked,includeFuels:includeFuels.checked,includeBrewingChain:includeBrewingChain.checked});if(ticket!==playGeneration||!plan.frames.length)return;playButton.textContent='Pausar variações';playButton.setAttribute('aria-pressed','true');let index=0;const step=run(async()=>{if(ticket!==playGeneration||!dialog?.open||selected!==id)return;const frame=plan.frames[index],data=await call({action:'view',id:frame.id,locale:localeValue(),choices:{...(choices[frame.id]||{}),...frame.choices}}),output=await compose(data,frame.id,{...options(id),outputIndex:frame.outputIndex});if(ticket!==playGeneration)return;canvas.width=output.canvas.width;canvas.height=output.canvas.height;canvas.getContext('2d').drawImage(output.canvas,0,0);canvas.drawn=output.drawn;canvas.logicalWidth=output.logicalWidth||480;canvas.logicalHeight=output.logicalHeight||output.canvas.height/options(id).scale;setStatus(`Prévia · etapa ${index+1}/${plan.frames.length} · ${frame.id}${data.fuel?' · '+data.fuel.name:''}`);index=(index+1)%plan.frames.length;playTimer=setTimeout(step,Math.max(50,Number(frameDelay.value)||700));});await step();}
    const recipeIcons=new Map();let iconObserver,iconQueue=[],iconLoading=false;
    async function loadRecipeIcons(){if(iconLoading)return;iconLoading=true;try{while(iconQueue.length&&dialog?.open){const{node,id,generation}=iconQueue.shift();if(generation!==listGeneration||!node.isConnected)continue;try{const icon=recipeIcons.get(id)||await call({action:'recipeIcon',id});if(icon){recipeIcons.set(id,icon);if(recipeIcons.size>256)recipeIcons.delete(recipeIcons.keys().next().value);}if(generation!==listGeneration||!node.isConnected)continue;if(icon?.data)node.prepend(el('img',null,{src:icon.data,alt:'',class:'crafting-recipe-icon'}));else node.title+=' · '+(icon?.error||'Resultado dinâmico, sem ícone fixo.');}catch(e){node.title+=' · '+(e.message||String(e));}}}finally{iconLoading=false;}}
    const section=(title,open=false)=>{const node=el('details',null,{class:'crafting-section'});node.open=open;node.append(el('summary',title));return node;};
    const menu=(title)=>{const node=section(title);node.classList.add('crafting-menu');return node;};
    const choices={};
    const localeValue=()=>locale?.value||'pt_BR';
    function options(id=selected){const p=prefs.recipes[id]||{};return {...p,mode:p.mode||'vanilla',scale:p.scale||4,transparent:!!p.transparent,labels:p.labels!==false,slots:p.slots!==false,background:p.background||'#303030',alwaysNames:!!p.alwaysNames,size:36,spacing:4,positions:{},classicPositions:{},gridMode:'auto'};}
    function setStatus(text){if(status)status.textContent=text;}
    const run=fn=>async(...args)=>{try{await fn(...args);}catch(e){setStatus(e.message||String(e));}};
    function filtered(){const q=(search?.value||'').trim().toLocaleLowerCase();return state.recipes.filter(r=>(!station.value||r.tags.includes(station.value)||r.kind===station.value)&&(!namespaceFilter?.value||r.id.split(':')[0]===namespaceFilter.value)&&(!typeFilter?.value||r.kind===typeFilter.value)&&(!sourceFilter?.value||r.source===sourceFilter.value)&&(!q||[r.id,r.name,...r.ingredients,...r.tags,...(r.results||[])].filter(Boolean).join(' ').toLocaleLowerCase().includes(q)));}
    function listRecipes(){
      const rows=filtered(),start=pageIndex*60;if(start>=rows.length)pageIndex=0;
      const range=rows.slice(pageIndex*60,(pageIndex+1)*60);listGeneration++;iconObserver?.disconnect();iconQueue=[];list.replaceChildren();
      iconObserver=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){iconObserver.unobserve(entry.target);iconQueue.push({node:entry.target,id:entry.target.dataset.recipe,generation:listGeneration});}void loadRecipeIcons();},{root:list.closest('.crafting-library'),rootMargin:'64px'});
      const count=el('p',`${rows.length} receitas · página ${pageIndex+1}/${Math.max(1,Math.ceil(rows.length/60))}`);list.append(count);
      for(const r of range){const b=button('',run(()=>choose(r.id)));b.title=r.name+'\n'+r.id+'\n'+r.tags.join(', ');b.setAttribute('aria-label',r.name+' · '+r.id);b.className='crafting-recipe';b.dataset.recipe=r.id;b.setAttribute('aria-current',String(r.id===selected));const text=el('span',r.name);b.append(text);list.append(b);iconObserver.observe(b);}
      const pages=el('div',null,{class:'crafting-actions'});const prev=button('Anterior',()=>{pageIndex--;listRecipes();}),next=button('Próxima',()=>{pageIndex++;listRecipes();});prev.disabled=pageIndex===0;next.disabled=(pageIndex+1)*60>=rows.length;pages.append(prev,next);list.append(pages);
    }
    function showTabs(){tabs.replaceChildren();for(const id of opened){const item=el('span',null,{class:'crafting-tab'}),b=button(id.split(':').at(-1),run(()=>choose(id))),x=button('×',()=>{opened=opened.filter(x=>x!==id);showTabs();});b.setAttribute('aria-pressed',String(id===selected));x.setAttribute('aria-label','Fechar aba '+id);item.append(b,x);tabs.append(item);}}
    async function catalog(){state=await call({action:'catalog',locale:localeValue()});const currentLocale=localeValue(),names=new Intl.DisplayNames(['pt-BR'],{type:'language'});locale.replaceChildren(...[...new Set(['pt_BR','en_US','es_ES',...(state.languages||[])])].sort().map(l=>{let title=l;try{title=names.of(l.replace('_','-'));}catch{}return el('option',title+' · '+l,{value:l});}));locale.value=currentLocale;const values=new Set();for(const r of state.recipes){values.add(r.kind);r.tags.forEach(t=>values.add(t));}station.replaceChildren(el('option','Todas as estações',{value:''}),...[...values].sort().map(t=>el('option',t,{value:t})));
      for(const[node,caption,values]of [[namespaceFilter,'Todos os namespaces',state.recipes.map(r=>r.id.split(':')[0])],[typeFilter,'Todos os tipos',state.recipes.map(r=>r.kind)],[sourceFilter,'Todos os arquivos de origem',state.recipes.map(r=>r.source).filter(Boolean)]]){const current=node.value;node.replaceChildren(el('option',caption,{value:''}),...[...new Set(values)].sort().map(t=>el('option',t,{value:t})));node.value=current;}
      activePack.textContent=state.packs.map(p=>p.name||p.id).filter(Boolean).join(' · ')||'Nenhum pacote importado';listRecipes();
      priority.replaceChildren();
      state.roots.forEach((root,index)=>{const row=el('div',null,{class:'crafting-priority'});const names=state.packs.filter(p=>p.root===root||p.root.startsWith(root+'\\')||p.root.startsWith(root+'/')).map(p=>p.name),caption=names[0]||(root.split(/[\\/]/).filter(Boolean).at(-1));const source=el('span',caption+(names.length>1?' +'+(names.length-1):''));source.title=names.join(' + ')+'\n'+root;const icon=document.querySelector('#folder svg')?.cloneNode(true);if(icon){icon.removeAttribute('id');icon.classList.add('crafting-source-icon');icon.setAttribute('aria-hidden','true');row.append(icon);}row.append(source);for(const[caption,delta]of[['↑',-1],['↓',1]]){const b=button(caption,run(async()=>{const roots=[...state.roots];[roots[index],roots[index+delta]]=[roots[index+delta],roots[index]];await importing({action:'reorder',roots});}));b.disabled=index+delta<0||index+delta>=state.roots.length;b.setAttribute('aria-label',`Mover fonte ${root} ${delta<0?'acima':'abaixo'}`);row.append(b);}const remove=button('×',run(async()=>{await call({action:'removeSource',root});await catalog();if(state.roots.length)await importing({action:'restore'});}));remove.title='Remover da lista sem excluir os arquivos originais';remove.setAttribute('aria-label','Remover fonte '+caption);row.append(remove);priority.append(row);});
      recipeIcons.clear();errors.replaceChildren(el('summary',`${state.diagnostics.length} diagnósticos de importação`));for(const d of state.diagnostics.slice(0,200))errors.append(el('p',d.source+' — '+d.message));if(state.tagReference)errors.append(el('p','Tags vanilla: '+state.tagReference.version+'. '+state.tagReference.notice));
      if(selected&&state.recipes.some(r=>r.id===selected))await choose(selected);else if(state.recipes.length)await choose(state.recipes[0].id);else{stopPlayback();++sequence;selected=null;view=null;opened=[];showTabs();metadata.replaceChildren();canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);}
    }
    async function importing(request){if(exporting)throw Error('Aguarde a exportação.');const started=await call(request);if(!started)return;setStatus('Lendo manifests e receitas…');clearTimeout(pollTimer);await poll();}
    async function poll(){const result=await call({action:'status'});if(result.phase==='importing'){setStatus(`Importando · ${result.done||0} / ${result.total||'?'} arquivos`);pollTimer=setTimeout(()=>void run(poll)(),180);}
      else if(result.phase==='ready'){await catalog();setStatus(`${result.recipes} receitas carregadas · fontes lidas sem executar scripts`);}
      else if(result.phase==='error')throw Error(result.error);else if(result.phase==='cancelled')setStatus('Importação cancelada. Catálogo anterior preservado.');}
    async function loadView(id){return call({action:'view',id,locale:localeValue(),choices:choices[id]||{}});}
    async function choose(id){if(exporting)return;stopPlayback();selected=id;choices[id]??=structuredClone(options(id).choices||{});const ticket=++sequence;const next=await loadView(id);if(ticket!==sequence||!dialog?.open)return;view=next;if(!opened.includes(id)){opened.push(id);if(opened.length>20)opened.shift();}showTabs();for(const node of list.querySelectorAll('[data-recipe]'))node.setAttribute('aria-current',String(node.dataset.recipe===id));const p=options();mode.value=p.mode;scale.value=String(p.scale);transparent.checked=p.transparent;labels.checked=p.labels;slots.checked=p.slots;alwaysNames.checked=p.alwaysNames;
      const availableStations=view.recipe.tags.filter(tag=>Object.hasOwn(view.stationLayouts,tag));
      gridMode.replaceChildren(...availableStations.map(tag=>el('option',view.stationLayouts[tag].title||tag,{value:tag})));
      gridMode.value=availableStations.includes(p.station)?p.station:availableStations[0]||'';
      await render();inspect();}
    function currentPrefs(){return {mode:mode.value,scale:Number(scale.value),transparent:transparent.checked,labels:labels.checked,slots:slots.checked,alwaysNames:alwaysNames.checked,station:gridMode.value,background:options().background||'#303030'};}
    function commit(){if(!selected)return;prefs.recipes[selected]=currentPrefs();void run(render)();}
    function inspect(){metadata.replaceChildren();if(!view)return;const r=view.recipe,recipe=section('Receita',true),ingredients=section('Ingredientes',true),results=section('Resultado',true),diagnostics=section('Diagnóstico');ingredients.classList.add('crafting-item-grid');results.classList.add('crafting-item-grid');const ingredientTiles=el('div',null,{class:'crafting-item-tiles'}),resultTiles=el('div',null,{class:'crafting-item-tiles'});ingredients.append(ingredientTiles);results.append(resultTiles);recipe.classList.add('crafting-recipe-metadata');recipe.querySelector('summary').title=r.kind+' · '+r.version+' · '+r.tags.join(', ');recipe.append(el('h3',r.id),el('p',r.kind+' · formato '+r.version),el('p','Tags: '+r.tags.join(', ')));diagnostics.append(el('p',view.notice));if(r.shapeless)diagnostics.append(el('p','Sem ordem fixa: as posições exibidas são ilustrativas.'));
      for(const warning of r.warnings)diagnostics.append(el('p',warning,{class:'crafting-warning'}));
      if(view.customStations.length)recipe.append(el('p','Estações personalizadas: '+view.customStations.map(s=>s.id).join(', ')));
      view.resolved.forEach((row,index)=>{const box=el('section',null,{class:'crafting-inspect-item'});box.title=row.name+' ×'+row.ingredient.count+'\n'+(row.selected||row.ingredient.tag||'');box.append(el('strong',`${row.name} ×${row.ingredient.count}`,{class:'crafting-item-caption'}));if(!row.translated&&row.selected)box.title+='\nTradução ausente nas fontes carregadas.';
        if(row.ingredient.tag){const select=el('select',null,{'aria-label':'Alternativa do ingrediente '+index});select.append(el('option','Escolher alternativa da tag',{value:''}),...row.alternatives.map(id=>el('option',id,{value:id})));select.value=row.selected||'';select.onchange=run(async()=>{(choices[selected]??={})[index]={...(choices[selected]?.[index]||{}),item:select.value};await choose(selected);});box.append(select);}
        if(row.icon.variants>1){const variant=el('select',null,{'aria-label':'Variante visual '+index});for(let n=0;n<row.icon.variants;n++)variant.append(el('option','Variante '+n,{value:n}));variant.value=String(choices[selected]?.[index]?.variant||0);variant.onchange=run(async()=>{(choices[selected]??={})[index]={...(choices[selected]?.[index]||{}),variant:Number(variant.value)};await choose(selected);});box.append(variant);}
        if(row.icon.data){box.classList.add('crafting-item-tile');const details=[box.title,...row.icon.paths||[]];if(row.icon.approximate)details.push('Modelo 3D estático aproximado.');if(row.variantWarning)details.push(row.variantWarning);box.title=details.join('\n');const icon=el('img',null,{src:row.icon.data,alt:row.name+' ×'+row.ingredient.count,tabindex:'0',title:box.title});box.append(icon);if(row.ingredient.count>1)box.append(el('span',String(row.ingredient.count),{class:'crafting-item-count'}));}
        else box.append(el('p',row.icon.error,{class:'crafting-warning'}));(index<r.inputs.length?ingredientTiles:resultTiles).append(box);
      });
      const raw=el('details');raw.append(el('summary','Receita original (somente leitura)'),el('pre',JSON.stringify(r.original,null,2)));diagnostics.append(raw);metadata.append(recipe,ingredients,results,diagnostics);
      if(view.fuelAlternatives?.length){const fuels=section('Combustíveis'),select=el('select',null,{'aria-label':'Combustível da prévia'}),kind=prefs.ui?.fuelTypes||'both',valid=kind==='both'?view.fuelAlternatives:kind==='vanilla'?view.fuelAlternatives.filter(id=>id.startsWith('minecraft:')):view.fuelAlternatives.filter(id=>!id.startsWith('minecraft:'));select.append(...valid.map(id=>el('option',id,{value:id})));select.value=valid.includes(view.fuel?.selected)?view.fuel.selected:valid[0]||'';select.disabled=!valid.length;select.onchange=run(async()=>{(choices[selected]??={}).fuel={item:select.value};await choose(selected);});fuels.append(select,el('p','Alternativas vanilla conhecidas e itens importados com minecraft:fuel. A animação pode alternar o slot inferior.'));metadata.append(fuels);}
      if(view.brewingPaths?.length){const sequence=section('Sequência de poções',true);for(const [n,path]of view.brewingPaths.entries()){sequence.append(el('strong','Rota '+(n+1)));const steps=el('ol');for(const id of path){const recipe=state.recipes.find(r=>r.id===id);steps.append(el('li',recipe?`${recipe.ingredients[0]} + ${recipe.ingredients[1]} → ${recipe.results?.[0]||recipe.name}`:id));}sequence.append(steps);}sequence.append(el('p','Ordem derivada das receitas carregadas. Etapas ausentes nas fontes não são inventadas.'));metadata.append(sequence);}
    }
    async function compose(data,id,override){
      const p=override||options(id),layout=structuredClone(data.layout),doc=p.mode==='documentation',vanilla=p.mode==='vanilla';
      if(vanilla)return namedComposition(await classicComposition(data,p),data,p);
      const scaleValue=Math.min(8,Math.max(1,Number(p.scale)||2)),height=doc?Math.max(280,230+data.resolved.length*18):280;
      const result=document.createElement('canvas');result.width=480*scaleValue;result.height=height*scaleValue;const ctx=result.getContext('2d');ctx.scale(scaleValue,scaleValue);ctx.imageSmoothingEnabled=false;
      const panel=vanilla?await image(data.skin?.panel?.data):null,slotImage=vanilla?await image(data.skin?.slot?.data):null,arrowImage=vanilla?await image(data.skin?.arrow?.data):null;
      const clear=p.transparent||p.mode==='transparent';if(!clear){if(panel)nineSlice(ctx,panel,data.skin.panel.metadata,0,0,480,height);else{ctx.fillStyle=p.background||'#303030';ctx.fillRect(0,0,480,height);}}
      ctx.textBaseline='top';ctx.font='12px MinecraftSeven, sans-serif';ctx.fillStyle=panel?'#333333':'#eeeeee';
      const title=data.recipe.results[0]&&data.resolved[data.recipe.inputs.length]?.name||data.recipe.id;ctx.fillText(title,22,16,436);
      ctx.font='9px MinecraftSeven, sans-serif';ctx.fillStyle=panel?'#444444':'#bcbcbc';ctx.fillText(data.recipe.kind+(data.recipe.shapeless?' · sem ordem fixa':''),22,36);
      const images=await Promise.all(data.resolved.map(row=>image(row.icon.data)));
      const drawn=[];
      for(const [n,slot]of layout.slots.entries()){
        const positionKey=p.gridMode==='personal'?'personal_'+n:n,custom=p.positions?.[positionKey],delta=(Number(p.spacing)||0)-4;
        const x=custom?.x??slot.x+(slot.x<230?Math.round((slot.x-70)/40)*delta:0),y=custom?.y??slot.y+(slot.y<190?Math.round((slot.y-65)/40)*delta:0),s=Math.max(16,Math.min(64,Number(p.size)||36));
        drawn.push({x,y,size:s,n:positionKey});
        if(p.slots){if(slotImage)nineSlice(ctx,slotImage,data.skin.slot.metadata,x,y,s,s);else{ctx.fillStyle='#171717';ctx.fillRect(x,y,s,s);ctx.strokeStyle='#777777';ctx.strokeRect(x+.5,y+.5,s-1,s-1);ctx.strokeStyle='#080808';ctx.beginPath();ctx.moveTo(x+s,y);ctx.lineTo(x,y);ctx.lineTo(x,y+s);ctx.stroke();}}
        const row=slot.index===null?null:data.resolved[slot.index],img=slot.index===null?null:images[slot.index];drawn[drawn.length-1].name=row?.name||'';
        if(img){const ratio=Math.min((s-6)/img.width,(s-6)/img.height),w=Math.max(1,Math.round(img.width*ratio)),h=Math.max(1,Math.round(img.height*ratio));ctx.drawImage(img,Math.round(x+(s-w)/2),Math.round(y+(s-h)/2),w,h);}
        else if(row){ctx.fillStyle='#d8aa58';ctx.font='8px MinecraftSeven, sans-serif';ctx.fillText('?',x+s/2-3,y+s/2-4);}
        if(row?.ingredient.count>1){ctx.font='10px MinecraftSeven, sans-serif';ctx.textAlign='right';ctx.fillStyle='#000';ctx.fillText(String(row.ingredient.count),x+s-1,y+s-10);ctx.fillStyle='#fff';ctx.fillText(String(row.ingredient.count),x+s-2,y+s-11);ctx.textAlign='left';}
        if(p.labels&&slot.role!=='ingredient'){ctx.fillStyle=panel?'#333333':'#c8c8c8';ctx.font='8px MinecraftSeven, sans-serif';const role={input:'Entrada',reagent:'Reagente',result:'Resultado',template:'Molde',base:'Base',addition:'Material',fuel_illustration:'Combustível*',dynamic_result:'Resultado dinâmico'}[slot.role]||slot.role;ctx.fillText(role,x,y+s+5);}
      }
      if(arrowImage)ctx.drawImage(arrowImage,250,105,40,24);else{ctx.strokeStyle='#aaaaaa';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(250,115);ctx.lineTo(290,115);ctx.lineTo(280,105);ctx.moveTo(290,115);ctx.lineTo(280,125);ctx.stroke();}
      if(doc){ctx.font='9px MinecraftSeven, sans-serif';data.resolved.forEach((row,n)=>{ctx.fillStyle='#e5e5e5';ctx.fillText(`${row.ingredient.count} × ${row.name}`,22,220+n*18,436);});}
      if(p.labels){ctx.fillStyle=panel?'#444444':'#bdbdbd';ctx.font='8px MinecraftSeven, sans-serif';ctx.fillText(vanilla?(panel?'Assets vanilla · layout adaptado':'Assets vanilla ausentes · adicione a fonte de recursos'):'Visualização esquemática · confira os avisos de recursos',22,height-16);}
      return namedComposition({canvas:result,drawn,logicalWidth:480,logicalHeight:height},data,p);
    }
    function fitCanvas(){if(!canvas.logicalWidth)return;const available=Math.min((stage.clientWidth-48)/canvas.logicalWidth,(stage.clientHeight-48)/canvas.logicalHeight),fit=options().mode==='vanilla'?Math.max(.25,Math.min(4,available>=1?Math.floor(available):available)):Math.min(1,Math.max(.25,available));canvas.style.width=(canvas.logicalWidth*fit*Number(zoom.value)/100)+'px';canvas.style.height='auto';}
    async function render(){if(!view)return;const ticket=sequence,generation=++renderGeneration,p=structuredClone(options()),composed=await compose(view,selected,p);if(ticket!==sequence||generation!==renderGeneration||!dialog?.open)return;canvas.width=composed.canvas.width;canvas.height=composed.canvas.height;canvas.getContext('2d').drawImage(composed.canvas,0,0);canvas.drawn=composed.drawn;canvas.logicalWidth=composed.logicalWidth||480;canvas.logicalHeight=composed.logicalHeight||canvas.height/p.scale;fitCanvas();}
    function safeName(id){return id.replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,85)||'recipe';}
    function confirmExport(outputs,details={}){
      const preview=el('dialog',null,{class:'crafting-export-preview','aria-label':'Conferir exportação'}),title=el('h2','Prévia antes de salvar'),picture=el('img',null,{alt:'Arquivo final da exportação'}),info=el('p'),warnings=el('p',details.warning||'',{class:'crafting-warning'}),selector=el('select',null,{'aria-label':'Arquivo da prévia'});
      outputs.forEach((o,n)=>selector.append(el('option',o.id+' · '+o.extension,{value:n})));
      const show=()=>{const o=outputs[Number(selector.value)||0];save.disabled=true;picture.src=o.data;info.textContent=o.width+' × '+o.height+' px · '+(o.frames||1)+' quadro(s)'+(o.delayMs?' · '+o.delayMs+' ms por quadro · repetição contínua':'');};selector.onchange=show;
      const actions=el('div',null,{class:'crafting-actions'}),close=button('Voltar sem salvar',()=>preview.close()),save=button('Salvar arquivos',run(async()=>{
        const target=await call({action:'exportStart'});if(!target)return;save.disabled=true;const stamp=Date.now().toString(36);let count=0;
        try{for(const [n,o]of outputs.entries()){await call({action:'exportImage',token:target.token,name:safeName(o.id)+'-'+stamp+'-'+n+'.'+o.extension,id:o.id,data:o.data});count++;}await call({action:'exportFinish',token:target.token});setStatus('Exportação concluída · '+count+' arquivo(s) e índice salvos');preview.close();}
        catch(error){await call({action:'exportFinish',token:target.token}).catch(()=>{});throw error;}finally{save.disabled=false;}
      }));picture.onload=()=>{save.disabled=false;};actions.append(close,save);preview.append(title,selector,picture,info,warnings,actions);document.body.append(preview);preview.showModal();show();preview.addEventListener('close',()=>{picture.src='';outputs.length=0;preview.remove();});
    }
    async function exportRecipes(kind){stopPlayback();
      if(!view||exporting)return;let ids=kind==='single'?[selected]:filtered().map(r=>r.id);
      const batchStatic=kind==='images',batchMixed=kind==='auto';
      const animated=!batchStatic&&!batchMixed&&kind!=='sheet'&&(['gif','apng'].includes(format.value)||kind==='animation'||kind==='gif');
      if(kind==='animation'||kind==='gif')ids=animationScope.value==='current'?[selected]:animationScope.value==='tabs'?[...opened]:filtered().map(r=>r.id);
      if(!ids.length)return;if(ids.length>500)throw Error('Filtre até 500 receitas por exportação.');
      exporting=true;cancelExport=false;const outputs=[];let warning='';
      async function encodePlan(plan,id,appearance,animationFormat){
        let frames=[],part=0,maxWidth=0,maxHeight=0;
        async function flush(){
          if(!frames.length)return;
          const encodedFrames=frames.map(frame=>{if(frame.width===maxWidth&&frame.height===maxHeight)return frame.toDataURL('image/png');const padded=document.createElement('canvas');padded.width=maxWidth;padded.height=maxHeight;padded.getContext('2d').drawImage(frame,0,0);return padded.toDataURL('image/png');});
          const encoded=await call({action:'encodeAnimation',frames:encodedFrames,format:animationFormat,delayMs:Number(frameDelay.value)});
          outputs.push({...encoded,id:id+'_parte_'+(++part)});frames=[];maxWidth=maxHeight=0;
        }
        for(const [n,frame]of plan.frames.entries()){
          if(cancelExport)return;setStatus('Renderizando '+id+' · '+(n+1)+'/'+plan.frames.length+'…');
          const data=await call({action:'view',id:frame.id,locale:localeValue(),choices:{...(choices[frame.id]||{}),...frame.choices}});
          const output=await compose(data,frame.id,{...appearance,outputIndex:frame.outputIndex});
          if(frames.length&&(frames.length>=90||Math.max(maxWidth,output.canvas.width)*Math.max(maxHeight,output.canvas.height)*(frames.length+1)>32*1024*1024))await flush();
          frames.push(output.canvas);maxWidth=Math.max(maxWidth,output.canvas.width);maxHeight=Math.max(maxHeight,output.canvas.height);
        }
        await flush();if(part===1)outputs[outputs.length-1].id=id;

      }
      try{
        if(batchStatic||batchMixed){
          for(const [n,id]of ids.entries()){
            if(cancelExport)return;setStatus('Preparando receita '+(n+1)+'/'+ids.length+'…');
            const appearance=structuredClone(options(id));
            const plan=batchMixed?await call({action:'variations',ids:[id],includeTags:true,includeFuels:true,includeBrewingChain:true}):null;
            if(plan?.frames.length>1){
              await encodePlan(plan,id,appearance,'gif');
            }else{
              const data=await loadView(id),output=await compose(data,id,appearance);
              outputs.push({id,extension:'png',data:output.canvas.toDataURL('image/png'),width:output.canvas.width,height:output.canvas.height});
            }
          }
          warning=batchMixed?'Receitas com variações são GIFs; as demais são PNGs. GIF usa até 256 cores por quadro.':'Uma imagem PNG por receita. Os filtros da lista são respeitados.';
        }else if(animated){
          const plan=await call({action:'variations',ids,includeTags:includeTags.checked,includeFuels:includeFuels.checked,includeBrewingChain:includeBrewingChain.checked});
          warning=[plan.tagMode,...plan.warnings].join(' ');
          await encodePlan(plan,ids.length===1?ids[0]:'crafting_variations',structuredClone(options()),kind==='gif'?'gif':['gif','apng'].includes(format.value)?format.value:'gif');
        }else if(kind==='sheet'){
          if(ids.length>100)throw Error('A grade aceita até 100 receitas; refine o filtro.');const cols=Math.ceil(Math.sqrt(ids.length)),rows=Math.ceil(ids.length/cols),sheet=document.createElement('canvas');sheet.width=176*cols;sheet.height=83*rows;
          for(const [n,id]of ids.entries()){if(cancelExport)return;const data=await loadView(id),tile=await compose(data,id,{...options(id),mode:'vanilla',scale:1});sheet.getContext('2d').drawImage(tile.canvas,n%cols*176,Math.floor(n/cols)*83);setStatus('Montando grade '+(n+1)+'/'+ids.length+'…');}
          outputs.push({id:'crafting_overview',extension:'png',data:sheet.toDataURL('image/png'),width:sheet.width,height:sheet.height});
        }else{
          for(const [n,id]of ids.entries()){if(cancelExport)return;setStatus('Renderizando '+(n+1)+'/'+ids.length+'…');const data=await loadView(id),output=await compose(data,id),mime='image/'+format.value,dataUrl=output.canvas.toDataURL(mime);if(!dataUrl.startsWith('data:'+mime+';'))throw Error('Encoder indisponível: '+format.value);outputs.push({id,extension:format.value,data:dataUrl,width:output.canvas.width,height:output.canvas.height});}
        }
        if(cancelExport)return;setStatus('Prévia pronta. Nenhum arquivo foi salvo.');confirmExport(outputs,{warning:warning+' Animações grandes são divididas em partes para manter a resolução e todas as variações.'});
      }finally{exporting=false;}
    }
    async function open(){
      if(dialog?.open){dialog.focus();return dialog;}
      prefs=await call({action:'presets'});if(!prefs?.recipes)prefs={version:1,recipes:{}};
      dialog=el('dialog',null,{class:'crafting-studio','aria-label':'Crafting Preview Studio'});
      const header=el('header'),heading=el('div',null,{class:'crafting-heading'});activePack=el('small','Nenhum pacote importado');heading.append(el('h2','Crafting Preview Studio'),activePack);header.append(heading);
      const bar=el('div',null,{class:'crafting-actions'});bar.append(button('Importar addon',run(()=>importing({action:'import'}))),button('Importar pasta',run(()=>importing({action:'import',mode:'folder'}))),button('Fontes do projeto aberto',run(()=>importing({action:'project'}))),button('Cancelar importação',run(()=>call({action:'cancel'}))));
      const body=el('div',null,{class:'crafting-body'}),left=el('aside',null,{class:'crafting-library'}),middle=el('main',null,{class:'crafting-center'});inspector=el('aside',null,{class:'crafting-inspector','aria-label':'Inspector da receita'});
      search=el('input',null,{type:'search',placeholder:'Nome, ID, ingrediente ou resultado','aria-label':'Buscar receitas'});station=el('select',null,{'aria-label':'Filtrar estação'});locale=el('select',null,{'aria-label':'Idioma das receitas'});for(const l of ['pt_BR','en_US','es_ES'])locale.append(el('option',l,{value:l}));locale.value=prefs.ui?.locale||'pt_BR';
      list=el('div',null,{class:'crafting-recipes'});priority=el('div');const resources=section('Packs importados',true);resources.querySelector('summary').title='Behavior Packs e Resource Packs vinculados. Fontes mais abaixo têm prioridade.';resources.append(priority);
      const advanced=section('Filtros avançados');namespaceFilter=el('select',null,{'aria-label':'Filtrar namespace'});typeFilter=el('select',null,{'aria-label':'Filtrar tipo de receita'});sourceFilter=el('select',null,{'aria-label':'Filtrar origem'});advanced.append(namespaceFilter,typeFilter,sourceFilter);const localeField=el('label','Idioma das traduções');localeField.append(locale);left.append(el('h3','Receitas'),search,localeField,station,resources,advanced,list);
      for(const node of [namespaceFilter,typeFilter,sourceFilter])node.onchange=()=>{pageIndex=0;listRecipes();};
      list.onkeydown=event=>{if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;const rows=[...list.querySelectorAll('[data-recipe]')],index=rows.indexOf(document.activeElement),next=event.key==='Home'?0:event.key==='End'?rows.length-1:index+(event.key==='ArrowDown'?1:-1);rows[Math.max(0,Math.min(rows.length-1,next))]?.focus();event.preventDefault();};
      const controls=el('div',null,{class:'crafting-controls'});
      const field=(caption,node)=>{const label=el('label',caption);label.append(node);controls.append(label);};
      mode=el('select',null,{'aria-label':'Estilo da prévia'});for(const[v,t]of [['vanilla','Minecraft'],['card','Esquema'],['documentation','Ficha'],['transparent','Sem fundo']])mode.append(el('option',t,{value:v}));field('Estilo',mode);
      gridMode=el('select',null,{'aria-label':'Estação da receita'});field('Estação',gridMode);gridMode.onchange=commit;
      scale=el('select',null,{'aria-label':'Escala da imagem'});for(const v of [1,2,3,4,6,8])scale.append(el('option',v+'×',{value:String(v)}));field('Exportar',scale);
      format=el('select',null,{'aria-label':'Formato da imagem'});for(const v of ['png','webp','gif','apng'])format.append(el('option',v.toUpperCase(),{value:v}));field('Formato',format);
      animationScope=el('select',null,{'aria-label':'Receitas da animação'});for(const[v,t]of [['current','Receita atual'],['filtered','Receitas filtradas'],['tabs','Abas abertas']])animationScope.append(el('option',t,{value:v}));field('Animar',animationScope);
      includeTags=el('input',null,{type:'checkbox',checked:''});field('Variar tags',includeTags);frameDelay=el('input',null,{type:'number',min:50,max:10000,value:700,'aria-label':'Duração de cada quadro em milissegundos'});field('ms/quadro',frameDelay);
      fuelTypes=el('select',null,{'aria-label':'Mostrar combustíveis'});for(const[v,t]of [['both','Minecraft + addons'],['vanilla','Somente Minecraft'],['addon','Somente addons']])fuelTypes.append(el('option',t,{value:v}));fuelTypes.value=prefs.ui?.fuelTypes||'both';field('Tipos de combustível',fuelTypes);includeFuels=el('input',null,{type:'checkbox',checked:''});field('Variar combustíveis',includeFuels);fuelTypes.onchange=()=>{prefs.ui={...prefs.ui,fuelTypes:fuelTypes.value};void run(()=>call({action:'presets',value:prefs}))();if(selected)void run(choose)(selected);};includeBrewingChain=el('input',null,{type:'checkbox',checked:''});field('Sequência de poções',includeBrewingChain);

      zoom=el('input',null,{type:'range',min:50,max:250,value:100,'aria-label':'Zoom da prévia'});field('Zoom',zoom);
      transparent=el('input',null,{type:'checkbox'});field('Sem fundo',transparent);labels=el('input',null,{type:'checkbox'});field('Labels',labels);slots=el('input',null,{type:'checkbox'});field('Slots',slots);alwaysNames=el('input',null,{type:'checkbox','aria-label':'Sempre mostrar nomes'});field('Sempre mostrar nomes',alwaysNames);
      for(const node of [scale,transparent,labels,slots,alwaysNames])node.onchange=commit;mode.onchange=commit;zoom.oninput=fitCanvas;
      controls.append(button('Cor de fundo',()=>window.__openStudioPalette?.({title:'Fundo da receita',value:options().background,onApply:value=>{prefs.recipes[selected]={...currentPrefs(),background:value.hex||value.css};void run(render)();}})),button('Salvar preset',run(async()=>{if(!selected)return;prefs.recipes[selected]={...currentPrefs(),choices:choices[selected]||{}};await call({action:'presets',value:prefs});setStatus('Preset salvo. Será reutilizado ao importar novamente esta receita.');})));
      tabs=el('nav',null,{'aria-label':'Abas de receitas',class:'crafting-tabs'});stage=el('div',null,{class:'crafting-stage'});canvas=el('canvas',null,{'aria-label':'Prévia da receita'});canvas.width=960;canvas.height=560;stage.append(canvas);const tooltip=el('div',null,{class:'crafting-item-tooltip',role:'tooltip'});tooltip.hidden=true;dialog.append(tooltip);const showNames=el('input',null,{type:'checkbox','aria-label':'Nomes ao passar o mouse'});showNames.checked=prefs.ui?.itemTooltips!==false;showNames.onchange=()=>{tooltip.hidden=true;prefs.ui={...prefs.ui,itemTooltips:showNames.checked};void run(()=>call({action:'presets',value:prefs}))();};field('Nomes ao passar o mouse',showNames);
      const appearance=section('Aparência'),exportSettings=section('Exportação'),display=menu('Exibir'),composition=menu('Receita');
      const moveField=(node,parent)=>parent.append(node.closest('label'));
      for(const node of [transparent,labels,slots,showNames,alwaysNames])moveField(node,display);
      for(const node of [gridMode])moveField(node,composition);
      for(const node of [scale,format,animationScope,includeTags,frameDelay,fuelTypes,includeFuels,includeBrewingChain])moveField(node,exportSettings);
      for(const node of [...controls.querySelectorAll('button')])appearance.append(node);
      controls.append(button('Ajustar',()=>{zoom.value=100;fitCanvas();}),button('1:1',()=>{zoom.value=100;if(canvas.logicalWidth)canvas.style.width=canvas.logicalWidth+'px';}),display,composition);
      playButton=button('Reproduzir variações',run(playVariations));playButton.setAttribute('aria-pressed','false');composition.append(playButton);
      metadata=el('div',null,{class:'crafting-metadata'});inspector.append(el('h3','Inspector'),metadata,appearance,exportSettings);middle.append(tabs,controls,stage);
      stage.addEventListener('wheel',event=>{if(!event.ctrlKey&&!event.metaKey)return;event.preventDefault();zoom.value=Math.max(50,Math.min(250,Number(zoom.value)+(event.deltaY<0?10:-10)));fitCanvas();},{passive:false});
      resizeObserver=new ResizeObserver(()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{if(canvas.logicalWidth&&dialog?.open)fitCanvas();});});resizeObserver.observe(stage);
      // Read-only canvas: only middle-button pan. Recipe slots cannot move.
      canvas.onpointerdown=event=>{if(event.button!==1)return;pan={x:event.clientX,y:event.clientY,left:stage.scrollLeft,top:stage.scrollTop};canvas.setPointerCapture(event.pointerId);event.preventDefault();};
      canvas.onpointermove=event=>{if(pan){tooltip.hidden=true;stage.scrollLeft=pan.left-(event.clientX-pan.x);stage.scrollTop=pan.top-(event.clientY-pan.y);return;}const bounds=canvas.getBoundingClientRect(),x=(event.clientX-bounds.left)*canvas.logicalWidth/bounds.width,y=(event.clientY-bounds.top)*canvas.logicalHeight/bounds.height,hit=showNames.checked&&canvas.drawn?.find(s=>s.name&&x>=s.x&&y>=s.y&&x<s.x+s.size&&y<s.y+s.size);tooltip.hidden=!hit;if(hit){tooltip.textContent=hit.name;tooltip.style.left=Math.max(8,Math.min(innerWidth-tooltip.offsetWidth-8,event.clientX+14))+'px';tooltip.style.top=Math.max(8,Math.min(innerHeight-tooltip.offsetHeight-8,event.clientY-36))+'px';}};canvas.onpointerleave=()=>{tooltip.hidden=true;};
      canvas.onpointerup=canvas.onpointercancel=()=>{pan=null;};
      search.oninput=()=>{pageIndex=0;listRecipes();};station.onchange=()=>{pageIndex=0;listRecipes();};locale.onchange=run(async()=>{prefs.ui={...prefs.ui,locale:locale.value};await call({action:'presets',value:prefs});await catalog();});
      errors=el('details',null,{class:'crafting-diagnostics'});status=el('p','Importe um addon ou use as fontes abertas no editor.',{role:'status','aria-live':'polite'});
      const exports=el('footer',null,{class:'crafting-actions'});exports.append(button('Uma imagem de cada receita',run(()=>exportRecipes('images'))),button('Exportar tudo · PNG + GIF',run(()=>exportRecipes('auto'))),button('Exportar GIF animado',run(()=>exportRecipes('gif'))),button('Animar variações',run(()=>exportRecipes('animation'))),button('Exportar imagem',run(()=>exportRecipes('single'))),button('Exportar filtradas',run(()=>exportRecipes('batch'))),button('Grade / spritesheet PNG',run(()=>exportRecipes('sheet'))),button('Exportar presets JSON',run(()=>call({action:'exportPresets',value:prefs}))),button('Importar presets JSON',run(async()=>{const next=await call({action:'openPresets'});if(next){prefs=next;await call({action:'presets',value:prefs});if(selected)await choose(selected);}})),button('Cancelar exportação',()=>{cancelExport=true;}));
      const extra=menu('Mais opções'),exportMenu=menu('Exportar');exportMenu.classList.add('crafting-export-menu');
      const importButtons=[...bar.children];bar.replaceChildren(...importButtons.slice(0,2));extra.append(...importButtons.slice(2));
      extra.append(button('Atualizar fontes',run(()=>importing({action:'restore'}))));bar.append(button('Gerador de receitas',run(()=>window.__openRecipeGenerator({call,compose:classicComposition}))));
      for(const b of [...exports.children]){if(/presets JSON/.test(b.textContent))extra.append(b);else exportMenu.append(b);}
      bar.append(extra,exportMenu,button('Fechar',()=>dialog.close()));header.append(bar);
      for(const node of [extra,exportMenu,display,composition])node.addEventListener('click',event=>{if(event.target.closest('button'))node.open=false;});
      dialog.addEventListener('click',event=>{for(const node of dialog.querySelectorAll('.crafting-menu[open]'))if(!node.contains(event.target))node.open=false;});
      dialog.addEventListener('keydown',event=>{if(event.key==='Escape'){const menus=[...dialog.querySelectorAll('.crafting-menu[open]')];if(menus.length){event.preventDefault();menus.forEach(n=>n.open=false);}}});
      const toggle=(panel,name)=>{const b=button(name,()=>{panel.hidden=!panel.hidden;body.classList.toggle(panel===left?'crafting-hide-library':'crafting-hide-inspector',panel.hidden);b.setAttribute('aria-pressed',String(!panel.hidden));void run(render)();});b.setAttribute('aria-pressed','true');display.append(b);};toggle(left,'Explorer');toggle(inspector,'Inspector');
      for(const node of [extra,exportMenu,display,composition]){const content=el('div',null,{class:'crafting-menu-content'});content.append(...[...node.children].slice(1));node.append(content);}
      const splitter=(panel,side)=>{const grip=el('div',null,{class:'crafting-splitter',role:'separator',tabindex:'0','aria-label':'Largura do '+(side==='left'?'Explorer':'Inspector'),'aria-orientation':'vertical','aria-valuemin':'170','aria-valuemax':'420','aria-valuenow':side==='left'?'230':'270'});const resize=value=>{const width=Math.max(170,Math.min(420,value));body.style.setProperty(side==='left'?'--crafting-left':'--crafting-right',width+'px');grip.setAttribute('aria-valuenow',String(width));};grip.onpointerdown=event=>{const start=event.clientX,width=panel.getBoundingClientRect().width;grip.setPointerCapture(event.pointerId);grip.onpointermove=e=>resize(width+(e.clientX-start)*(side==='left'?1:-1));};grip.onpointerup=grip.onpointercancel=()=>{grip.onpointermove=null;void run(render)();};grip.onkeydown=event=>{if(['ArrowLeft','ArrowRight'].includes(event.key)){resize(panel.getBoundingClientRect().width+(event.key==='ArrowRight'?16:-16)*(side==='left'?1:-1));event.preventDefault();void run(render)();}};return grip;};
      body.append(left,splitter(left,'left'),middle,splitter(inspector,'right'),inspector);const footer=el('footer');footer.append(status,errors);dialog.append(header,body,footer);document.body.append(dialog);dialog.showModal();
      dialog.addEventListener('close',()=>{stopPlayback();resizeObserver?.disconnect();cancelAnimationFrame(resizeFrame);cancelExport=true;clearTimeout(pollTimer);++sequence;++listGeneration;iconObserver?.disconnect();iconQueue=[];recipeIcons.clear();dialog.remove();dialog=null;imageCache.clear();});await catalog();const phase=(await call({action:'status'})).phase;if(phase==='importing')await poll();else if(phase==='idle'&&state.roots.length)await importing({action:'restore'});dialog.dataset.ready='true';return dialog;
    }
    window.__openCraftingStudio=()=>run(open)();
    const target=document.querySelector('#studio-menu-tools [role="menu"]')||document.querySelector('.commands');
    if(target&&!document.getElementById('crafting-studio-open')){const b=button('Crafting Preview Studio',()=>{const menu=b.closest('details');if(menu)menu.open=false;void run(open)();});b.id='crafting-studio-open';b.setAttribute('role','menuitem');target.append(b);}
  };
})();
