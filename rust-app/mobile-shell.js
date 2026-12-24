import { standaloneOreIcon } from './ore-icons-v4.js';

(() => {
  const narrow = matchMedia('(max-width: 720px), (max-height: 520px) and (pointer: coarse)');
  const panels = [
    ['project', 'Arquivos', 'explorer', '.left>.project'],
    ['tree', 'Hierarquia', 'branch', '.left>.hierarchy'],
    ['library', 'Controles', 'new', '.left>.library'],
    ['inspector', 'Inspector', 'properties', '.right'],
    ['diagnostics', 'Avisos', 'notices', '.work>.diagnostics'],
  ];
  const actionIds = [
    ['new', 'Novo arquivo'], ['open', 'Abrir JSON'], ['folder', 'Abrir pack'],
    ['archive', 'Abrir ZIP / MCPACK / MCADDON'],
    ['samples', 'Exemplos Bedrock'], ['save', 'Salvar'], ['export', 'Exportar cópia'],
    ['saveall', 'Salvar todos'], ['theme', 'Alternar tema'], ['settings', 'Configurações'],
  ];
  let selector, backdrop, menuSheet, jsonBar;
  let activePanel = null, activeContent = null, activeMarker = null, panelOpener, menuOpener, pendingFocus;
  const androidBack = 'bedrock-mobile-overlay';
  let backPending = false;

  function currentModal() {
    return document.activeElement?.closest('dialog:modal') ?? [...document.querySelectorAll('dialog:modal')].at(-1);
  }

  function syncBack() {
    if (window.studio?.platform !== 'android' || backPending) return;
    const open = currentModal() || activePanel || menuSheet?.dataset.open === 'true';
    if (open && history.state?.mobileOverlay !== androidBack) {
      history.pushState({ ...history.state, mobileOverlay: androidBack }, '');
    } else if (!open && history.state?.mobileOverlay === androidBack) {
      backPending = true;
      history.back();
    }
  }

  function closeTop() {
    const modal = currentModal();
    if (modal) {
      if (typeof modal.requestClose === 'function') modal.requestClose();
      else if (modal.dispatchEvent(new Event('cancel', {cancelable:true}))) modal.close();
      return true;
    }
    if (menuSheet?.dataset.open === 'true') { closeMenu(); return true; }
    if (activePanel) { closePanel(); return true; }
    return false;
  }

  function updateSheets() {
    const open = !!activePanel || menuSheet?.dataset.open === 'true';
    const app = document.getElementById('app');
    if (app) app.inert = open;
    if (selector) selector.inert = open;
    syncBack();
  }

  function restoreFocus(opener) {
    if (!opener?.isConnected) return;
    if (opener.getClientRects().length) opener.focus({preventScroll:true});
    else pendingFocus = opener;
  }

  function panelNode(id) {
    const panel = panels.find(row => row[0] === id);
    if (!panel) return null;
    return document.querySelector(`main ${panel[3]}`) || document.querySelector(panel[3]) || (id === 'library' ? document.querySelector('#templates')?.closest('.library,section,aside') : null);
  }

  function closePanel() {
    if (!activePanel) return;
    if(activeContent&&activeMarker?.parentNode){activeContent.classList.remove('mobile-panel-content');activeMarker.parentNode.insertBefore(activeContent,activeMarker);activeMarker.remove();}
    activePanel = null;
    activeContent = null;
    activeMarker = null;
    backdrop.dataset.open = 'false';
    updateSheets();
    restoreFocus(panelOpener);
    panelOpener = null;
    backdrop.setAttribute('aria-hidden', 'true');
    selector.querySelectorAll('[data-panel]').forEach(button => button.setAttribute('aria-pressed', 'false'));
  }

  function openPanel(id, button) {
    if (activePanel === id) return closePanel();
    closePanel();
    const content = panelNode(id);
    if (!content) return;
    activePanel = id;
    activeContent = content;
    panelOpener = button;
    content.classList.add('mobile-panel-content');
    activeMarker = document.createComment('mobile-panel-origin');
    content.before(activeMarker);
    backdrop.querySelector('.mobile-panel-host').replaceChildren(content);
    backdrop.dataset.open = 'true';
    backdrop.setAttribute('aria-hidden', 'false');
    backdrop.querySelector('.mobile-panel-title').textContent = panels.find(row => row[0] === id)?.[1] || 'Painel';
    selector.querySelector(`[data-panel="${id}"]`)?.setAttribute('aria-pressed', 'true');
    backdrop.querySelector('[data-panel-close]').focus({preventScroll:true});
    updateSheets();
  }

  function actionButton(label, run) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', run);
    return button;
  }

  function openMenu() {
    menuOpener = document.activeElement;
    const content = menuSheet.querySelector('.mobile-menu-content');
    content.replaceChildren();
    const addGroup = label => {
      const heading = document.createElement('h3');
      heading.className = 'mobile-actions-group';
      heading.textContent = label;
      content.append(heading);
    };
    addGroup('Acesso rápido');
    const shortcuts = document.createElement('div');
    shortcuts.className = 'mobile-actions-grid';
    const android = window.studio?.platform === 'android';
    if (android) {
      const notice = document.createElement('p');
      notice.textContent = 'Abra um arquivo ou importe um pack para editar uma cópia guardada no app.';
      content.append(notice);
    }
    for (const [id,label] of actionIds) {
      if (android && !['new','open','archive','save','saveall','theme','settings'].includes(id)) continue;
      const source = document.getElementById(id);
      if (!source) continue;
      const caption = id === 'settings' ? source.getAttribute('aria-label') || label : label;
      shortcuts.append(actionButton(caption, () => { closeMenu(); source.click(); }));
    }
    if (android) shortcuts.append(actionButton("Vanilla", () => { closeMenu(); openVanilla(); }));
    content.append(shortcuts);

    for (const menu of document.querySelectorAll('.studio-menubar>details')) {
      if (android && menu.id !== 'studio-menu-help') continue;
      const title = menu.querySelector(':scope>summary')?.textContent.trim();
      if (!title) continue;
      addGroup(title);
      const items = document.createElement('div');
      items.className = 'mobile-actions-grid';
      for (const source of [...menu.querySelectorAll('[role="menuitem"]')].filter(item=>!item.disabled)) {
        const label = (source.getAttribute('aria-label') || source.textContent).trim().replace(/\s+/g,' ');
        if (label) items.append(actionButton(label,()=>{closeMenu();source.click();}));
      }
      content.append(items);
    }
    menuSheet.dataset.open = 'true';
    menuSheet.setAttribute('aria-hidden','false');
    menuSheet.querySelector('[data-menu-close]').focus({preventScroll:true});
    updateSheets();
  }

  function closeMenu() {
    if (menuSheet?.dataset.open !== 'true') return;
    menuSheet.dataset.open = 'false';
    updateSheets();
    restoreFocus(menuOpener);
    menuOpener = null;
    menuSheet.setAttribute('aria-hidden','true');
  }

  function watchKeyboard() {
    const visual = window.visualViewport;
    const body = document.body;
    let width, fullHeight = 0, frame = 0, editing = false, keyboard = false;
    const fieldSelector = 'textarea,input:not([readonly]):is([type="text"],[type="search"],[type="number"],[type="email"],[type="url"],[type="password"],[type="tel"],:not([type])),[contenteditable="true"],[role="textbox"]';
    const update = () => {
      frame = 0;
      const nextWidth = window.innerWidth;
      const height = Math.round(visual?.scale === 1 ? visual.height : window.innerHeight);
      if (width !== nextWidth) { width = nextWidth; fullHeight = height; keyboard = false; }
      fullHeight = Math.max(fullHeight, window.innerHeight, height);
      const focused = document.activeElement;
      const field = focused?.closest(fieldSelector);
      keyboard = narrow.matches && fullHeight - height >= 100 && (!!field || keyboard);
      const jsonEditing = keyboard && !currentModal() &&
        (!!field?.closest('#editor') || (editing && jsonBar.contains(focused)));
      body.classList.toggle('studio-mobile-keyboard', keyboard);
      body.classList.toggle('studio-mobile-json-editing', jsonEditing);
      if (keyboard) {
        body.style.setProperty('--mobile-visible-height', `${height}px`);
        body.style.setProperty('--mobile-visible-top', `${Math.round(visual?.offsetTop || 0)}px`);
      }
      jsonBar.hidden = !jsonEditing;
      if (jsonEditing && !editing) document.dispatchEvent(new Event('studio-mobile-json-layout'));
      editing = jsonEditing;
      if (pendingFocus && !keyboard) {
        if (focused === body) restoreFocus(pendingFocus);
        pendingFocus = null;
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener('resize', schedule);
    visual?.addEventListener('resize', schedule);
    visual?.addEventListener('scroll', schedule);
    narrow.addEventListener('change', schedule);
    document.addEventListener('focusin', schedule);
    document.addEventListener('focusout', schedule);
    update();
  }

  const openVanilla = () => document.dispatchEvent(new CustomEvent("studio-activity", {detail: "extensions"}));
  function mountAndroidHeader() {
    if (window.studio?.platform !== "android") return;
    const header = document.querySelector("#app > header");
    if (!header) return;
    document.body.classList.add("studio-android");
    const actions = document.createElement("nav");
    actions.id = "studio-mobile-header";
    actions.setAttribute("aria-label", "Ações do editor");
    const options = [["home", "Início", () => document.dispatchEvent(new CustomEvent("studio-activity", {detail: "home"}))],
      ["open", "Abrir", () => document.getElementById("open")?.click()],
      ["save", "Salvar", () => document.getElementById("save")?.click()],
      ["vanilla", "Vanilla", openVanilla]];
    const labels = {en: ["Home", "Open", "Save", "Vanilla"], es: ["Inicio", "Abrir", "Guardar", "Vanilla"]};
    const buttons = options.map(([id, label, action]) => {
      const button = actionButton(label, action);
      button.dataset.mobileAction = id;
      actions.append(button);
      return button;
    });
    const translate = () => {
      const locale = document.documentElement.lang.toLowerCase().split(/[-_]/)[0];
      buttons.forEach((button, i) => { button.textContent = labels[locale]?.[i] ?? options[i][1]; });
    };
    new MutationObserver(translate).observe(document.documentElement, {attributes: true, attributeFilter: ["lang"]});
    translate();
    header.after(actions);
  }

  function mount() {
    if (selector) return;
    mountAndroidHeader();
    selector = document.createElement('nav');
    selector.id = 'mobile-panel-selector';
    selector.setAttribute('aria-label','Painéis do editor');
    for (const [id,label,icon] of panels) {
      const button = document.createElement('button');
      button.type='button'; button.dataset.panel=id; button.setAttribute('aria-label',label); button.setAttribute('aria-pressed','false');
      const glyph=standaloneOreIcon(icon); glyph.classList.add('mobile-nav-icon');
      const caption=document.createElement('span'); caption.textContent=label;
      button.append(glyph,caption); button.addEventListener('click',()=>openPanel(id,button)); selector.append(button);
    }
    const more=document.createElement('button');
    more.id='mobile-menu-button'; more.type='button'; more.setAttribute('aria-label','Menu e ferramentas');
    const moreGlyph=standaloneOreIcon('mobileMenu'); moreGlyph.classList.add('mobile-nav-icon');
    const moreCaption=document.createElement('span'); moreCaption.textContent='Menu';
    more.append(moreGlyph,moreCaption); more.addEventListener('click',openMenu);
    selector.append(more);

    backdrop=document.createElement('div'); backdrop.id='mobile-panel-overlay'; backdrop.dataset.open='false'; backdrop.setAttribute('aria-hidden','true');
    backdrop.innerHTML='<section class="mobile-panel-sheet" role="dialog" aria-modal="true" aria-labelledby="mobile-panel-title"><header class="mobile-panel-heading"><h2 id="mobile-panel-title" class="mobile-panel-title">Painel</h2><button type="button" data-panel-close aria-label="Fechar painel">Fechar</button></header><div class="mobile-panel-host"></div></section>';
    backdrop.addEventListener('click',event=>{if(event.target===backdrop)closePanel();});
    backdrop.querySelector('[data-panel-close]').addEventListener('click',closePanel);

    menuSheet=document.createElement('div'); menuSheet.id='mobile-menu-overlay'; menuSheet.dataset.open='false'; menuSheet.setAttribute('aria-hidden','true');
    menuSheet.innerHTML='<section class="mobile-menu-sheet" role="dialog" aria-modal="true" aria-labelledby="mobile-menu-title"><header class="mobile-panel-heading"><h2 id="mobile-menu-title">Bedrock UI Manager</h2><button type="button" data-menu-close aria-label="Fechar menu">Fechar</button></header><div class="mobile-menu-content"></div></section>';
    menuSheet.addEventListener('click',event=>{if(event.target===menuSheet)closeMenu();});
    menuSheet.querySelector('[data-menu-close]').addEventListener('click',closeMenu);
    document.body.append(selector,backdrop,menuSheet);
    document.addEventListener('studio-mobile-texture-applied', () => {
      closePanel();
      closeMenu();
    });
    jsonBar = document.createElement('div');
    jsonBar.id = 'mobile-json-editing';
    jsonBar.hidden = true;
    const jsonTitle = document.createElement('span');
    jsonTitle.textContent = 'Editando JSON';
    const done = actionButton('Concluir edição', () => {
      document.getElementById('editor')?.querySelector(':focus')?.blur();
      const view = document.querySelector('#views.split') ? 'split' : 'code';
      document.getElementById(view)?.focus({preventScroll:true});
    });
    // Preserve the last selection when a pointer presses this button.
    done.addEventListener('pointerdown', event => {
      if (document.activeElement?.closest('#editor')) event.preventDefault();
    });
    jsonBar.append(jsonTitle, done);
    document.querySelector('.work')?.prepend(jsonBar);
    watchKeyboard();

    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || currentModal() || !closeTop()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
    if (window.studio?.platform === 'android') {
      window.addEventListener('popstate', () => {
        if (backPending) backPending = false;
        else closeTop();
        syncBack();
      });
      new MutationObserver(records => {
        if (records.some(record => record.type === 'attributes' ||
          [...record.addedNodes, ...record.removedNodes].some(node => node.nodeName === 'DIALOG')))
          syncBack();
      }).observe(document.body, {childList:true, subtree:true, attributes:true, attributeFilter:['open']});
      syncBack();
    }
  }

  function sync() {
    if (narrow.matches) mount();
    else {closePanel();closeMenu();}
  }
  narrow.addEventListener('change',sync);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',sync,{once:true});else sync();
})();
