import { actionTrainingTasks } from './action-training.js';
import { lessons, lessonText, LearningProgress } from './learning-content.js';
import { walk } from './model.js';
import { lessonTarget, revealLessonTarget } from './learning-target.js';

// O exercício de referência aceita as duas soluções da lição: definir o alvo no próprio arquivo
// ou apontar para um controle que existe. O controle precisa continuar usando uma referência.
export function referencesResolve(data, host) {
  const references = walk(data)
    .map(node => String(node.name))
    .filter(name => name.includes('@'))
    .map(name => name.slice(name.indexOf('@') + 1));
  return references.length > 0 && references.every(reference => !!host.resolves?.(reference, data));
}
const el = (tag, text) => {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  return n;
};
const words = {
  'pt-BR': {
    center: 'Central de Aprendizado',
    search: 'Buscar no aprendizado',
    all: 'Todos os níveis',
    basic: 'Básico',
    intermediate: 'Intermediário',
    advanced: 'Avançado',
    resume: 'Continuar de onde parei',
    review: 'Revisar',
    start: 'Começar',
    close: 'Fechar',
    back: 'Anterior',
    next: 'Concluir e continuar',
    pause: 'Pausar tutorial',
    skip: 'Pular módulo',
    what: 'O que é',
    why: 'Para que serve',
    how: 'Como utilizar',
    example: 'Exemplo prático',
    prepare: 'Preparar exercício temporário',
    training: 'O exercício usa um documento de treino separado. Seus arquivos permanecem preservados.',
    missing:
      'A área está recolhida ou indisponível neste contexto. Use Mostrar área ou abra o contexto indicado.',
    show: 'Mostrar área',
    done: 'Exercício concluído',
    pending: 'Execute as etapas no documento de treino.',
    return: 'Voltar ao documento anterior',
    button: [
      'Inserir button pelo painel esquerdo',
      'Selecionar o botão no preview ou na árvore',
      'Alterar o tamanho',
      'Alterar a legenda do label filho',
      'Adicionar um mapeamento em Interações e dados',
    ],
    correct: 'Corrigir o JSON até os diagnósticos de sintaxe desaparecerem',
    reference: 'Definir training.missing como controle local ou ajustar a referência',
    runtime: 'Fornecer #training_caption em Simular # / $ e conferir o label real',
    demo: 'Mapa de âncoras · demonstração isolada',
    confirmed: 'Aprendido',
    modules: 'módulos concluídos',
  },
  en: {
    center: 'Learning Center',
    search: 'Search learning modules',
    all: 'All levels',
    basic: 'Basic',
    intermediate: 'Intermediate',
    advanced: 'Advanced',
    resume: 'Resume learning',
    review: 'Review',
    start: 'Start',
    close: 'Close',
    back: 'Previous',
    next: 'Complete and continue',
    pause: 'Pause tutorial',
    skip: 'Skip module',
    what: 'What it is',
    why: 'What it is for',
    how: 'How to use it',
    example: 'Practical example',
    prepare: 'Prepare temporary exercise',
    training: 'This exercise uses a separate training document. Your files stay preserved.',
    missing:
      'The area is collapsed or unavailable in this context. Use Show area or open the indicated context.',
    show: 'Show area',
    done: 'Exercise completed',
    pending: 'Complete the steps in the training document.',
    return: 'Return to previous document',
    button: [
      'Insert button from the left panel',
      'Select the button in preview or tree',
      'Change its size',
      'Change the child label caption',
      'Add a mapping in Interactions and data',
    ],
    correct: 'Fix the JSON until syntax diagnostics disappear',
    reference: 'Define training.missing locally or fix the reference',
    runtime: 'Supply #training_caption in Simulate # / $ and inspect the actual label',
    demo: 'Anchor map · isolated demonstration',
    confirmed: 'Learned',
    modules: 'modules completed',
  },
};
export class LearningCenter {
  constructor(host) {
    this.host = host;
    this.progress = new LearningProgress();
    this.dialog = el('dialog');
    this.dialog.className = 'studio-tool learning-center';
    this.dialog.setAttribute('data-user-content', 'true');
    document.body.append(this.dialog);
    this.dialog.addEventListener('close', () => this.dialogClosed?.());
    this.resize = () => this.position();
    window.addEventListener('resize', this.resize);
    window.addEventListener('scroll', this.resize, true);
    this.observer = new ResizeObserver(this.resize);
    this.exerciseObserver = new MutationObserver(() => {
      if (this.training && !this.exerciseFrame)
        this.exerciseFrame = requestAnimationFrame(() => {
          this.exerciseFrame = 0;
          this.checkExercise();
        });
    });
    this.exerciseObserver.observe(document.getElementById('inspector'), { subtree: true, childList: true });
  }
  get locale() {
    return this.host.locale();
  }
  get text() {
    return words[this.locale] || words['pt-BR'];
  }
  button(text, fn) {
    const b = el('button', text);
    b.onclick = () =>
      Promise.resolve()
        .then(fn)
        .catch(error => {
          (this.exerciseStatus || this.dialog).append(el('p', error.message));
        });
    return b;
  }
  open() {
    this.leaveTraining();
    this.cleanTour();
    this.dialog.replaceChildren();
    this.dialog.setAttribute('aria-label', this.text.center);
    this.dialog.append(el('h2', this.text.center));
    this.search = el('input');
    this.search.placeholder = this.text.search;
    this.search.setAttribute('aria-label', this.text.search);
    this.level = el('select');
    this.level.setAttribute('aria-label', this.text.all);
    for (const key of ['all', 'basic', 'intermediate', 'advanced'])
      this.level.append(new Option(this.text[key], key));
    this.list = el('div');
    this.list.className = 'learning-modules';
    this.search.oninput = this.level.onchange = () => this.renderList();
    const tools = el('div');
    tools.className = 'tool-row';
    tools.append(this.search, this.level);
    if (this.progress.state.current)
      tools.append(this.button(this.text.resume, () => this.start(this.progress.state.current)));
    this.dialog.append(
      tools,
      this.list,
      this.button(this.text.close, () => this.dialog.close()),
    );
    this.renderList();
    if (!this.dialog.open) this.dialog.showModal();
    this.host.workspace?.dialog(this.dialog, 'learning');
  }
  renderList() {
    this.list.replaceChildren();
    const completed = Object.keys(this.progress.state.completed).filter(id =>
      lessons.some(l => l.id === id),
    ).length;
    this.list.append(el('p', completed + ' / ' + lessons.length + ' ' + this.text.modules));
    for (const lesson of this.progress.search(this.search.value, this.level.value, this.locale)) {
      const row = el('article'),
        text = lessonText(lesson, this.locale);
      row.className = 'learning-module';
      row.append(
        el('small', this.text[lesson.level]),
        el('h3', (this.progress.state.completed[lesson.id] ? '✓ ' : '') + text.title),
        el('p', text.parts[1]),
        this.button(this.progress.state.completed[lesson.id] ? this.text.review : this.text.start, () =>
          this.start(lesson.id),
        ),
      );
      this.list.append(row);
    }
  }
  start(id) {
    const lesson = lessons.find(l => l.id === id);
    if (!lesson) return;
    this.dialog.close();
    this.progress.start(id);
    this.current = lesson;
    this.steps = new Set();
    this.renderTour();
    if (lesson.mode) this.host.mode(lesson.mode);
  }
  cleanTour() {
    this.observer.disconnect();
    this.target?.classList.remove('learning-target');
    this.target = null;
    this.popover?.remove();
    this.popover = null;
    this.outline?.remove();
    this.outline = null;
    cancelAnimationFrame(this.positionFrame);
    this.positionFrame = 0;
  }
  renderTour() {
    this.cleanTour();
    this.exerciseStatus = null;
    this.exerciseSignature = null;
    const t = this.text,
      lesson = this.current,
      content = lessonText(lesson, this.locale),
      index = lessons.indexOf(lesson);
    this.popover = el('aside');
    this.popover.className = 'learning-callout';
    this.popover.setAttribute('data-user-content', 'true');
    this.popover.setAttribute('role', 'region');
    this.popover.setAttribute('aria-label', content.title);
    const compact = this.button(this.locale === 'pt-BR' ? 'Minimizar dica' : 'Minimize tip', () => {
      const minimized = this.popover.classList.toggle('learning-callout-compact');
      compact.textContent =
        this.locale === 'pt-BR'
          ? minimized
            ? 'Expandir dica'
            : 'Minimizar dica'
          : minimized
            ? 'Expand tip'
            : 'Minimize tip';
      this.position();
    });
    compact.className = 'learning-compact-toggle';
    this.popover.append(compact);
    this.popover.append(
      el('small', this.text[lesson.level] + ' · ' + (index + 1) + ' / ' + lessons.length),
      el('h2', content.title),
    );
    for (const [i, label] of [t.what, t.why, t.how, t.example].entries()) {
      const section = el('section');
      section.append(el('h3', label), el(i === 3 ? 'pre' : 'p', content.parts[i]));
      this.popover.append(section);
    }
    if (lesson.demo === 'anchors') this.popover.append(this.anchorDemo());
    this.note = el('p');
    this.note.className = 'learning-missing';
    this.popover.append(
      this.note,
      this.button(t.show, () => {
        this.host.reveal(lesson.target);
        revealLessonTarget(lesson.target);
        this.findTarget();
        this.position();
      }),
    );
    if (lesson.exercise) {
      this.popover.append(
        el('p', t.training),
        this.button(t.prepare, () => this.prepareExercise()),
      );
      this.exerciseStatus = el('div');
      this.exerciseStatus.className = 'learning-exercise';
      this.popover.append(this.exerciseStatus);
      this.checkExercise();
    }
    const nav = el('div');
    nav.className = 'tool-row';
    if (index > 0)
      nav.append(
        this.button(t.back, () => {
          this.current = lessons[index - 1];
          this.progress.start(this.current.id);
          this.renderTour();
        }),
      );
    this.next = this.button(t.next, () => {
      if (lesson.exercise && !this.exerciseComplete) return;
      this.progress.complete(lesson.id);
      this.leaveTraining();
      if (index + 1 < lessons.length) this.start(lessons[index + 1].id);
      else this.open();
    });
    this.next.disabled = !!lesson.exercise && !this.exerciseComplete;
    nav.append(
      this.next,
      this.button(t.skip, () => {
        this.leaveTraining();
        if (index + 1 < lessons.length) this.start(lessons[index + 1].id);
        else this.open();
      }),
      this.button(t.pause, () => {
        this.leaveTraining();
        this.cleanTour();
      }),
    );
    this.popover.append(nav);
    this.outline = el('div');
    this.outline.className = 'learning-spotlight';
    this.outline.setAttribute('aria-hidden', 'true');
    document.body.append(this.outline, this.popover);
    this.findTarget();
    this.position();
  }
  findTarget() {
    this.target?.classList.remove('learning-target');
    this.observer.disconnect();
    this.target = lessonTarget(this.current.target).element;
    if (this.target) {
      this.target.classList.add('learning-target');
      this.observer.observe(this.target);
    }
    if (this.popover) this.observer.observe(this.popover);
  }
  position() {
    if (!this.popover || this.positionFrame) return;
    this.positionFrame = requestAnimationFrame(() => {
      this.positionFrame = 0;
      if (!this.popover) return;
      const target = this.target?.getBoundingClientRect(),
        valid =
          target && target.width > 0 && target.height > 0 && target.bottom > 0 && target.top < innerHeight;
      this.note.textContent = valid ? '' : lessonText(this.current, this.locale).context || this.text.missing;
      this.outline.hidden = !valid;
      if (valid)
        Object.assign(this.outline.style, {
          left: Math.max(0, target.left - 3) + 'px',
          top: Math.max(0, target.top - 3) + 'px',
          width: Math.min(innerWidth, target.width + 6) + 'px',
          height: Math.min(innerHeight, target.height + 6) + 'px',
        });
      const box = this.popover.getBoundingClientRect(),
        right = valid && target.right + box.width + 18 < innerWidth,
        left = right
          ? target.right + 12
          : valid && target.left > box.width + 18
            ? target.left - box.width - 12
            : Math.max(10, innerWidth - box.width - 16),
        top = valid ? Math.max(12, Math.min(innerHeight - box.height - 12, target.top)) : 12;
      this.popover.style.left = Math.min(innerWidth - box.width - 10, Math.max(10, left)) + 'px';
      this.popover.style.top = Math.max(10, top) + 'px';
    });
  }
  anchorDemo() {
    const section = el('section'),
      demo = el('div'),
      marker = el('div', 'A'),
      grid = el('div'),
      output = el('code');
    demo.className = 'learning-anchor-demo';
    marker.className = 'learning-anchor-marker';
    demo.append(marker);
    grid.className = 'learning-anchor-grid';
    for (const [index, anchor] of [
      'top_left',
      'top_middle',
      'top_right',
      'left_middle',
      'center',
      'right_middle',
      'bottom_left',
      'bottom_middle',
      'bottom_right',
    ].entries()) {
      const button = this.button('•', () => {
        const x = (index % 3) * 50,
          y = Math.floor(index / 3) * 50;
        Object.assign(marker.style, { left: x + '%', top: y + '%', transform: `translate(${-x}%,${-y}%)` });
        output.textContent = 'anchor_from = anchor_to = ' + anchor;
      });
      button.title = anchor;
      button.setAttribute('aria-label', anchor);
      grid.append(button);
    }
    section.append(el('h3', this.text.demo), demo, grid, output);
    return section;
  }
  prepareExercise() {
    this.leaveTraining();
    this.steps = new Set();
    this.exerciseComplete = false;
    this.training = this.host.training(this.current.exercise);
    this.training.eventBaseline = new Set(this.host.interactions?.events || []);
    if (this.current.exercise === 'variables') {
      this.popover.classList.add('learning-callout-compact');
      this.popover.querySelector('.learning-compact-toggle').textContent =
        this.locale === 'pt-BR' ? 'Expandir dica' : 'Expand tip';
    }
    this.progress.state.exercise[this.current.id] = { started: true };
    this.progress.save();
    this.checkExercise();
    this.findTarget();
    this.position();
  }
  checkExercise() {
    if (!this.exerciseStatus || !this.current?.exercise) return;
    const t = this.text,
      kind = this.current?.exercise,
      document = this.host.document(),
      active = this.training && document === this.training.document;
    let tasks = [];
    if (kind === 'button') {
      const nodes = active && document.valid ? walk(document.data) : [],
        node = nodes.find(n => n.value.type === 'button'),
        labels = nodes.filter(
          n =>
            n.value.type === 'label' &&
            node &&
            n.path.slice(0, node.path.length).join('/') === node.path.join('/'),
        );
      if (node) this.steps.add(0);
      if (node && this.host.selection()?.key === JSON.stringify(node.path)) this.steps.add(1);
      if (node && JSON.stringify(node.value.size) !== JSON.stringify([120, 24])) this.steps.add(2);
      if (labels.some(n => !['Botão', 'Button', ''].includes(n.value.text))) this.steps.add(3);
      if (node && node.value.button_mappings?.some(b => b.to_button_id)) this.steps.add(4);
      tasks = t.button.map((label, index) => ({ label, done: this.steps.has(index) }));
    } else if (kind === 'variables') {
      const value = document.data?.main?.$training_surface;
      if (active && !this.host.variables?.().panel.hidden) this.steps.add(0);
      if (active && typeof value === 'string' && value !== 'textures/ui/white') this.steps.add(1);
      if (this.steps.has(1) && document.data?.main?.controls?.[0]?.card?.texture === '$training_surface')
        this.steps.add(2);
      const labels =
        this.locale === 'pt-BR'
          ? [
              'Abrir a Central de Variáveis e Definições',
              'Alterar $training_surface pelo editor visual',
              'Manter a referência $training_surface no controle',
            ]
          : [
              'Open Variables and Definitions',
              'Change $training_surface using the visual editor',
              'Retain the $training_surface reference in the control',
            ];
      tasks = labels.map((label, index) => ({ label, done: this.steps.has(index) }));
    } else if (
      kind === 'action-keyframes' ||
      kind === 'action-animation' ||
      kind === 'action-toggle' ||
      kind === 'action-transitions' ||
      kind === 'action-advanced'
    ) {
      const toggle = this.host.scene?.().items.find(n => n.runtimeName === 'toggle_menu'),
        debug = this.host.actionDebug?.();
      tasks = active
        ? actionTrainingTasks(document.data, kind, {
            events: (this.host.interactions?.events || []).filter(
              event => !this.training?.eventBaseline?.has(event),
            ),
            checked: toggle ? this.host.interactions?.state(toggle.key).checked : undefined,
            debugged: !!(
              debug?.open &&
              debug.document === document &&
              debug.model?.events?.some(event => event.receivers?.length >= 2)
            ),
            steps: this.steps,
            english: this.locale !== 'pt-BR',
          })
        : [];
    } else if (kind === 'animation') {
      const a = this.host.animation?.(),
        track = a?.track,
        points = track?.model.points || [];
      if (active && a?.active) this.steps.add(0);
      if (points[0]?.time === 0 && points[0].value?.[0] < 0) this.steps.add(1);
      if (points.at(-1)?.time > 0.01 && points.at(-1).time <= 0.31) this.steps.add(2);
      if (track?.attached) this.steps.add(3);
      if (active && a?.active && this.host.playback?.running) this.steps.add(4);
      const labels =
        this.locale === 'pt-BR'
          ? [
              'Abrir o workspace de Animações',
              'Mover o keyframe inicial para a esquerda pelo preview',
              'Ajustar o último keyframe para 0,3 s',
              'Aplicar a animação ao botão',
              'Reproduzir a entrada no relógio compartilhado',
            ]
          : [
              'Open the Animations workspace',
              'Move the initial keyframe left in the preview',
              'Set the final keyframe to 0.3 s',
              'Apply the animation to the button',
              'Play the entrance using the shared clock',
            ];
      tasks = labels.map((label, index) => ({ label, done: this.steps.has(index) }));
    } else {
      let done = false;
      if (active) {
        if (kind === 'comma' || kind === 'braces') done = document.valid;
        else if (kind === 'reference') done = document.valid && referencesResolve(document.data, this.host);
        else if (kind === 'runtime')
          done =
            document.valid &&
            typeof this.host.values()['#training_caption'] === 'string' &&
            this.host.values()['#training_caption'].length > 0;
      }
      tasks = [
        { label: kind === 'reference' ? t.reference : kind === 'runtime' ? t.runtime : t.correct, done },
      ];
    }
    this.exerciseComplete = !!(active && tasks.length > 0 && tasks.every(task => task.done));
    const signature = JSON.stringify([
      kind,
      this.locale,
      active,
      tasks.map(task => task.done),
      !!this.training,
    ]);
    if (this.exerciseSignature === signature) return;
    this.exerciseSignature = signature;
    this.exerciseStatus.replaceChildren(
      el('p', this.exerciseComplete ? t.done : t.pending),
      ...tasks.map(task => el('p', (task.done ? '✓ ' : '○ ') + task.label)),
    );
    if (this.training)
      this.exerciseStatus.append(
        this.button(t.return, () => {
          this.leaveTraining();
          this.checkExercise();
        }),
      );
    if (this.next) this.next.disabled = !this.exerciseComplete;
  }
  leaveTraining() {
    if (this.training) {
      this.host.returnTraining(this.training);
      this.training = null;
    }
    this.exerciseComplete = false;
  }
  recordActivation(item) {
    const kind = this.current?.exercise,
      document = this.host.document();
    if (
      !this.training ||
      document !== this.training.document ||
      !['action-toggle', 'action-advanced'].includes(kind) ||
      item?.runtimeName !== 'toggle_menu'
    )
      return;
    actionTrainingTasks(document.data, kind, {
      checked: this.host.interactions?.state(item.key).checked,
      steps: this.steps,
    });
  }
  notify() {
    if (!this.popover || !this.training || this.notifyTimer) return;
    this.notifyTimer = setTimeout(() => {
      this.notifyTimer = 0;
      this.checkExercise();
    }, 120);
  }
  languageChanged() {
    if (this.dialog.open) this.open();
    else if (this.popover) this.renderTour();
  }
}
