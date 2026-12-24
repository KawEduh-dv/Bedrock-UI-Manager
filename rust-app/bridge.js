// Compatibility boundary for the recovered renderer. No Node runtime or Electron shim.
(() => {
  const startupFailures=[];
  window.__studioStartupFailures=startupFailures;
  addEventListener('error',event=>{if(startupFailures.length<50)startupFailures.push(event.message);});
  addEventListener('unhandledrejection',event=>{if(startupFailures.length<50)startupFailures.push(event.reason?.message||String(event.reason));});
  const refused=new Set(),codes=new Map();
  const histories=new Map();let closeStateProvider,ingameDrag,mainDirty=false;
  const remember=value=>{for(const row of Array.isArray(value)?value:[value])if(row?.path&&typeof row.text==='string'&&Array.isArray(row.undoHistory))histories.set(String(row.path).toLowerCase(),{text:row.text,versions:row.undoHistory});return value;};
  const pack=value=>{
    if(ArrayBuffer.isView(value)){let s='';const bytes=new Uint8Array(value.buffer,value.byteOffset,value.byteLength);for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return {$bytes:btoa(s)};}
    if(Array.isArray(value))return value.map(pack);
    if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,v])=>[key,pack(v)]));
    return value;
  };
  const unpack=value=>{
    if(value&&typeof value.$bytes==='string')return Uint8Array.from(atob(value.$bytes),c=>c.charCodeAt(0));
    if(Array.isArray(value))return value.map(unpack);
    if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,v])=>[key,unpack(v)]));
    return value;
  };
  const call=async(name,...args)=>{
    try{const value=remember(unpack(await window.__TAURI__.core.invoke('studio',{name,args:pack(args)})));if(name==='vanillaLibrary')showVanillaProgress(value?.state||value);return value;}
    catch(failure){const message=typeof failure==='string'?failure:failure?.message||String(failure);refused.add(message);if(refused.size>100)refused.delete(refused.values().next().value);throw Error(message);}
  };
  function showVanillaProgress(state){
    if(!state?.phase||state.phase==='idle')return;
    requestAnimationFrame(()=>{
      const dialog=document.getElementById('install-vanilla-auto')?.closest('dialog');if(!dialog)return;
      const footer=dialog.querySelector('.vanilla-library-footer');if(!footer)return;
      let detail=footer.querySelector('#studio-vanilla-progress-detail');if(!detail){detail=document.createElement('p');detail.id='studio-vanilla-progress-detail';detail.setAttribute('role','status');detail.style.cssText='flex-basis:100%;margin:8px 0 0;white-space:pre-wrap;font-size:12px;line-height:1.5;overflow-wrap:anywhere';footer.style.flexWrap='wrap';footer.append(detail);}
      const labels={iniciando:'Consultando a biblioteca e preparando a instalação',download:'Baixando o pacote vanilla',verificando:'Verificando o arquivo baixado',extraindo:'Extraindo recursos',copiando:'Copiando recursos',indexando:'Preparando o índice',completed:'Instalação concluída',cancelled:'Instalação cancelada',failed:'Falha na instalação'};
      const total=Number(state.total)||0,received=Number(state.received)||0,parts=[labels[state.phase]||state.phase];
      if(total)parts.push((100*received/total).toFixed(1)+'%');
      if(state.phase==='download'){
        const mib=n=>(n/1048576).toFixed(1)+' MiB';parts.push(mib(received)+(total?' / '+mib(total):' · tamanho não informado'));
        const speed=Number(state.bytesPerSecond)||0;if(speed>0){parts.push(mib(speed)+'/s');if(total>received)parts.push('aprox. '+Math.ceil((total-received)/speed)+' s restantes');}
      }else if(total)parts.push(received.toLocaleString('pt-BR')+' / '+total.toLocaleString('pt-BR')+' arquivos');
      let source='';if(state.source){try{const url=new URL(state.source);source=url.hostname+url.pathname;}catch{source=state.source;}}
      detail.textContent=parts.join(' · ')+(state.file?'\n'+state.file:'')+(source?'\nOrigem: '+source:'')+(state.error?'\n'+state.error:'');
    });
  }
  const android = window.__studioPlatform === 'android';
  const api={platform:android ? 'android' : 'desktop',testMode:__TEST_MODE__,refused:message=>refused.has(message),failureCode:message=>codes.get(message)};
  api.seedHistory=(file,text)=>{const key=file&&String(file).toLowerCase(),history=key&&histories.get(key);if(history?.text!==text)return[];histories.delete(key);return history.versions;};
  api.maintenance=request=>call('maintenance',request);
  api.exportTexturePalette=request=>call('exportTexturePalette',request);
  api.planInheritedProperties=(...args)=>window.__bedrockStructure?.planInherited(...args);
  api.installIngameDrag=host=>{ingameDrag=window.__createIngameDrag(host);window.__installEditorGesture?.(host);window.__installCodeStructure?.(host);window.__installTextureWorkflow?.(host);window.__installTextureDocumentWorkflow?.(host);window.__installStudioColorPalette?.(host);window.__installOreUiWorkspace?.(host);window.__installCraftingStudio?.(host);window.__installHomeMedia?.(host);};
  api.restoreIngameOffsets=scene=>ingameDrag?.restore(scene);
  api.installSettingsNavigation=host=>window.__installSettingsNavigation?.(host);
  // Keep the unfinished in-game importer available to the native test suite.
  api.liveUiImportEnabled = !android && api.testMode;
  api.installFormCapture=host=>{
    if(api.liveUiImportEnabled)window.__installFormCapture?.(host);
  };
  api.applyIngameOffsets=scene=>ingameDrag?.apply(scene);
  api.resetIngameDrag=()=>ingameDrag?.reset();
  const names=__COMMANDS__;
  for(const name of names)api[name]=(...args)=>call(name,...args);
  if (android) {
    api.archiveCopyNotice = () => {
      const locale = document.documentElement.lang.toLowerCase().split(/[-_]/)[0];
      return ({
        en: 'Pack imported. Edits are saved to the app’s working copy.',
        es: 'Pack importado. Los cambios se guardan en la copia de trabajo de la aplicación.',
      })[locale] ?? 'Pack importado. As edições são salvas na cópia de trabalho do aplicativo.';
    };
    const pickFile = accept => new Promise(resolve => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = accept;
      input.addEventListener('change', () => resolve(input.files[0] || null), { once: true });
      input.addEventListener('cancel', () => resolve(null), { once: true });
      input.click();
    });
    api.open = async () => {
      const file = await pickFile('.json,.jsonc,.lang,application/json');
      if (!file) return [];
      if (file.size > 8 * 1024 * 1024) throw Error('Arquivo acima de 8 MiB.');
      const { $bytes } = pack(new Uint8Array(await file.arrayBuffer()));
      return [await call('mobileImportDocument', { name: file.name, bytes: $bytes })];
    };
    api.archive = async () => {
      const file = await pickFile('.zip,.mcpack,.mcaddon,application/zip,application/octet-stream');
      if (!file) return null;
      const transfer = (action, fields) => call('mobileArchive', {action, ...fields});
      const id = await transfer('start', {name: file.name, size: file.size});
      const status = document.getElementById('status');
      const previousStatus = status?.textContent;
      const report = text => { if (status) status.textContent = text; };
      let offset = 0;
      try {
        while (offset < file.size) {
          const bytes = new Uint8Array(await file.slice(offset, offset + 256 * 1024).arrayBuffer());
          const { $bytes } = pack(bytes);
          offset = await transfer('append', {id, offset, bytes: $bytes});
          report('Copiando pack… ' + Math.floor(offset * 100 / file.size) + '%');
        }
        report('Extraindo pack…');
        return await transfer('finish', {id});
      } catch (error) {
        await transfer('cancel', {id}).catch(() => {});
        throw error;
      } finally {
        report(previousStatus);
      }
    };
  }
  const pendingVanilla='studio-replaced-vanilla';
  let vanillaRetirementTimer;
  let libraryIsOpen=()=>true;
  let retiringVanilla=false;
  function scheduleVanillaRetirement(delay=30000){
    clearTimeout(vanillaRetirementTimer);
    vanillaRetirementTimer=setTimeout(cleanVanillaRetirements,delay);
  }
  async function cleanVanillaRetirements(){
    if(retiringVanilla)return;
    retiringVanilla=true;
    try{
      const entries=JSON.parse(localStorage.getItem(pendingVanilla)||'{}');
      let delayed=false;
      for(const [id,root] of Object.entries(entries)){
        if(libraryIsOpen(root)){delayed=true;continue;}
        try{
          await api.vanillaLibrary({action:'retire-replaced',id});
          const current=JSON.parse(localStorage.getItem(pendingVanilla)||'{}');
          delete current[id];
          localStorage.setItem(pendingVanilla,JSON.stringify(current));
        }catch{
          delayed=true;
        }
      }
      if(delayed)scheduleVanillaRetirement();
    }finally{retiringVanilla=false;}
  }
  api.retireVanillaAfterUpdate=(previous,current)=>{
    if(!previous?.id||previous.id===current||!previous.root||!previous.official?.tag)return;
    const entries=JSON.parse(localStorage.getItem(pendingVanilla)||'{}');
    entries[previous.id]=previous.root;
    localStorage.setItem(pendingVanilla,JSON.stringify(entries));
    scheduleVanillaRetirement(250);
  };
  api.checkVanillaOnStartup=(activate,notify,isOpen)=>{
    libraryIsOpen=isOpen;
    scheduleVanillaRetirement(1000);
    const request=(action,args={})=>api.vanillaLibrary({action,...args});
    const final=['idle','completed','cancelled','failed'];
    const interval=6*60*60*1000;
    const retry=30*60*1000;
    const schedule=delay=>setTimeout(check,delay);
    const check=async()=>{
      let delay=interval;
      try{
        const state=await request('status');
        if(!final.includes(state?.phase??'idle')){
          delay=retry;
          return;
        }
        const info=await request('check-updates');
        const active=info.installed?.id;
        if(!active||!info.canAutoUpdate)return;
        notify('Atualização Vanilla disponível: '+info.latest.tag+' · iniciando download.');
        const job=await request('install-official',{tag:info.latest.tag});
        const id=job?.id;
        if(!id)throw Error('A instalação não retornou um identificador.');
        const poll=async()=>{
          try{
            const state=await request('status');
            if(state.id!==id)return;
            if(state.phase==='completed'){
              const current=await request('list');
              if(current.active!==active)return;
              const source=await request('activate',{id});
              await activate(source);
              api.retireVanillaAfterUpdate(info.installed,id);
              notify('Biblioteca Vanilla atualizada: '+info.latest.tag);
            }else if(state.phase==='failed'){
              notify('Atualização Vanilla falhou: '+(state.error||'veja a Biblioteca Vanilla.'));
            }else if(!final.includes(state.phase)){
              setTimeout(poll,2500);
            }
          }catch(error){notify('Falha na atualização Vanilla: '+error.message);}
        };
        void poll();
      }catch(error){
        delay=retry;
        notify('Falha ao verificar atualização Vanilla: '+error.message);
      }finally{
        schedule(delay);
      }
    };
    schedule(3000);
  };
  const listeners=new Map();
  function listen(name,callback){
    const rows=listeners.get(name)||new Set();rows.add(callback);listeners.set(name,rows);
    return()=>rows.delete(callback);
  }
  window.__studioEvent=(name,payload)=>{for(const callback of listeners.get(name)||[])callback(payload);};
  api.onResourcesChanged=callback=>listen('resources-changed',callback);
  api.onCompletion=callback=>listen('code-completion',callback);
  api.onOpenFiles=callback=>{const off=listen('open-files',callback);void call('openFilesReady').then(files=>{if(files.length)callback(files);}).catch(console.error);return off;};
  api.onSaveClose=callback=>listen('save-close',async()=>{if(window.__oreUiDirty?.()&&!await window.__oreUiSaveAll?.())return;await callback();});
  api.onDiscardClose=callback=>listen('discard-close',async()=>{window.__oreUiDiscardAll?.();await callback();});
  api.onCloseRequest=callback=>{closeStateProvider=async()=>{const state=await callback();return{...state,dirty:!!state?.dirty||!!window.__oreUiDirty?.()};};return listen('close-request',async id=>{
    try{await call('closeState',{...await closeStateProvider(),id});}catch(e){console.error(e);}
  });};
  api.setDirty=value=>{mainDirty=!!value;void call('setDirty',mainDirty||!!window.__oreUiDirty?.());};
  api.refreshDirty=()=>void call('setDirty',mainDirty||!!window.__oreUiDirty?.());
  api.setEditorFocused=value=>void call('setEditorFocused',!!value);
  api.setLanguage=value=>void call('setLanguage',value);
  api.logFailure=value=>void call('logFailure',value);
  window.studio=Object.freeze(api);
  const installResetButton=()=>{
    const fieldset=[...document.querySelectorAll('fieldset')].find(f=>['Manutenção','Maintenance'].includes(f.querySelector('legend')?.textContent));
    if(!fieldset||fieldset.querySelector('#studio-factory-reset'))return;
    const button=document.createElement('button');button.id='studio-factory-reset';button.type='button';button.textContent='Restaurar aplicativo e reiniciar';
    button.onclick=()=>{
      const dialog=document.createElement('dialog');dialog.id='studio-reset-confirmation';
      const title=document.createElement('h2');title.textContent='Restaurar o aplicativo?';
      const warning=document.createElement('p');warning.textContent='As bibliotecas vanilla baixadas serão removidas e precisarão ser instaladas novamente. Configurações, layout e recentes serão zerados. Seus arquivos JSON, backups .bak e packs importados serão preservados. Rascunhos e biblioteca pessoal serão guardados em um backup de manutenção. Salve suas alterações antes de continuar.';
      const label=document.createElement('label');label.textContent='Digite REINICIAR para confirmar: ';const input=document.createElement('input');input.ariaLabel='Confirmação de restauração';label.append(input);
      const status=document.createElement('p');status.setAttribute('role','status');
      const apply=document.createElement('button');apply.id='studio-reset-apply';apply.textContent='Restaurar e reiniciar';apply.disabled=true;input.oninput=()=>apply.disabled=input.value!=='REINICIAR';
      const cancel=document.createElement('button');cancel.textContent='Cancelar';cancel.onclick=()=>dialog.close();
      apply.onclick=async()=>{apply.disabled=true;try{const state=await closeStateProvider?.();if(state?.dirty)throw Error('Salve ou feche as abas modificadas antes de restaurar o aplicativo.');status.textContent='Preparando backup e reinício…';await call('maintenance',{action:'reset',confirmation:input.value});}catch(e){status.textContent=e.message;apply.disabled=false;}};
      dialog.append(title,warning,label,status,apply,cancel);dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();input.focus();
    };
    fieldset.append(button);
  };
  addEventListener('DOMContentLoaded',()=>{installResetButton();new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('dialog,fieldset')||n.querySelector('fieldset')))))installResetButton();}).observe(document.body,{childList:true,subtree:true});});
})();
