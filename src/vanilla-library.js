import { commandIcon } from './workspace-chrome.js';
import './vanilla-library.css';
let panelId = 0;
export class VanillaLibraryPanel {
  constructor(host) {
    this.host = host;
  }
  async open() {
    const t = (text, values = {}) =>
      Object.entries(values).reduce(
        (s, [key, value]) => s.replaceAll('{' + key + '}', String(value)),
        this.host.translate?.(text) ?? text,
      );
    const el = (tag, text) => {
      const node = document.createElement(tag);
      if (text) node.textContent = text;
      return node;
    };
    const dialog = el('dialog');
    dialog.className = 'symbol-browser vanilla-library-dialog';
    dialog.ariaLabel = t('Biblioteca Vanilla');
    const browser = window.studio.platform === 'browser',
      id = 'vanilla-library-' + ++panelId,
      actions = [],
      tabs = [],
      panels = [];
    let timer,
      completed,
      busy = false,
      started = 0,
      assets = [],
      closed = false,
      polling = false;
    const status = el('p');
    status.role = 'status';
    status.className = 'vanilla-library-status';
    const progress = el('progress');
    progress.ariaLabel = t('Progresso da biblioteca');
    progress.hidden = true;
    // Ação mostra o texto ao lado do ícone (UX-30); só o Fechar do cabeçalho e as abas da lateral
    // ficam só com ícone, com o nome no title e no aria-label.
    const button = (label, icon, run, { desktopOnly = false, job = false, caption = true } = {}) => {
      const b = el('button');
      b.type = 'button';
      b.title = b.ariaLabel = t(label);
      b.className = 'vanilla-library-icon';
      b.append(commandIcon(icon));
      if (caption) {
        b.classList.add('vanilla-library-action');
        b.append(el('span', t(label)));
      }
      b.onclick = async () => {
        try {
          await run();
        } catch (e) {
          if (!closed) {
            const http = /^O servidor respondeu com HTTP (\d+)\.$/.exec(e.message);
            status.textContent = http
              ? t('O servidor respondeu com HTTP {status}.', { status: http[1] })
              : t(e.message);
            setBusy(false);
          }
        }
      };
      if (job || desktopOnly) actions.push({ button: b, desktopOnly });
      b.disabled = desktopOnly && browser;
      return b;
    };
    const cancel = button('Cancelar importação', 'stop', async () => {
      await window.studio.vanillaLibrary({ action: 'cancel' });
      await poll();
    });
    cancel.hidden = true;
    const setBusy = value => {
      busy = value;
      for (const row of actions) row.button.disabled = value || (row.desktopOnly && browser);
      cancel.hidden = !value;
      progress.hidden = !value;
      dialog.setAttribute('aria-busy', String(value));
    };
    const header = el('div');
    header.className = 'vanilla-library-header';
    header.append(
      el('h2', t('Biblioteca Vanilla')),
      button('Fechar', 'close', () => dialog.close(), { caption: false }),
    );
    const body = el('div');
    body.className = 'vanilla-library-body';
    const nav = el('div');
    nav.role = 'tablist';
    nav.ariaLabel = t('Seções da biblioteca');
    nav.setAttribute('aria-orientation', 'vertical');
    nav.className = 'vanilla-library-nav';
    const content = el('div');
    content.className = 'vanilla-library-content';
    body.append(nav, content);
    const select = index => {
      tabs.forEach((tab, i) => {
        tab.setAttribute('aria-selected', String(i === index));
        tab.tabIndex = i === index ? 0 : -1;
        panels[i].hidden = i !== index;
      });
    };
    const section = (label, icon) => {
      const index = tabs.length,
        tab = button(label, icon, () => select(index), { caption: false }),
        panel = el('section');
      tab.role = 'tab';
      tab.id = id + '-tab-' + index;
      panel.id = id + '-panel-' + index;
      panel.role = 'tabpanel';
      panel.setAttribute('aria-labelledby', tab.id);
      tab.setAttribute('aria-controls', panel.id);
      tab.onkeydown = e => {
        let next = index;
        if (['ArrowDown', 'ArrowRight'].includes(e.key)) next = (index + 1) % tabs.length;
        else if (['ArrowUp', 'ArrowLeft'].includes(e.key)) next = (index + tabs.length - 1) % tabs.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = tabs.length - 1;
        else return;
        e.preventDefault();
        select(next);
        tabs[next].focus();
      };
      tabs.push(tab);
      panels.push(panel);
      nav.append(tab);
      content.append(panel);
      panel.append(el('h3', t(label)));
      return panel;
    };
    const overview = section('Resumo da biblioteca', 'book'),
      imports = section('Importar recursos', 'folder'),
      versionsPanel = section('Versões da biblioteca', 'layers'),
      advanced = section('Mais opções da biblioteca', 'settings');
    const card = el('div');
    card.className = 'vanilla-library-card';
    const badge = commandIcon('book'),
      name = el('strong'),
      origin = el('small'),
      stats = el('div');
    name.setAttribute('data-user-content', 'true');
    stats.className = 'vanilla-library-stats';
    card.append(badge, name, origin, stats);
    const details = el('details');
    details.className = 'vanilla-library-details';
    details.append(el('summary', t('Detalhes da biblioteca')));
    const metadata = el('dl');
    details.append(metadata);
    const automatic = button(
      'Instalar recursos vanilla automaticamente',
      'download',
      () => start({ action: 'install-official' }),
      { desktopOnly: true, job: true },
    );
    automatic.id = 'install-vanilla-auto';
    automatic.classList.add('primary');
    const update = button(
      'Verificar atualizações',
      'refresh',
      async () => {
        status.textContent = t('Consultando versões oficiais…');
        const data = await window.studio.vanillaLibrary({ action: 'check-updates', refresh: true });
        if (!closed)
          status.textContent = t('Instalada: {installed} · disponível: {latest} · {state}', {
            installed: data.installed?.label || t('nenhuma'),
            latest: data.latest.tag,
            state: t(data.updateAvailable ? 'Atualização disponível' : 'Já atualizada'),
          });
      },
      { desktopOnly: true, job: true },
    );
    const overviewTools = el('div');
    overviewTools.className = 'vanilla-library-toolbar';
    overviewTools.append(automatic, update);
    overview.append(card, overviewTools, details);
    const field = (label, input) => {
      const wrap = el('label', t(label));
      wrap.className = 'vanilla-library-field';
      wrap.append(input);
      return wrap;
    };
    const row = (...children) => {
      const r = el('div');
      r.className = 'vanilla-library-toolbar';
      r.append(...children);
      return r;
    };
    const url = el('input');
    url.type = 'url';
    url.ariaLabel = t('URL da biblioteca vanilla');
    url.placeholder = t('URL HTTPS do ZIP');
    imports.append(
      row(
        button('Selecionar pasta', 'folder', () => start({ action: 'import', kind: 'folder' }), {
          job: true,
        }),
        button('Selecionar ZIP', 'file', () => start({ action: 'import', kind: 'zip' }), { job: true }),
      ),
      el('p', t('Importe uma pasta com recursos ou um ZIP. Os arquivos originais são preservados.')),
      field('Importar de uma URL', url),
      row(
        button(
          'Importar URL',
          'download',
          () => start({ action: 'import', kind: 'url', url: url.value, label: url.value.split('/').at(-1) }),
          { desktopOnly: true, job: true },
        ),
      ),
    );
    const versions = el('select'),
      releases = el('select');
    versions.ariaLabel = t('Versão vanilla instalada');
    const usage = el('p');
    usage.className = 'vanilla-library-usage';
    releases.ariaLabel = t('Release oficial do GitHub');
    versionsPanel.append(
      field('Bibliotecas instaladas', versions),
      row(
        button('Ativar versão selecionada', 'apply', () => activate(versions.value), { job: true }),
        button('Excluir versão selecionada', 'trash', () => remove(versions.value), { job: true }),
      ),
      usage,
      field('Releases oficiais', releases),
      row(
        button(
          'Consultar releases oficiais',
          'refresh',
          async () => {
            assets = await window.studio.vanillaLibrary({ action: 'releases' });
            if (!closed)
              releases.replaceChildren(
                ...assets.map(
                  (a, i) =>
                    new Option(
                      a.tag +
                        (a.prerelease ? ' · Preview' : ' · ' + t('estável')) +
                        ' · ' +
                        (a.size / 1048576).toFixed(1) +
                        ' MiB',
                      String(i),
                    ),
                ),
              );
          },
          { desktopOnly: true, job: true },
        ),
        button(
          'Baixar release selecionada',
          'download',
          () => {
            const selected = assets[Number(releases.value)];
            if (!selected) throw Error(t('Consulte e selecione uma release.'));
            return start({ action: 'install-official', tag: selected.tag });
          },
          { desktopOnly: true, job: true },
        ),
      ),
    );
    advanced.append(
      row(
        button('Reparar biblioteca', 'refresh', () => start({ action: 'repair' }), {
          desktopOnly: true,
          job: true,
        }),
        button('Instalar Main / desenvolvimento', 'download', () => start({ action: 'install-main' }), {
          desktopOnly: true,
          job: true,
        }),
      ),
      el('p', t('Reparo reinstala a versão oficial ativa. Main é uma versão de desenvolvimento.')),
      el('p', t('Fonte oficial: Mojang/bedrock-samples. Downloads somente quando solicitados.')),
    );
    if (browser)
      overview.append(el('p', t('No navegador, importe ZIP ou pasta. A biblioteca permanece nesta sessão.')));
    const refresh = async () => {
      const data = await window.studio.vanillaLibrary({ action: 'list' });
      if (closed) return data;
      versions.replaceChildren(
        ...data.libraries.map(
          m => new Option(m.label + (data.active === m.id ? ' · ' + t('ATIVA') : ''), m.id),
        ),
      );
      if (data.active) versions.value = data.active;
      const total = data.libraries.reduce((sum, m) => sum + (m.bytes || 0), 0);
      usage.textContent = data.libraries.length
        ? t(
            data.libraries.length === 1
              ? '1 biblioteca ocupa {size} MiB.'
              : '{count} bibliotecas ocupam {size} MiB.',
            {
              count: data.libraries.length,
              size: Math.round(total / 1048576),
            },
          )
        : '';
      const active = data.libraries.find(m => m.id === data.active);
      name.textContent = active?.label || t('Nenhuma biblioteca ativa');
      origin.textContent = t(
        active?.official
          ? 'Bedrock Samples · fonte oficial'
          : active
            ? 'Recursos importados · fonte local ou URL'
            : 'Instale ou importe recursos para começar.',
      );
      stats.replaceChildren();
      metadata.replaceChildren();
      if (active) {
        for (const [label, value] of [
          ['UIs', active.ui],
          ['Texturas', active.textures],
          ['MiB', (active.bytes / 1048576).toFixed(1)],
        ]) {
          const chip = el('span'),
            number = el('strong', String(value ?? 0));
          number.setAttribute('data-user-content', 'true');
          chip.append(number, document.createTextNode(' ' + t(label)));
          stats.append(chip);
        }
        for (const [label, value] of [
          ['Origem', active.origin],
          ['Instalada em', active.created && new Date(active.created).toLocaleString()],
          ['Versão oficial', active.official?.tag],
        ])
          if (value) {
            const term = el('dt', t(label)),
              description = el('dd', String(value));
            description.setAttribute('data-user-content', 'true');
            metadata.append(term, description);
          }
      }
      details.hidden = !active;
      return data;
    };
    const activate = async key => {
      if (!key) throw Error(t('Selecione uma biblioteca.'));
      status.textContent = t('Ativando e indexando a biblioteca…');
      const source = await window.studio.vanillaLibrary({ action: 'activate', id: key });
      await this.host.activate(source);
      await refresh();
      if (!closed) status.textContent = t('Biblioteca ativa. Disponível offline neste dispositivo.');
    };
    const remove = async key => {
      if (!key) throw Error(t('Selecione uma biblioteca.'));
      if (await window.studio.vanillaLibrary({ action: 'delete', id: key })) {
        await refresh();
        if (!closed) status.textContent = t('Biblioteca excluída.');
      }
    };
    const poll = async () => {
      if (polling || closed) return;
      polling = true;
      try {
        const state = await window.studio.vanillaLibrary({ action: 'status' });
        if (closed) return;
        const stages = {
          iniciando: 'Preparando instalação',
          download: 'Baixando',
          verificando: 'Verificando arquivo',
          validando: 'Verificando arquivo',
          extraindo: 'Extraindo recursos',
          copiando: 'Copiando recursos',
          indexando: 'Indexando',
          completed: 'Concluído',
          failed: 'Falha',
          cancelled: 'Cancelado',
        };
        status.textContent = t(stages[state.phase] || state.phase) + (state.error ? ' · ' + state.error : '');
        if (state.total) {
          progress.max = state.total;
          progress.value = state.received || 0;
        } else progress.removeAttribute('value');
        if (state.phase === 'completed' && completed !== state.id) {
          completed = state.id;
          clearInterval(timer);
          await activate(state.id);
          if (!closed) {
            if (started)
              status.textContent += ' · ' + ((performance.now() - started) / 1000).toFixed(1) + ' s';
            setBusy(false);
            select(0);
          }
        } else if (['failed', 'cancelled'].includes(state.phase)) {
          clearInterval(timer);
          setBusy(false);
        }
      } finally {
        polling = false;
      }
    };
    const watch = () => {
      clearInterval(timer);
      timer = setInterval(
        () =>
          poll().catch(e => {
            if (!closed) {
              status.textContent = e.message;
              clearInterval(timer);
              setBusy(false);
            }
          }),
        500,
      );
    };
    const start = async options => {
      if (busy) return;
      setBusy(true);
      started = performance.now();
      status.textContent = t('Preparando importação…');
      try {
        const state = await window.studio.vanillaLibrary(options);
        if (!state) {
          setBusy(false);
          status.textContent = '';
          return;
        }
        completed = null;
        watch();
        await poll();
      } catch (error) {
        setBusy(false);
        throw error;
      }
    };
    const footer = el('div');
    footer.className = 'vanilla-library-footer';
    footer.append(progress, status, cancel);
    dialog.append(header, body, footer);
    select(0);
    dialog.addEventListener(
      'close',
      () => {
        closed = true;
        clearInterval(timer);
        dialog.remove();
      },
      { once: true },
    );
    document.body.append(dialog);
    dialog.showModal();
    try {
      const data = await refresh();
      if (
        !closed &&
        data.state?.phase &&
        !['idle', 'completed', 'failed', 'cancelled'].includes(data.state.phase)
      ) {
        setBusy(true);
        watch();
        await poll();
      }
    } catch (e) {
      status.textContent = e.message;
    }
    return dialog;
  }
}
