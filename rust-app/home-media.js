(() => {
  'use strict';
  const element=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
  window.__installHomeMedia=host=>{
    const home=host.workspaceHome,root=document.getElementById('workspace-home');if(!root||root.dataset.mediaInstalled)return;
    root.dataset.mediaInstalled='true';
    const diagnostics=element('details');diagnostics.className='studio-home-image-issues';
    const summary=element('summary','Diagnóstico das imagens');diagnostics.append(summary);
    root.querySelector('.studio-home-recent').append(diagnostics);
    const report=(message)=>{if([...diagnostics.querySelectorAll('p')].some(p=>p.textContent===message))return;diagnostics.append(element('p',message));summary.textContent='Diagnóstico das imagens · '+diagnostics.querySelectorAll('p').length;};
    root.addEventListener('error',event=>{if(event.target.tagName!=='IMG')return;const img=event.target;report((img.closest('.studio-home-card')?.title||img.alt||'Imagem da Home')+': não foi possível decodificar ou carregar a imagem.');img.hidden=true;},true);
    if(home?.renderRows){const original=home.renderRows;home.renderRows=function(...args){const value=original.apply(this,args);diagnostics.replaceChildren(summary);summary.textContent='Diagnóstico das imagens';for(const row of this.rows||[])for(const issue of [...row.imageIssues||[],...row.pack?.imageIssues||[]])report((row.name||row.path||'Projeto')+': '+issue);return value;};}
    const resources = root.querySelector('.studio-home-shortcuts > .studio-home-actions:last-child');
    if (resources && home?.button && window.__openCraftingStudio) {
      const crafting = home.button('Crafting Preview Studio', 'crafting', () => {
        home.close();
        window.__openCraftingStudio();
      });
      crafting.classList.add('studio-home-action-wide');
      resources.append(crafting);
    }
  };
})();
