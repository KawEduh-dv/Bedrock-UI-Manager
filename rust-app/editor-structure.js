(() => {
 const get=(data,path)=>path.reduce((value,key)=>value?.[key],data);
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const prefix=(a,b)=>a.length<=b.length&&a.every((v,i)=>v===b[i]);
 const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
 const put=(data,path,value)=>{if(!path.length)return value;const [head,...tail]=path,copy=Array.isArray(data)?[...data]:{...data};copy[head]=put(data?.[head],tail,value);return copy;};
 const baseName=name=>String(name).split('@')[0];
 function planMove(data,source,destination,placement='inside'){
  if(!Array.isArray(source)||!Array.isArray(destination)||!['before','inside','after'].includes(placement))throw Error('Destino de reorganização inválido.');
  if(source.length<3||source.at(-3)!=='controls'||!Number.isInteger(source.at(-2)))throw Error('Arraste um controle declarado dentro de uma lista de filhos.');
  if(prefix(source,destination))throw Error('Um controle não pode ser colocado dentro de si mesmo ou de um descendente.');
  const from=source.slice(0,-2),index=source.at(-2),name=source.at(-1),original=get(data,from),entry=original?.[index];
  if(!Array.isArray(original)||!object(entry)||!Object.hasOwn(entry,name)||Object.keys(entry).length!==1)throw Error('A origem precisa ser um controle declarado e único.');
  const target=get(data,destination);if(!object(target))throw Error('O destino não está declarado neste arquivo. Edite sua origem antes de mover.');
  if(placement==='inside'&&(target.type==='factory'||target.collection_name&&target.type==='grid'))throw Error('Use o template ou os dados da coleção para organizar controles gerados.');
  const to=placement==='inside'?[...destination,'controls']:destination.slice(0,-2);
  if(placement!=='inside'&&(destination.at(-3)!=='controls'||!Number.isInteger(destination.at(-2))))throw Error('Escolha um controle filho para inserir antes ou depois.');
  const existing=get(data,to);if(existing!==undefined&&!Array.isArray(existing))throw Error('A lista de destino é dinâmica e não será convertida em uma lista estática.');
  const list=existing||[];if(!same(from,to)&&list.some(row=>object(row)&&Object.keys(row).some(key=>baseName(key)===baseName(name))))throw Error('O destino já contém um controle com esse nome. Renomeie antes de mover.');
  let at=placement==='inside'?list.length:destination.at(-2)+(placement==='after'?1:0);
  if(same(from,to)){const moved=[...original];moved.splice(index,1);if(index<at)at--;moved.splice(at,0,entry);if(moved.every((row,i)=>row===original[i]))return{patches:[],path:source};return{patches:[{path:from,value:moved}],path:[...from,at,name]};}
  const removed=[...original];removed.splice(index,1);let draft=put(data,from,removed),adjusted=[...to];
  if(prefix(from,adjusted)&&typeof adjusted[from.length]==='number'&&adjusted[from.length]>index)adjusted[from.length]--;
  const inserted=[...(get(draft,adjusted)||[])];inserted.splice(at,0,entry);draft=put(draft,adjusted,inserted);
  let patches;if(!prefix(from,to)&&!prefix(to,from))patches=[{path:from,value:removed},{path:to,value:inserted}];else{let length=0;while(length<from.length&&length<to.length&&from[length]===to[length])length++;const common=from.slice(0,length);patches=[{path:common,value:get(draft,common)}];}
  return{patches,path:[...adjusted,at,name]};
 }
 function planInherited(document,node,properties,options){
  if(options||document.readOnly||node.editable||!node.path||node.path.some(part=>part==='$factory'||part==='$preview')||Object.hasOwn(properties,'controls')||Object.hasOwn(properties,'modifications'))return null;
  if(!object(document.data?.[node.path[0]]))return null;
  const names=node.path.filter(part=>typeof part==='string'&&part!=='controls').map(baseName);if(names.length<2||names.some(name=>!name||name.includes('/')))return null;
  for(let current=node;current?.parent?.key;current=current.parent)if((current.parent.kids||[]).filter(child=>baseName(child.name)===baseName(current.name)).length>1)return null;
  const identity=names.join('/'),existing=Object.keys(document.data).find(key=>key.includes('/')&&key.split('/').map(baseName).join('/')===identity),key=existing||identity;
  return Object.entries(properties).filter(([property,value])=>value!==undefined||Object.hasOwn(document.data[key]||{},property)).map(([property,value])=>({path:[key,property],value}));
 }
 const api={get,planMove,planInherited};globalThis.__bedrockStructure=api;
 if(typeof window==='undefined')return;
 window.__installEditorStructure=host=>{
  const tree=document.getElementById('tree');if(!tree||tree.dataset.structureTools)return;tree.dataset.structureTools='true';tree.setAttribute('role','tree');tree.setAttribute('aria-label','Hierarquia de controles');
  let dragged=null;
  const rowAt=event=>event.target.closest?.('.node-row[data-path]');
  const clear=()=>{for(const row of tree.querySelectorAll('[data-drop-position]'))delete row.dataset.dropPosition;};
  const position=(event,row)=>{const box=row.getBoundingClientRect(),fraction=(event.clientY-box.y)/box.height;return fraction<.25?'before':fraction>.75?'after':row.dataset.container==='true'?'inside':fraction<.5?'before':'after';};
  const markRows=()=>{for(const row of tree.querySelectorAll('.node-row[data-path]')){let path;try{path=JSON.parse(row.dataset.path);}catch{continue;}const depth=Number(row.dataset.depth)||0;row.style.setProperty('--tree-depth',String(depth));row.setAttribute('role','treeitem');row.setAttribute('aria-level',String(depth+1));row.setAttribute('aria-selected',String(row.classList.contains('active')));row.draggable=path.length>1;row.title='Arraste para reorganizar. Parte superior: antes; centro de um contêiner: dentro; parte inferior: depois.';}};
  const observer=new MutationObserver(records=>{if(records.some(record=>record.addedNodes.length))markRows();});observer.observe(tree,{childList:true,subtree:true});markRows();
  tree.addEventListener('dragstart',event=>{const row=rowAt(event);if(!row||!row.draggable)return;event.stopImmediatePropagation();dragged=JSON.parse(row.dataset.path);event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('application/x-bedrock-control',JSON.stringify(dragged));event.dataTransfer.setData('text/plain',row.querySelector('.select-node')?.textContent||'Controle');row.classList.add('structure-dragging');},true);
  tree.addEventListener('dragover',event=>{if(!dragged)return;const row=rowAt(event);if(!row)return;event.preventDefault();event.stopImmediatePropagation();clear();row.dataset.dropPosition=position(event,row);event.dataTransfer.dropEffect='move';},true);
  tree.addEventListener('drop',event=>{if(!dragged)return;event.preventDefault();event.stopImmediatePropagation();const row=rowAt(event),source=dragged;dragged=null;clear();if(!row)return;try{const doc=host.getDocument();if(doc.readOnly)throw Error('Este arquivo é somente leitura. Abra uma cópia de trabalho.');const plan=planMove(doc.data,source,JSON.parse(row.dataset.path),position(event,row));if(!plan.patches.length)return;doc.editMany(plan.patches);host.render();const next=host.getScene().items.find(node=>same(node.path,plan.path));if(next)host.selectItem(next);}catch(error){host.toastArea?.show?.(error.message);if(!host.toastArea?.show)alert(error.message);}},true);
  tree.addEventListener('dragend',()=>{dragged=null;clear();for(const row of tree.querySelectorAll('.structure-dragging'))row.classList.remove('structure-dragging');},true);
 };
})();
