(() => {
  const equal=(a,b)=>a.length===b.length&&a.every((part,i)=>part===b[i]);
  const key=path=>JSON.stringify(path);
  function locate(tree,path){
    let node=tree;
    for(const part of path){
      if(node?.type==='object')node=node.children?.find(member=>member.children?.[0]?.value===part)?.children?.[1];
      else if(node?.type==='array'&&Number.isInteger(part))node=node.children?.[part];
      else return null;
    }
    return node;
  }
  // Only commas outside comments delimit siblings; authored member text is never serialized.
  function comma(text,start,end){
    for(let i=start;i<end;i++){
      if(text[i]==='/'&&text[i+1]==='/'){while(i<end&&text[i]!=='\n')i++;}
      else if(text[i]==='/'&&text[i+1]==='*'){i+=2;while(i<end&&!(text[i]==='*'&&text[i+1]==='/'))i++;i++;}
      else if(text[i]===',')return i;
      else if(!/\s/.test(text[i]))throw Error('Separador não reconhecido. O arquivo foi preservado.');
    }
    return -1;
  }
  function reorderAt(document,path,next){
    if(document.readOnly)throw Error('Este arquivo é somente leitura. Abra uma cópia de trabalho.');
    if(!document.valid)throw Error('Corrija o JSON antes de reorganizar.');
    if(!path.length||!Number.isInteger(next))throw Error('Selecione uma definição ou propriedade.');
    const parent=locate(document.tree,path.slice(0,-1));
    if(!parent||!['object','array'].includes(parent.type))throw Error('Estrutura indisponível.');
    const members=parent.children||[];
    const names=parent.type==='object'?members.map(member=>member.children[0].value):members.map((_,i)=>i);
    if(new Set(names).size!==names.length)throw Error('Há chaves duplicadas neste grupo. Resolva-as antes de reorganizar.');
    const index=names.indexOf(path.at(-1));
    if(index<0)throw Error('Elemento não encontrado.');
    if(next<0||next>=members.length)return {text:document.text,path};
    const text=document.text,close=parent.offset+parent.length-1,chunks=[];
    let start=parent.offset+1;
    for(let i=0;i<members.length;i++){
      const member=members[i],end=member.offset+member.length;
      const separator=comma(text,end,i+1<members.length?members[i+1].offset:close);
      const stop=separator<0?end:separator;
      chunks.push(text.slice(start,stop));
      start=separator<0?end:separator+1;
    }
    const [moved]=chunks.splice(index,1);chunks.splice(next,0,moved);
    const trailing=comma(text,members.at(-1).offset+members.at(-1).length,close)>=0;
    const replacement=chunks.join(',')+(trailing?',':'')+text.slice(start,close);
    return {text:text.slice(0,parent.offset+1)+replacement+text.slice(close),path:[...path.slice(0,-1),parent.type==='array'?next:path.at(-1)]};
  }
  function reorder(document,path,direction){
    if(![1,-1].includes(direction))throw Error('Direção de reorganização inválida.');
    const parent=locate(document.tree,path.slice(0,-1));
    const index=parent?.type==='object'?parent.children.findIndex(member=>member.children[0].value===path.at(-1)):path.at(-1);
    return reorderAt(document,path,index+direction);
  }
  function drop(document,source,destination,placement='before'){
    if(!['before','after'].includes(placement)||!equal(source.slice(0,-1),destination.slice(0,-1)))throw Error('Arraste entre itens do mesmo grupo. Para mudar um controle de pai, use a hierarquia de controles.');
    const parent=locate(document.tree,source.slice(0,-1));
    const names=parent?.type==='object'?parent.children.map(member=>member.children[0].value):parent?.children?.map((_,i)=>i);
    const from=names?.indexOf(source.at(-1)),target=names?.indexOf(destination.at(-1));
    if(from===undefined||from<0||target===undefined||target<0)throw Error('Origem ou destino não encontrado.');
    if(equal(source,destination))return reorderAt(document,source,from);
    let at=target+(placement==='after'?1:0);if(from<at)at--;
    return reorderAt(document,source,at);
  }
  globalThis.__bedrockCodeStructure={locate,reorder,drop};
  if(typeof window==='undefined')return;
  function hierarchyGuides(){
    const tree=document.getElementById('tree');if(!tree||tree.dataset.codeGuides)return;tree.dataset.codeGuides='true';
    const draw=()=>{const rows=[...tree.querySelectorAll('.node-row[data-depth]')];for(let i=0;i<rows.length;i++){
      const row=rows[i],depth=Math.min(100,Number(row.dataset.depth)||0);if(!depth||row.querySelector('.studio-hierarchy-guides'))continue;
      row.style.position='relative';const guides=document.createElement('span');guides.className='studio-hierarchy-guides';guides.ariaHidden='true';guides.style.cssText='position:absolute;inset:0 auto 0 0;pointer-events:none;width:'+depth*12+'px;opacity:.6';
      for(let level=0;level<depth;level++){const line=document.createElement('span');const last=level===depth-1&&(i===rows.length-1||Number(rows[i+1].dataset.depth)<depth);line.style.cssText='position:absolute;left:'+(level*12+6)+'px;top:0;height:'+(last?'50%':'100%')+';border-left:1px solid var(--muted,#92a299)';guides.append(line);}
      const branch=document.createElement('span');branch.style.cssText='position:absolute;left:'+(depth*12-6)+'px;right:0;top:50%;border-top:1px solid var(--muted,#92a299)';guides.append(branch);row.prepend(guides);
    }};
    new MutationObserver(records=>{if(records.some(record=>[...record.addedNodes].some(node=>node.nodeType===1&&(node.matches('.node-row')||node.querySelector('.node-row')))))draw();}).observe(tree,{childList:true,subtree:true});draw();
  }
  window.__installCodeStructure=host=>{
    hierarchyGuides();
    const toolbar=document.querySelector('.tree-tools');
    if(!toolbar||document.getElementById('studio-code-structure'))return;
    const button=document.createElement('button');button.id='studio-code-structure';button.textContent='Estrutura do arquivo';button.title='Organizar todas as definições e propriedades do JSON';toolbar.append(button);
    button.onclick=()=>{
      if(document.getElementById('studio-code-structure-dialog'))return;
      const dialog=document.createElement('dialog');dialog.id='studio-code-structure-dialog';dialog.ariaLabel='Estrutura completa do arquivo';dialog.style.cssText='width:min(900px,94vw);max-width:94vw;height:min(780px,88vh);padding:18px;';
      const title=document.createElement('h2');title.textContent='Estrutura completa do arquivo';
      const description=document.createElement('p');description.textContent='Arraste pela alça ⠿ para reorganizar itens do mesmo grupo. A linha indica onde soltar. As setas ↑ e ↓ também mudam a ordem. A ordem em listas pode mudar o resultado da interface.';
      const search=document.createElement('input');search.type='search';search.placeholder='Buscar nome ou caminho…';search.ariaLabel='Buscar na estrutura';search.style.cssText='width:100%;margin-bottom:10px';
      const list=document.createElement('div');list.setAttribute('role','tree');list.ariaLabel='Código completo';list.style.cssText='height:calc(100% - 235px);min-height:150px;overflow:auto;border:1px solid var(--line,#596168)';
      const status=document.createElement('p');status.setAttribute('role','status');status.style.cssText='min-height:2.5em;margin:8px 0';
      const footer=document.createElement('div');footer.style.cssText='display:flex;gap:8px;flex-wrap:wrap';
      const expanded=new Set(['[]']);let selected=null,known=host.getDocument(),timer,dragged=null;
      const fail=error=>status.textContent=error.message;
      const apply=(path,direction)=>{try{const doc=host.getDocument();if(doc!==known)throw Error('O arquivo ativo mudou. Feche e abra a estrutura novamente.');const plan=reorder(doc,path,direction);if(plan.text===doc.text)return;doc.setText(plan.text);selected=plan.path;host.render();draw();status.textContent='Ordem atualizada. Você pode desfazer a alteração.';}catch(error){fail(error);}};
      const clearDrop=()=>{for(const row of list.querySelectorAll('[data-drop-position]')){delete row.dataset.dropPosition;row.style.boxShadow='';}};
      const cancelDrag=()=>{dragged=null;clearDrop();};
      list.addEventListener('dragover',event=>{if(!dragged)return;clearDrop();const row=event.target.closest('[data-code-path]');if(!row)return;const destination=JSON.parse(row.dataset.codePath);if(!equal(dragged.slice(0,-1),destination.slice(0,-1))){event.dataTransfer.dropEffect='none';return;}event.preventDefault();const box=row.getBoundingClientRect(),placement=event.clientY<box.y+box.height/2?'before':'after';row.dataset.dropPosition=placement;row.style.boxShadow='inset 0 '+(placement==='before'?'2px':'-2px')+' var(--accent,#80bd56)';event.dataTransfer.dropEffect='move';});
      list.addEventListener('drop',event=>{if(!dragged)return;event.preventDefault();const row=event.target.closest('[data-code-path]'),source=dragged,placement=row?.dataset.dropPosition;cancelDrag();if(!row||!placement)return;try{if(host.getDocument()!==known)throw Error('O arquivo ativo mudou. Feche e abra a estrutura novamente.');const plan=drop(known,source,JSON.parse(row.dataset.codePath),placement);if(plan.text===known.text)return;known.setText(plan.text);selected=plan.path;host.render();draw();status.textContent='Item movido. Desfazer restaura o movimento inteiro.';}catch(error){fail(error);}});
      list.addEventListener('dragend',cancelDrag);
      const action=(label,run)=>{const el=document.createElement('button');el.textContent=label;el.onclick=run;footer.append(el);return el;};
      const undo=action('Desfazer',()=>{known.undo();host.render();draw();});
      const redo=action('Refazer',()=>{known.redo();host.render();draw();});
      action('Fechar',()=>dialog.close());
      function draw(){
        list.replaceChildren();undo.disabled=known.readOnly||!known.undoStack?.length;redo.disabled=known.readOnly||!known.redoStack?.length;
        if(!known.valid){status.textContent='Corrija os erros do JSON para organizar este arquivo.';return;}
        const query=search.value.trim().toLocaleLowerCase(),fragment=document.createDocumentFragment();let shown=0,limited=false;
        function visit(parent,path,depth){
          const children=parent?.children||[],object=parent?.type==='object';
          if(!object&&parent?.type!=='array')return;
          for(let i=0;i<children.length;i++){
            if(shown>=1000){limited=true;return;}
            const member=children[i],name=object?member.children[0].value:i,node=object?member.children[1]:member,next=[...path,name];
            const container=['object','array'].includes(node?.type),matches=!query||next.join(' / ').toLocaleLowerCase().includes(query);
            if(matches){
              shown++;const row=document.createElement('div');row.setAttribute('role','treeitem');row.setAttribute('aria-level',String(depth+1));row.dataset.codePath=key(next);row.style.cssText='display:flex;align-items:center;gap:6px;min-height:32px;border-bottom:1px solid #59616833;padding-right:6px;padding-left:'+Math.min(depth*16,240)+'px';
              if(selected&&equal(selected,next))row.style.background='var(--surface,#343d40)';
              const handle=document.createElement('span');handle.textContent='⠿';handle.draggable=!known.readOnly;handle.ariaLabel='Arrastar '+name;handle.title='Arraste para mudar a ordem';handle.style.cssText='cursor:grab;padding:4px;user-select:none';handle.addEventListener('dragstart',event=>{dragged=next;event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',String(name));});row.append(handle);
              const fold=document.createElement('button');fold.textContent=container?(expanded.has(key(next))?'▾':'▸'):'·';fold.disabled=!container;fold.ariaLabel=(expanded.has(key(next))?'Recolher ':'Expandir ')+name;fold.style.cssText='padding:2px 6px;width:25px';
              if(container){row.setAttribute('aria-expanded',String(expanded.has(key(next))||!!query));fold.onclick=()=>{const k=key(next);expanded.has(k)?expanded.delete(k):expanded.add(k);draw();};}
              const label=document.createElement('span'),preview=String(node?.value??'null');label.textContent=String(name)+(container?' · '+(node.type==='array'?'lista':'objeto'):' · '+preview.slice(0,160)+(preview.length>160?'…':''));label.title=next.join(' / ');label.style.cssText='flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';row.append(fold,label);
              for(const [delta,symbol,verb] of [[-1,'↑','Subir'],[1,'↓','Descer']]){const move=document.createElement('button');move.textContent=symbol;move.ariaLabel=verb+' '+name;move.disabled=known.readOnly||(delta<0?i===0:i===children.length-1);move.onclick=()=>apply(next,delta);move.style.padding='2px 8px';row.append(move);}
              fragment.append(row);
            }
            if(container&&(query||expanded.has(key(next))))visit(node,next,depth+1);
          }
        }
        visit(known.tree,[],0);list.append(fragment);status.textContent=limited?'Mostrando até 1.000 entradas. Use a busca para localizar outras partes.':shown+' entradas exibidas. Alterações participam do histórico de desfazer.';
      }
      search.oninput=()=>{clearTimeout(timer);timer=setTimeout(draw,120);};
      dialog.addEventListener('keydown',event=>{if(event.key==='Escape')cancelDrag();if(event.target===search)return;const k=event.key.toLowerCase();if((event.ctrlKey||event.metaKey)&&['z','y'].includes(k)){event.preventDefault();event.stopPropagation();k==='y'||event.shiftKey?redo.click():undo.click();}});
      dialog.addEventListener('close',()=>{clearTimeout(timer);dialog.remove();button.focus();},{once:true});
      dialog.append(title,description,search,list,status,footer);document.body.append(dialog);draw();dialog.showModal();search.focus();
    };
  };
})();
