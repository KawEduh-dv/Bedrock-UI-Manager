/* Direct texture documents, installed on the recovered editor without replacing its tools. */
(() => {
  window.__installTextureDocumentWorkflow = host => {
    const editor = host.textureEditor;
    if (!editor || editor.__directSave) return;
    editor.__directSave = true;
    const originalRead = editor.readDraft, originalMount = editor.mount, originalKeys = editor.keydown;
    const originalFollow = editor.followDisk;
    const android = window.studio.platform === 'android';
    const normalize = path => String(path || '').replaceAll('\\', '/').toLowerCase();
    editor.readDraft = async function(reference, file, metadata) {
      const draft = await originalRead.call(this, reference, file, metadata);
      if (!/\.(png|tga)$/i.test(file)) return draft;
      const snapshot = await window.studio.textureDocument({action:'read', file});
      if (draft.hash && draft.hash !== snapshot.sha256) throw Error('A textura mudou durante a abertura. Tente novamente; nenhum arquivo foi alterado.');
      delete snapshot.png;
      draft.document = snapshot;
      // Keep metadata unknown to the editor, while retaining explicitly supplied nine-slice values.
      draft.model.metadata = {...snapshot.metadata, ...draft.model.metadata};
      return draft;
    };
    editor.followDisk = function(entry) {
      if (this.saving) { entry.recheck = true; return; }
      return originalFollow?.call(this, entry);
    };
    editor.keydown = function(event) {
      const action = this.controlShortcut?.(event);
      if (action === 'save' || action === 'saveAs') {
        event.preventDefault(); event.stopPropagation();
        if (!event.repeat) this.run(() => action === 'saveAs' ? this.saveAs() : this.save(false));
        return;
      }
      return originalKeys.call(this, event);
    };
    editor.mount = function() {
      originalMount.call(this);
      const header = this.dialog.querySelector(':scope > header');
      const footer = this.dialog.querySelector(':scope > footer');
      if (this.localImageImport && !android) {
        const open = this.action('Abrir imagem no editor de texturas', 'image', () => this.localImageImport());
        open.append(document.createTextNode('Abrir imagem'));
        footer.prepend(open);
      }
      const previousSave = [...footer.querySelectorAll('button')].find(b => /Salvar cópia no pack|Save copy in pack/.test(b.title));
      const save = this.action('Salvar', 'save', () => this.save(false));
      save.className = 'texture-document-save'; save.append(document.createTextNode('Salvar'));
      if (previousSave) previousSave.replaceWith(save); else footer.append(save);
      const saveAs = this.action('Salvar como', 'file', () => this.saveAs());
      saveAs.append(document.createTextNode('Salvar como')); save.after(saveAs);
      if (this.applyButton) {
        this.applyButton.title = this.applyButton.ariaLabel = 'Salvar e aplicar ao controle';
      }
      if (android) {
        this.dialog.classList.add('texture-editor-mobile');
        const actionByName = (parent, name) => [...parent.querySelectorAll('button')].find(button => button.ariaLabel === name);
        const importImage = actionByName(header, 'Importar imagem');
        const close = actionByName(header, 'Fechar editor');
        const fit = actionByName(footer, 'Ajustar textura');
        const options = this.action('Opções de textura', 'settings', () => {
          const open = options.getAttribute('aria-expanded') !== 'true';
          options.setAttribute('aria-expanded', String(open));
          this.dialog.classList.toggle('texture-options-open', open);
          requestAnimationFrame(() => this.fit());
        });
        options.setAttribute('aria-expanded', 'false');
        const inspector = this.dialog.querySelector('.texture-editor-inspector');
        inspector.id = 'mobile-texture-options';
        options.setAttribute('aria-controls', inspector.id);
        const drafts = document.createElement('div');
        drafts.className = 'mobile-texture-drafts';
        for (const node of [header.querySelector('select'), actionByName(header, 'Nova textura'),
          actionByName(header, 'Abrir projeto de textura'), actionByName(header, 'Fechar rascunho'), saveAs]) {
          if (node) drafts.append(node);
        }
        inspector.prepend(drafts);
        header.replaceChildren(header.querySelector('h2'), ...(importImage ? [importImage] : []), options, ...(close ? [close] : []));
        this.applyButton.append(document.createTextNode('Aplicar ao controle'));
        this.applyButton.classList.add('texture-mobile-apply');
        footer.replaceChildren(this.status, ...(fit ? [fit] : []), save, this.applyButton);
      }
      // A path field is unnecessary for everyday saving; Save As owns that decision.
      this.savePath.hidden = true;
      this.dialog.classList.add('texture-document-editor');
      this.status.title = this.entry.file || 'Nova textura · escolha um destino ao salvar';
    };
    editor.saveAs = async function(apply = false) {
      if (this.saving) return;
      const entry = this.entry, model = this.model;
      const project = this.host.assets.project;
      if (android && !project) throw Error('Importe um Resource Pack antes de salvar a textura no Android.');
      if (apply && entry.project && entry.project !== project) throw Error('O pack do controle mudou. Reabra o editor de texturas.');
      if (!this.host.assets.project && !entry.reference && !apply) {
        this.saving = true;
        try {
          const data = this.png(), revision = model.revision;
          const result = await window.studio.renderExport({format:'png', data, filename:model.name});
          if (!result) return;
          if (model.layers.length === 1 && model.revision === revision) model.markSaved();
          this.host.changed?.();
          if (this.entry === entry) {
            this.refresh();
            this.message(model.dirty ? 'PNG exportado · rascunho com camadas preservado.' : 'PNG salvo.');
          }
          return result;
        } finally { this.saving = false; }
      }
      this.saving = true;
      try {
        const automatic = android && apply;
        if (!automatic && (!await this.chooseSavePath() || this.entry !== entry)) return;
        const png = this.png(), revision = model.revision;
        const relative = automatic ? undefined : this.savePath.value.trim();
        const result = await window.studio.derivedTexture({png, metadata:model.nativeMetadata(), root:project, relative, name:model.name});
        if (!result) return;
        await this.host.adopt(result.folder, {follow:!android});
        if (this.entry !== entry || this.model !== model) throw Error('Cópia salva; o rascunho ativo mudou durante a gravação.');
        if (apply && entry.apply) await entry.apply({...result, nineChanged:model.nineChanged});
        await this.adoptSaved(entry, result);
        const snapshot = await window.studio.textureDocument({action:'read', file:entry.file});
        delete snapshot.png; entry.document = snapshot; entry.conflict = entry.savedAs = null;
        if (model.revision === revision) model.markSaved();
        this.refresh(); this.host.changed?.();
        this.message('Salvo · ' + result.texture + (model.dirty ? ' · há alterações posteriores pendentes' : ''));
        if (android && apply && !model.dirty) {
          this.close();
          document.dispatchEvent(new Event('studio-mobile-texture-applied'));
        }
        return result;
      } finally { this.saving = false; }
    };
    editor.save = async function(apply = false) {
      if (this.saving) return;
      const entry = this.entry, model = this.model;
      if (apply && entry.project && entry.project !== this.host.assets.project) throw Error('O pack do controle mudou. Reabra o editor de texturas.');
      if (!entry.document?.writable) {
        if (entry.file) this.message('Textura protegida ou formato sem gravação direta. Salve uma cópia PNG no pack.');
        return this.saveAs(apply);
      }
      this.saving = true;
      try {
        const png = this.png(), revision = model.revision, metadata = model.nativeMetadata();
        const result = await window.studio.textureDocument({action:'save', file:entry.file, png, metadata, expected:entry.document.sha256, expectedMetadata:entry.document.metadataSha256});
        if (!result) return;
        entry.document = {...entry.document, ...result, metadata};
        entry.hash = result.sha256; entry.conflict = entry.savedAs = null; entry.metadata = metadata;
        // Only the revision actually persisted becomes clean; edits made during I/O remain dirty.
        if (model.revision === revision) model.markSaved();
        const assets = this.host.assets;
        const keys = new Set([entry.reference]);
        for (const key of assets.images.keys()) if (normalize(assets.texturePath(key)) === normalize(entry.file)) keys.add(key);
        for (const key of keys) { assets.images.delete(key); assets.imageStatus.delete(key); }
        // Reuse the encoded saved pixels instead of waiting for a whole-pack rescan.
        const image = new Image(); image.src = png; await image.decode();
        for (const key of keys) {
          assets.images.set(key, image); assets.imageStatus.set(key, {state:'ready', reference:key});
          assets.metadata?.set(key, metadata);
        }
        this.host.refresh?.(); this.host.changed?.();
        const applied = {...result, texture:entry.reference, metadata, nineChanged:model.nineChanged};
        if (apply && entry.apply) await entry.apply(applied);
        if (this.entry === entry) { this.refresh(); this.message('Salvo no arquivo original · ' + entry.reference + (model.dirty ? ' · há alterações posteriores pendentes' : '')); }
        if (android && apply && this.entry === entry && !model.dirty) {
          this.close();
          document.dispatchEvent(new Event('studio-mobile-texture-applied'));
        }
        return applied;
      } finally { this.saving = false; }
    };
  };
})();
