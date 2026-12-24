(() => {
  const labels = {
    'pt-BR': {
      title: 'Informações do aplicativo', language: 'Idioma dos documentos', close: 'Fechar',
      document: 'Documento', loading: 'Carregando os avisos locais…',
      error: 'Os avisos não puderam ser abertos. Consulte a pasta documentos do pacote Windows.',
      contactError: 'Não foi possível abrir o Discord. Copie o endereço do perfil para abri-lo.',
      sections: ['Licença e termos', 'Privacidade', 'Acessibilidade', 'Segurança e suporte'],
    },
    en: {
      title: 'App information', language: 'Document language', close: 'Close',
      document: 'Document', loading: 'Loading local notices…',
      error: 'The notices could not be opened. See the documents folder in the Windows package.',
      contactError: 'Discord could not open. Copy the profile address to open it.',
      sections: ['License and terms', 'Privacy', 'Accessibility', 'Security and support'],
    },
    es: {
      title: 'Información de la aplicación', language: 'Idioma de los documentos', close: 'Cerrar',
      document: 'Documento', loading: 'Cargando los avisos locales…',
      error: 'No se pudieron abrir los avisos. Consulta la carpeta documentos del paquete de Windows.',
      contactError: 'No se pudo abrir Discord. Copia la dirección del perfil para abrirlo.',
      sections: ['Licencia y términos', 'Privacidad', 'Accesibilidad', 'Seguridad y soporte'],
    },
    fr: {
      title: 'Informations sur l’application', language: 'Langue des documents', close: 'Fermer',
      document: 'Document', loading: 'Chargement des mentions locales…',
      error: 'Impossible d’ouvrir les mentions. Consultez le dossier des documents du paquet Windows.',
      contactError: 'Impossible d’ouvrir Discord. Copiez l’adresse du profil pour l’ouvrir.',
      sections: ['Licence et conditions', 'Confidentialité', 'Accessibilité', 'Sécurité et assistance'],
    },
    de: {
      title: 'App-Informationen', language: 'Dokumentsprache', close: 'Schließen',
      document: 'Dokument', loading: 'Lokale Hinweise werden geladen…',
      error: 'Die Hinweise konnten nicht geöffnet werden. Sie finden sie im Dokumentenordner des Windows-Pakets.',
      contactError: 'Discord konnte nicht geöffnet werden. Kopieren Sie die Profiladresse, um sie zu öffnen.',
      sections: ['Lizenz und Bedingungen', 'Datenschutz', 'Barrierefreiheit', 'Sicherheit und Support'],
    },
    it: {
      title: 'Informazioni sull’app', language: 'Lingua dei documenti', close: 'Chiudi',
      document: 'Documento', loading: 'Caricamento delle informative locali…',
      error: 'Impossibile aprire le informative. Consulta la cartella dei documenti del pacchetto Windows.',
      contactError: 'Impossibile aprire Discord. Copia l’indirizzo del profilo per aprirlo.',
      sections: ['Licenza e termini', 'Privacy', 'Accessibilità', 'Sicurezza e assistenza'],
    },
    ja: {
      title: 'アプリ情報', language: '文書の言語', close: '閉じる',
      document: '文書', loading: 'ローカルの通知を読み込み中…',
      error: '通知を開けませんでした。Windows パッケージの文書フォルダーをご確認ください。',
      contactError: 'Discord を開けませんでした。プロフィールのアドレスをコピーして開いてください。',
      sections: ['ライセンスと利用規約', 'プライバシー', 'アクセシビリティ', 'セキュリティとサポート'],
    },
    pl: {
      title: 'Informacje o aplikacji', language: 'Język dokumentów', close: 'Zamknij',
      document: 'Dokument', loading: 'Wczytywanie lokalnych informacji…',
      error: 'Nie można otworzyć informacji. Zajrzyj do folderu dokumentów pakietu dla systemu Windows.',
      contactError: 'Nie można otworzyć Discorda. Skopiuj adres profilu, aby go otworzyć.',
      sections: ['Licencja i warunki', 'Prywatność', 'Dostępność', 'Bezpieczeństwo i pomoc'],
    },
  };
  const documents = ['EULA', 'PRIVACY', 'ACCESSIBILITY', 'SECURITY'];

  function locale() {
    const language = document.documentElement.lang.toLowerCase().split('-')[0];
    if (language === 'pt') return 'pt-BR';
    return Object.hasOwn(labels, language) ? language : 'en';
  }

  function node(tag, text) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    return element;
  }

  function renderParagraph(text, onContactError) {
    const paragraph = node('p');
    const link = /\[([^\]]+)\]\((https:\/\/discord\.com\/users\/1470777757406466092)\)/.exec(text);
    if (!link) {
      paragraph.textContent = text;
      return paragraph;
    }
    const contact = node('a', link[1]);
    contact.href = link[2];
    contact.addEventListener('click', async event => {
      event.preventDefault();
      try {
        await window.__TAURI__.core.invoke('studio', { name: 'documentation', args: [contact.href] });
      } catch {
        onContactError();
      }
    });
    paragraph.append(text.slice(0, link.index), contact, text.slice(link.index + link[0].length));
    return paragraph;
  }

  async function loadDocuments() {
    const result = await fetch(new URL('./distribution-info.json', document.baseURI));
    if (!result.ok) throw Error('Local notices unavailable');
    return result.json();
  }

  function open(opener, menu) {
    const interfaceLocale = locale();
    const words = labels[interfaceLocale];
    const dialog = node('dialog');
    dialog.id = 'studio-distribution-dialog';
    dialog.className = 'distribution-dialog';
    dialog.setAttribute('aria-labelledby', 'distribution-title');
    const title = node('h2');
    title.id = 'distribution-title';
    const languageLabel = node('label');
    const language = node('select');
    languageLabel.htmlFor = language.id = 'distribution-language';
    for (const [value, label] of [['pt-BR', 'Português (Brasil)'], ['en', 'English'], ['es', 'Español']]) {
      const option = new Option(label, value);
      option.lang = value;
      language.add(option);
    }
    if ([...language.options].some(option => option.value === interfaceLocale)) language.value = interfaceLocale;
    else language.value = 'en';
    const fileLabel = node('label');
    const file = node('select');
    fileLabel.htmlFor = file.id = 'distribution-document';
    const controls = node('div');
    controls.className = 'distribution-controls';
    controls.append(languageLabel, language, fileLabel, file);
    const status = node('p');
    status.setAttribute('role', 'status');
    const body = node('section');
    body.className = 'distribution-content';
    body.tabIndex = 0;
    body.setAttribute('aria-labelledby', 'distribution-file-title');
    const close = node('button');
    close.type = 'button';
    close.addEventListener('click', () => dialog.close());
    dialog.append(title, controls, status, body, close);

    let content;
    let failed = false;
    function renderDocument() {
      const chosen = content?.[language.value]?.[file.value];
      body.replaceChildren();
      body.lang = language.value;
      body.dataset.userContent = '';
      body.hidden = !chosen;
      body.scrollTop = 0;
      if (chosen) {
        const heading = node('h3', chosen.title);
        heading.id = 'distribution-file-title';
        body.append(heading, ...chosen.paragraphs.map(paragraph => renderParagraph(paragraph, () => {
          status.textContent = words.contactError;
          status.hidden = false;
        })));
      }
      status.textContent = failed ? words.error : chosen ? '' : words.loading;
      status.hidden = !status.textContent;
      file.disabled = !content;
    }
    function renderLanguage() {
      const selected = file.value || documents[0];
      dialog.lang = interfaceLocale;
      title.textContent = words.title;
      close.textContent = words.close;
      languageLabel.textContent = words.language;
      fileLabel.textContent = words.document;
      file.replaceChildren(...documents.map((name, index) => new Option(words.sections[index], name)));
      file.value = selected;
      renderDocument();
    }
    language.addEventListener('change', renderLanguage);
    file.addEventListener('change', renderDocument);
    dialog.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      dialog.close();
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      requestAnimationFrame(() => {
        const summary = menu.querySelector(':scope > summary');
        for (const target of [opener, summary, document.getElementById('mobile-menu-button')]) {
          if (!target?.getClientRects().length) continue;
          target.focus();
          if (document.activeElement === target) break;
        }
      });
    }, { once: true });
    document.body.append(dialog);
    renderLanguage();
    dialog.showModal();
    language.focus();
    loadDocuments().then(result => {
      if (!dialog.open) return;
      content = result;
      renderDocument();
    }).catch(() => {
      if (!dialog.open) return;
      failed = true;
      renderDocument();
    });
  }

  function install() {
    const menu = document.getElementById('studio-menu-help');
    const panel = menu?.querySelector('.studio-menu-panel');
    if (!panel) return;
    let command = panel.querySelector('#studio-distribution-info');
    if (!command) {
      command = node('button');
      command.type = 'button';
      command.id = 'studio-distribution-info';
      command.setAttribute('role', 'menuitem');
      command.addEventListener('click', () => open(command, menu));
      panel.append(command);
    }
    const label = labels[locale()].title;
    if (command.textContent !== label) command.textContent = label;
  }

  new MutationObserver(install).observe(document.documentElement, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['lang'],
  });
  install();
})();
