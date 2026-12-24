import pt from './i18n/onboarding.pt-BR.json';
import en from './i18n/onboarding.en-US.json';
import labels from './i18n/locales.json' with { type: 'json' };
import { localeForLanguage } from './i18n/runtime.js';
const key = 'bedrock-onboarding-v1';
export function initializeOnboarding({
  install,
  manual,
  testMode = false,
  version,
  learning,
  locale,
  setLanguage,
  begin,
}) {
  const selectedLocale = () => localeForLanguage(locale?.() ?? 'auto', navigator.languages, labels);
  let text = selectedLocale() === 'en' ? en : pt;
  let state;
  try {
    state = JSON.parse(localStorage.getItem(key)) || {};
  } catch {
    state = {};
  }
  const persist = next => {
    state = { ...state, ...next, version: 1 };
    localStorage.setItem(key, JSON.stringify(state));
  };
  const makeButton = (label, run) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = run;
    return b;
  };
  let tour,
    index = 0,
    marked;
  const cleanup = () => {
    marked?.classList.remove('onboarding-highlight');
    marked = null;
    tour?.remove();
    tour = null;
  };
  const render = () => {
    cleanup();
    const step = text.steps[index];
    tour = document.createElement('aside');
    tour.className = 'onboarding-tour';
    tour.setAttribute('role', 'region');
    tour.setAttribute('aria-label', text.start);
    const h = document.createElement('h2'),
      p = document.createElement('p'),
      number = document.createElement('small');
    h.textContent = step[0];
    p.textContent = step[1];
    number.textContent = index + 1 + ' / ' + text.steps.length;
    tour.append(number, h, p);
    marked = document.querySelector(step[2]);
    marked?.classList.add('onboarding-highlight');
    if (index === 1) {
      if (window.studio.platform !== 'browser')
        tour.append(
          makeButton(text.install, async () => {
            tour.hidden = true;
            const d = await install();
            if (d)
              d.addEventListener(
                'close',
                () => {
                  if (tour) tour.hidden = false;
                },
                { once: true },
              );
          }),
        );
      tour.append(
        makeButton(text.manual, async () => {
          tour.hidden = true;
          const d = await manual();
          if (d)
            d.addEventListener(
              'close',
              () => {
                if (tour) tour.hidden = false;
              },
              { once: true },
            );
        }),
        makeButton(text.later, () => {
          index++;
          render();
        }),
      );
    }
    if (index > 0)
      tour.append(
        makeButton(text.back, () => {
          index--;
          render();
        }),
      );
    tour.append(
      makeButton(index === text.steps.length - 1 ? text.finish : text.next, () => {
        if (index === text.steps.length - 1) {
          persist({ completed: true, show: false });
          cleanup();
          // UX-20: o tutorial termina com o próximo passo à vista, na Central de Aprendizado.
          learning?.();
        } else {
          index++;
          render();
        }
      }),
      makeButton(text.close, () => {
        persist({ skipped: true, show: false });
        cleanup();
      }),
    );
    document.body.append(tour);
  };
  const start = () => {
    begin?.();
    index = 0;
    render();
  };
  const welcome = () => {
    const d = document.createElement('dialog');
    d.className = 'symbol-browser';
    d.setAttribute('aria-label', text.welcome);
    const h = document.createElement('h2'),
      p = document.createElement('p');
    h.textContent = text.welcome;
    p.textContent = text.intro;
    const leave = () => {
      d.close();
      d.remove();
    };
    const language = document.createElement('select');
    language.setAttribute('aria-label', 'Idioma / Language');
    for (const [id, label] of Object.entries(labels)) language.add(new Option(label, id));
    language.value = selectedLocale();
    language.onchange = () => {
      setLanguage?.(language.value);
      text = language.value === 'en' ? en : pt;
      d.close();
      d.remove();
      welcome();
    };
    d.append(
      h,
      p,
      language,
      makeButton(text.start, () => {
        leave();
        start();
      }),
      makeButton(text.skip, () => {
        persist({ skipped: true, show: false });
        leave();
      }),
      makeButton(text.never, () => {
        persist({ show: false, dismissed: true });
        leave();
      }),
    );
    document.body.append(d);
    d.showModal();
  };
  const report = () => {
    const d = document.createElement('dialog');
    d.className = 'symbol-browser';
    const h = document.createElement('h2'),
      field = document.createElement('textarea'),
      note = document.createElement('p');
    h.textContent = text.report;
    field.rows = 15;
    field.style.width = '100%';
    field.setAttribute('aria-label', text.report);
    field.value = `Bedrock UI Manager ${version}\nRuntime: ${window.studio.platform || 'desktop'}\nOS: ${navigator.platform}\n\nDescription / Descrição:\n\nSteps / Passos:\n1.\n\nExpected / Esperado:\n\nActual / Observado:\n`;
    note.textContent = 'Packs, logs, tokens e caminhos pessoais não são anexados automaticamente.';
    d.append(
      h,
      note,
      field,
      makeButton(text.saveReport, () => {
        const url = URL.createObjectURL(new Blob([field.value], { type: 'text/plain;charset=utf-8' })),
          a = document.createElement('a');
        a.href = url;
        a.download = 'bedrock-ui-manager-feedback.txt';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }),
      makeButton(text.close, () => {
        d.close();
        d.remove();
      }),
    );
    document.body.append(d);
    d.showModal();
  };
  const menu = document.createElement('details'),
    summary = document.createElement('summary'),
    label = document.createElement('label'),
    checkbox = document.createElement('input');
  menu.className = 'preview-tools-menu';
  menu.id = 'help-menu';
  summary.textContent = text.help;
  checkbox.type = 'checkbox';
  checkbox.checked = !!state.show;
  checkbox.onchange = () => persist({ show: checkbox.checked });
  label.append(checkbox, document.createTextNode(text.show));
  menu.append(
    summary,
    makeButton(text.help === 'Ajuda' ? 'Documentação JSON UI' : 'JSON UI Documentation', () =>
      window.studio.documentation
        ? window.studio.documentation('')
        : window.open('https://wiki.bedrock.dev/json-ui/json-ui-documentation', '_blank', 'noopener'),
    ),
    makeButton(text.help === 'Ajuda' ? 'Central de Aprendizado' : 'Learning Center', () => learning?.()),
    makeButton(text.again, start),
    label,
    makeButton(text.feedback, report),
  );
  document.querySelector('.commands').append(menu);
  if (!testMode && (state.show || (!state.completed && !state.skipped && !state.dismissed))) welcome();
  return { start, welcome };
}
