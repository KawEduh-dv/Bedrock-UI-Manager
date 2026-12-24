(() => {
  const groups = [
    { menu: 'file', id: 'file-save-more', pt: 'Mais opções de salvamento', en: 'More save options', commands: ['save-original', 'saveall', 'close-tab'] },
    { menu: 'file', id: 'file-export', pt: 'Exportar', en: 'Export', commands: ['export', 'export-folder', 'export-ui-zip', 'export-zip-menu', 'export-render'] },
    { menu: 'file', id: 'file-create-import', pt: 'Criar e importar', en: 'Create and import', commands: ['new-action-form', 'new-pack', 'link-screen', 'import-game-ui'] },
    { menu: 'tools', id: 'tools-ui-inspection', pt: 'Análise da interface', en: 'UI inspection', commands: ['usage-context', 'elements', 'symbols', 'editor-library', 'screen-contents', 'addon-scenarios'], labels: ['Composição e layers'] },
    { menu: 'resources', id: 'resources-data-localization', pt: 'Dados e localização', en: 'Data and localization', commands: ['localization', 'external-data', 'variables-definitions', 'texture-library'] },
  ];
  const labels = {
    'file-save-more': ['Salvar no original', 'Salvar todos', 'Fechar aba'],
    'file-export': ['Exportar cópia', 'Exportar UI e dependências para pasta', 'Exportar somente a UI como ZIP / MCPACK', 'Exportar pack completo como ZIP / MCPACK', 'Exportar render · PNG / GIF'],
    'file-create-import': ['Action Form por título', 'Novo pack', 'Ligar a uma tela do jogo', 'Importar menu aberto do Minecraft'],
    'tools-ui-inspection': ['Composição e layers'],
  };

  function organize() {
    const language = /^en(?:-|$)/i.test(document.documentElement.lang || '') ? 'en' : 'pt';
    for (const [menuId, title, labels] of [
      ['view', 'Exibir', { pt: 'Painéis do editor', en: 'Editor panels' }],
      ['help', 'Ajuda', { pt: 'Recursos de ajuda', en: 'Help resources' }],
    ]) {
      const panel = document.querySelector(`#studio-menu-${menuId} .studio-menu-panel`);
      if (!panel) continue;
      for (const section of panel.querySelectorAll(':scope > details.studio-menu-promoted')) {
        const summary = section.querySelector(':scope > summary');
        if (summary && summary.textContent.trim() === title) summary.textContent = labels[language];
      }
    }
    for (const menuId of new Set(groups.map(group => group.menu))) {
      const panel = document.querySelector(`#studio-menu-${menuId} .studio-menu-panel`);
      const marker = `organized${menuId[0].toUpperCase()}${menuId.slice(1)}Menu`;
      if (!panel || panel.dataset[marker]) continue;
      const directButtons = [...panel.querySelectorAll(':scope > button[role="menuitem"]')];
      let moved = false;
      for (const group of groups.filter(item => item.menu === menuId)) {
        const names = [...(labels[group.id] || []), ...(group.labels || [])];
        const items = directButtons.filter(button => {
          const id = button.dataset.commandFor || '';
          return group.commands.includes(id) || (!id && names.includes((button.textContent || '').trim()));
        });
        if (!items.length) continue;
        const details = document.createElement('details');
        details.className = 'studio-menu-group';
        details.dataset.menuGroup = group.id;
        const summary = document.createElement('summary');
        const english = /^en(?:-|$)/i.test(document.documentElement.lang || '');
        summary.textContent = english ? group.en : group.pt;
        panel.insertBefore(details, items[0]);
        details.append(summary, ...items);
        moved = true;
      }
      if (moved) panel.dataset[marker] = 'true';
    }
  }

  new MutationObserver(organize).observe(document.documentElement, { childList: true, subtree: true });
  organize();
})();
