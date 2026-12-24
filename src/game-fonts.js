import { gameFonts } from '../game-font-catalog.mjs';
import { runtimeFonts } from './runtime-fonts.js';
import './game-fonts.css';

const cleanFamily = family => family.replace(/^["']|["']$/g, '');
const originLabels = {
  user: 'Instalada',
  dev: 'Em uso: pasta de desenvolvimento',
  embedded: 'Embutida neste build',
};

// As fontes do jogo não vêm com o aplicativo (DECISOES.md, D25). Sem elas a prévia usa Noto Sans, e o
// aviso fica no rodapé: a pessoa pode trabalhar normalmente e adicionar as fontes quando quiser.
export class GameFonts {
  constructor(host) {
    this.host = host;
    this.origins = new Map();
    this.problems = [];
    this.warning = null;
    this.dialog = null;
  }
  get missing() {
    return gameFonts.filter(font => !this.origins.has(font.family));
  }
  t(text, values = {}) {
    return Object.entries(values).reduce(
      (result, [key, value]) => result.replaceAll('{' + key + '}', String(value)),
      this.host.translate?.(text) ?? text,
    );
  }
  async install(rows) {
    this.problems = [];
    for (const row of rows) {
      try {
        const face = new FontFace(row.family, row.data);
        await face.load();
        for (const previous of [...document.fonts])
          if (cleanFamily(previous.family) === row.family) document.fonts.delete(previous);
        document.fonts.add(face);
        runtimeFonts.set(row.family, row.data);
        this.origins.set(row.family, row.origin);
      } catch {
        this.problems.push(this.t('{file} está danificado ou não é uma fonte.', { file: row.file }));
      }
    }
    // Build pessoal: as fontes vêm do CSS, e só carregar prova que estão ali.
    for (const font of this.missing)
      for (const face of [...document.fonts])
        if (cleanFamily(face.family) === font.family)
          try {
            await face.load();
            this.origins.set(font.family, 'embedded');
          } catch {}
  }
  remember(reply) {
    for (const row of reply.ignored || [])
      this.problems.push(
        row.reason === 'invalid'
          ? this.t('{file} está danificado ou não é uma fonte.', { file: row.file })
          : this.t('{file} não foi reconhecida como fonte do jogo.', { file: row.file }),
      );
  }
  // Nunca rejeita: fonte que falha não pode impedir o aplicativo de abrir.
  async load() {
    let reply = { fonts: [], ignored: [] };
    try {
      reply = (await window.studio.gameFonts?.({ action: 'list' })) || reply;
    } catch (error) {
      this.problems = [error.message];
    }
    this.folder = reply.folder;
    await this.install(reply.fonts);
    this.remember(reply);
    this.showWarning();
    return this.missing;
  }
  showWarning() {
    if (!this.missing.length) {
      this.warning?.remove();
      this.warning = null;
      return;
    }
    if (!this.warning) {
      this.warning = document.createElement('button');
      this.warning.type = 'button';
      this.warning.id = 'game-fonts-warning';
      this.warning.className = 'game-fonts-warning';
      this.warning.textContent = 'Fontes substitutas';
      this.warning.title =
        'A prévia está usando Noto Sans no lugar das fontes do jogo. Clique para adicionar.';
      this.warning.onclick = () => this.open();
      document.querySelector('footer')?.insertBefore(this.warning, document.getElementById('stats'));
    }
  }
  // Uma vez por abertura, depois que a tela já está pronta.
  announce() {
    if (this.missing.length)
      this.host.notify?.(
        this.t(
          'A prévia está usando Noto Sans porque faltam fontes do jogo. O texto pode ocupar mais ou menos espaço do que no Minecraft. Adicione as fontes em Configurações > Fontes do jogo.',
        ),
      );
  }
  rows(list) {
    list.replaceChildren(
      ...gameFonts.map(font => {
        const row = document.createElement('li'),
          name = document.createElement('strong'),
          state = document.createElement('span'),
          origin = this.origins.get(font.family);
        name.textContent = font.label;
        name.setAttribute('data-user-content', 'true');
        state.textContent = origin ? originLabels[origin] : 'Faltando: usando Noto Sans';
        row.dataset.family = font.family;
        row.dataset.state = origin ? 'ok' : 'missing';
        row.append(name, state);
        return row;
      }),
    );
  }
  open() {
    if (this.dialog?.open) return this.dialog;
    const el = (tag, text) => {
      const node = document.createElement(tag);
      if (text) node.textContent = text;
      return node;
    };
    const dialog = el('dialog'),
      list = el('ul'),
      status = el('p'),
      actions = el('div'),
      add = el('button', 'Adicionar fontes'),
      folder = el('button', 'Abrir pasta das fontes'),
      close = el('button', 'Fechar');
    dialog.className = 'studio-tool game-fonts-dialog';
    dialog.setAttribute('aria-label', 'Fontes do jogo');
    status.setAttribute('role', 'status');
    status.className = 'game-fonts-status';
    actions.className = 'game-fonts-actions';
    add.type = folder.type = close.type = 'button';
    add.className = 'primary';
    folder.hidden = !this.folder;
    const report = (...lines) => {
      status.textContent = lines.filter(Boolean).join(' ');
    };
    add.onclick = async () => {
      add.disabled = true;
      try {
        const reply = await window.studio.gameFonts({ action: 'add' });
        if (!reply) return;
        await this.install(reply.fonts);
        this.showWarning();
        this.rows(list);
        const working = reply.added.length - this.problems.length;
        report(
          working > 0 ? this.t('Fontes adicionadas: {count}.', { count: working }) : '',
          ...reply.rejected,
          ...this.problems,
        );
        if (working > 0) this.host.changed?.();
      } catch (error) {
        report(error.message);
      } finally {
        add.disabled = false;
      }
    };
    folder.onclick = async () => {
      try {
        await window.studio.gameFonts({ action: 'open' });
      } catch (error) {
        report(error.message);
      }
    };
    close.onclick = () => dialog.close();
    dialog.addEventListener('close', () => {
      dialog.remove();
      this.dialog = null;
    });
    actions.append(add, folder, close);
    this.rows(list);
    report(...this.problems);
    dialog.append(
      el('h2', 'Fontes do jogo'),
      el(
        'p',
        'O Bedrock UI Manager não traz as fontes do Minecraft, porque elas têm direitos autorais. Sem elas, a prévia usa Noto Sans, e o texto pode ocupar mais ou menos espaço do que no jogo. Adicione suas próprias cópias para ver a prévia com as letras do jogo.',
      ),
      list,
      status,
      actions,
    );
    document.body.append(dialog);
    dialog.showModal();
    this.dialog = dialog;
    return dialog;
  }
}
