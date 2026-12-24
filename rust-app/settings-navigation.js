(() => {
  window.__installSettingsNavigation = ({settings}) => {
    if (!settings || settings.open.hasSettingsNavigation) return;
    const open = settings.open;
    let selectedCategory = 0;

    function openSettings(...args) {
      const dialog = open.apply(this, args);
      const groups = [...dialog.querySelectorAll(':scope > fieldset')];
      if (!groups.length) return dialog;

      const english = /^en\b/i.test(document.documentElement.lang);
      const searchLabel = english ? 'Search settings' : 'Buscar configurações';
      const search = document.createElement('input');
      search.type = 'search';
      search.placeholder = searchLabel;
      search.setAttribute('aria-label', searchLabel);
      search.className = 'settings-search';

      const layout = document.createElement('div');
      layout.className = 'settings-navigation-layout';
      const navigation = document.createElement('nav');
      navigation.setAttribute('aria-label', english ? 'Settings categories' : 'Categorias de configurações');
      const content = document.createElement('div');
      content.className = 'settings-navigation-content';
      const status = document.createElement('p');
      status.className = 'settings-search-status';
      status.setAttribute('role', 'status');
      const fold = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();

      const categories = groups.map((group, index) => {
        const legend = group.querySelector('legend');
        const button = document.createElement('button');
        button.type = 'button';
        button.append(document.createTextNode(legend.textContent));
        // The host language can translate existing legends after the modal opens.
        const observer = new MutationObserver(() => {
          if (button.textContent !== legend.textContent) button.textContent = legend.textContent;
        });
        observer.observe(legend, {subtree:true, childList:true, characterData:true});
        dialog.addEventListener('close', () => observer.disconnect(), {once:true});
        button.onclick = () => {
          selectedCategory = index;
          search.value = '';
          update();
        };
        navigation.append(button);
        content.append(group);
        return {group, legend, button};
      });

      function update() {
        const words = fold(search.value.trim()).split(/\s+/).filter(Boolean);
        let found = 0;
        for (const [index, {group, legend, button}] of categories.entries()) {
          const matches = child => {
            const controls = [child, ...child.querySelectorAll('[aria-label], [title]')];
            const haystack = fold([legend.textContent, child.textContent, ...controls.map(element =>
              [element.title, element.getAttribute('aria-label')].filter(Boolean).join(' ')
            )].join(' '));
            return words.every(word => haystack.includes(word));
          };
          const fields = [...group.children].filter(child =>
            child !== legend && child.matches('label, button, .settings-maintenance-actions')
          );
          for (const field of fields) field.classList.toggle('settings-filtered', words.length > 0 && !matches(field));
          const visible = words.length ? (fields.length ? fields.some(matches) : matches(group)) : selectedCategory === index;
          group.classList.toggle('settings-filtered', !visible);
          if (visible) found++;
          if (!words.length && selectedCategory === index) button.setAttribute('aria-current', 'true');
          else button.removeAttribute('aria-current');
        }
        status.textContent = words.length && found === 0 ? (english ? 'No settings found.' : 'Nenhuma configuração encontrada.') : '';
        content.scrollTop = 0;
      }

      layout.append(navigation, content);
      content.append(status);
      dialog.querySelector(':scope > h2').after(search, layout);
      dialog.classList.add('studio-settings-navigation');
      search.addEventListener('input', update);
      // Flush a pending blur/change when the user switches categories normally.
      search.focus();
      update();
      return dialog;
    }
    openSettings.hasSettingsNavigation = true;
    settings.open = openSettings;
  };
})();
