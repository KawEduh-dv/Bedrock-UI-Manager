(() => {
  if(typeof window==='undefined')return;
  window.__installTextureWorkflow=host=>{
    const browser=host.textureBrowser;if(!browser||browser.__studioCollections)return;browser.__studioCollections=true;
    let importedSource=null,pendingImport=false;
    if(typeof browser.host?.importSource==='function'){
      const importSource=browser.host.importSource;
      browser.host.importSource=async function(...args){const folder=await importSource.apply(this,args);if(folder){importedSource=folder.id||folder.root;pendingImport=true;}return folder;};
    }
    const original=browser.open;
    browser.open=function(...args){
      const result=original.apply(this,args);
      const dialog=result instanceof HTMLDialogElement?result:document.querySelector('dialog.texture-browser[open]');
      if(!dialog||dialog.dataset.collections)return result;dialog.dataset.collections='true';
      const source=dialog.querySelector('select[aria-label="Fonte das texturas"]'),filters=dialog.querySelector('.texture-filters');
      if(!source||!filters)return result;
      const assets=host.assets,sourceId=role=>[...assets.sources].find(([,row])=>row.role===role)?.[0];
      if (host.textureEditor?.localImageImport) {
        const single = document.createElement('button');
        single.type = 'button';
        single.textContent = 'Abrir imagem';
        single.onclick = host.textureEditor.localImageImport;
        filters.prepend(single);
      }
      const project=assets.project&&[...source.options].some(option=>option.value===assets.project)?assets.project:sourceId('project')||sourceId('archive');
      const extra=importedSource&&assets.sources.has(importedSource)?importedSource:[...assets.sources].filter(([,row])=>row.role==='extra').at(-1)?.[0];
      const choices=[['project','Do projeto',project],['extra','Importadas',extra],['recent','Recentes','recent'],['favorite','Favoritas','favorite'],['vanilla','Vanilla',sourceId('vanilla')],['all','Todas','']];
      const nav=document.createElement('nav');nav.ariaLabel='Coleções de texturas';nav.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin:10px 0';
      const buttons=[];
      const sync=()=>{for(const [button,value]of buttons)button.setAttribute('aria-pressed',String(source.value===value));};
      for(const [kind,label,value]of choices){
        const button=document.createElement('button');button.type='button';button.textContent=label;button.disabled=value===undefined;
        button.onclick=()=>{source.value=value;source.dispatchEvent(new Event('input',{bubbles:true}));try{localStorage.setItem('bedrock-texture-collection',kind);}catch{}sync();};nav.append(button);buttons.push([button,value]);
      }
      filters.before(nav);source.addEventListener('input',sync);
      const prefix=filters.querySelector('input[aria-label="Prefixo da pasta importada"]');
      const importFolder=[...filters.querySelectorAll('button')].find(button=>button.textContent.includes('Importar pasta e subpastas'));
      if(prefix&&importFolder){
        const options=document.createElement('details'),caption=document.createElement('summary'),panel=document.createElement('div'),prefixLabel=document.createElement('label');
        caption.textContent='Importar pasta';options.style.cssText='position:relative;align-self:center';caption.style.cssText='cursor:pointer;padding:7px 10px;border:1px solid var(--line,#596168);white-space:nowrap';
        panel.style.cssText='position:absolute;top:100%;right:0;z-index:20;width:290px;padding:12px;background:var(--panel,#242c2e);border:1px solid var(--line,#596168);box-shadow:0 4px 16px #0008';
        prefixLabel.textContent='Prefixo das texturas';prefix.style.cssText='display:block;width:100%;margin:6px 0 10px';prefixLabel.append(prefix);panel.append(prefixLabel,importFolder);options.append(caption,panel);filters.append(options);
        const place=()=>{if(!options.open)return;const box=caption.getBoundingClientRect();panel.style.position='fixed';panel.style.right='auto';panel.style.left=Math.max(12,Math.min(box.left,innerWidth-314))+'px';panel.style.top=Math.min(box.bottom+4,innerHeight-panel.offsetHeight-12)+'px';};
        options.addEventListener('toggle',place);dialog.addEventListener('scroll',place);window.addEventListener('resize',place);dialog.addEventListener('close',()=>window.removeEventListener('resize',place),{once:true});
      }
      for(const [name,label]of [['Abrir imagem para editar','Abrir imagem'],['Nova textura','Nova textura']]){
        const action=filters.querySelector('button[aria-label="'+name+'"]');if(action){const icon=action.querySelector('svg');action.replaceChildren(...(icon?[icon]:[]),document.createTextNode(label));}
      }
      let preferred;try{preferred=localStorage.getItem('bedrock-texture-collection');}catch{}
      if(pendingImport&&extra&&[...source.options].some(option=>option.value===extra)){preferred='extra';pendingImport=false;try{localStorage.setItem('bedrock-texture-collection','extra');}catch{}}
      const chosen=choices.find(([kind,,value])=>kind===preferred&&value!==undefined)||choices.find(([kind,,value])=>kind==='project'&&value!==undefined)||choices.at(-1);
      source.value=chosen[2];source.dispatchEvent(new Event('input',{bubbles:true}));sync();
      const detail=dialog.querySelector('.texture-detail'),technical=detail?.querySelector('pre');
      if(technical){
        const summary=document.createElement('div');summary.className='studio-texture-summary';summary.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6;margin:10px 0';
        const more=document.createElement('details'),label=document.createElement('summary');label.textContent='Detalhes técnicos';technical.before(summary,more);more.append(label,technical);
        const update=()=>{try{const info=JSON.parse(technical.textContent),dimensions=info['dimensões'],role=info.origem;summary.textContent='Referência: '+(info['referência']||'—')+'\nTamanho: '+(dimensions?dimensions.join(' × ')+' px':'indisponível')+'\nOrigem: '+({project:'Projeto',archive:'Pack importado',vanilla:'Vanilla',extra:'Pasta adicional'}[role]||role||'não resolvida');}catch{summary.textContent='Selecione uma textura para inspecionar.';}};
        const observer=new MutationObserver(update);observer.observe(technical,{childList:true,characterData:true,subtree:true});update();dialog.addEventListener('close',()=>observer.disconnect(),{once:true});
      }
      const grid=dialog.querySelector('.texture-grid');
      if(grid){
        const empty=document.createElement('section');empty.className='studio-texture-empty';empty.setAttribute('role','status');
        const emptyTitle=document.createElement('strong'),emptyMessage=document.createElement('p'),emptyActions=document.createElement('div');emptyActions.className='studio-texture-empty-actions';empty.append(emptyTitle,emptyMessage,emptyActions);
        const importDetails=filters.querySelector('details'),openImage=filters.querySelector('button[aria-label="Abrir imagem para editar"]');
        const reset=document.createElement('button');reset.type='button';reset.textContent='Limpar filtros';reset.setAttribute('aria-label','Limpar filtros de textura');reset.onclick=()=>{search.value='';folder.value='';type.value='';source.value='';for(const field of [search,folder,type,source])field.dispatchEvent(new Event('input',{bubbles:true}));};
        const importAction=document.createElement('button');importAction.type='button';importAction.textContent='Importar uma pasta';importAction.onclick=()=>importDetails?.querySelector('summary')?.click();
        const imageAction=document.createElement('button');imageAction.type='button';imageAction.textContent='Abrir uma imagem';imageAction.onclick=()=>openImage?.click();
        const imageFiles=new Set(host.assets.files.filter(file=>file.image||/\.(?:png|tga|jpe?g|webp|bmp)$/i.test(file.relative||file.path||'')).map(file=>file.path));
        const renderEmpty=()=>{const visible=grid.querySelector('button:not(.texture-tile-edit)')||grid.querySelector('.texture-tile');if(visible){grid.hidden=false;empty.remove();return;}grid.hidden=true;const hasAssets=[...host.assets.paths.values()].some(path=>imageFiles.has(path)),mode=hasAssets?'filtered':'empty';if(empty.isConnected&&empty.dataset.mode===mode)return;empty.dataset.mode=mode;emptyTitle.textContent=hasAssets?'Nenhuma textura corresponde aos filtros':'Nenhuma textura carregada';emptyMessage.textContent=hasAssets?'Tente outra busca, escolha “Todas as fontes” ou limpe os filtros.':'Importe uma pasta do Resource Pack ou abra uma imagem para começar. Você ainda pode manter ou digitar uma referência JSON manualmente abaixo.';emptyActions.replaceChildren(...(hasAssets?[reset]:[importAction,...(openImage?[imageAction]:[])]));if(!empty.isConnected)grid.after(empty);};
        const emptyObserver=new MutationObserver(renderEmpty);emptyObserver.observe(grid,{childList:true,subtree:true});renderEmpty();dialog.addEventListener('close',()=>emptyObserver.disconnect(),{once:true});
        const formatNames=()=>{for(const button of grid.querySelectorAll('button')){
          if(button.querySelector(':scope > .studio-texture-name'))continue;
          const text=[...button.childNodes].filter(node=>node.nodeType===Node.TEXT_NODE).map(node=>node.textContent).join(' ').trim();
          if(!text)continue;
          for(const node of [...button.childNodes])if(node.nodeType===Node.TEXT_NODE)node.remove();
          const name=document.createElement('span');name.className='studio-texture-name';name.textContent=(text.replaceAll('\\','/').split('/').at(-1)||text).replace(/[_-]+/g,' ');name.title=text;const image=button.querySelector(':scope > img');if(image)image.after(name);else button.append(name);
        }};
        formatNames();
        const observer=new MutationObserver(()=>formatNames());observer.observe(grid,{childList:true,subtree:true});dialog.addEventListener('close',()=>observer.disconnect(),{once:true});
      }
      return result;
    };
  };
})();
