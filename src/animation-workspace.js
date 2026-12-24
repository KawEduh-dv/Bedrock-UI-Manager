import { easingPicker, keyframeEasing } from './animation-easing-picker.js';
import { drawAnimationGraph } from './animation-graph.js';
import { leadingDelay, setLeadingDelay, toggleWait } from './animation-delay.js';
import { animationDefinitionEntries } from './animation-definitions.js';
import { renameDefinitionText } from './animation-rename.js';
import { unsimulatedAnimationFields } from './animation-diagnostics.js';
import { defaultEndpoints, formatEndpoint, hasEndpoints, parseEndpoint } from './animation-endpoints.js';
import {
  animationTrackGroups,
  animationChannels,
  groupKeyframes,
  trackGroupHeight,
  trackGroupOffset,
  timelineRowHeights,
} from './animation-track-groups.js';
import { animationEventDialog } from './animation-event-dialog.js';
import { presentNumericInput } from './numeric-presentation.js';
import { animationPresets, animationPreset } from './animation-presets.js';
import { animationResizeValues } from './animation-resize.js';
import { dragRect } from './drag.js';
import {
  keyframePropertyTypes,
  propertyKeyframeEdit,
  animationDragStarted,
} from './animation-property-edit.js';
import { nudgeOffset } from './offset-nudge.js';
import {
  spriteInspector as renderSpriteInspector,
  paintSpriteFrame,
  spriteDraft,
} from './sprite-inspector.js';
import { playbackPoints, isMirroredTimeline } from './timeline-modes.js';
import { commandIcon } from './workspace-chrome.js';
import { ToolbarOverflow } from './toolbar-overflow.js';
import { definitionPatches } from './definition-patches.js';
import { guideCandidates } from './smart-guides.js';
import { projectAnimationProperties } from './layout.js';
import { animationRemoval, removalChoices } from './animation-removal.js';
import { fadeChildrenProperties } from './fade-children.js';
import { historyShortcut } from './history-shortcut.js';
import { replacePlayback } from './playback-running.js';
import { ownDefinitionFields } from './inherited-definition.js';
import {
  animationAttachmentProperties,
  competingAnimations,
  animationDetachmentProperties,
  animationReferences,
  referencedProperties,
  sameAnimation,
  writtenOnControl,
} from './animation-binding.js';
import { AnimationTools as DefinitionEditor } from './animation-tools.js';
import { copiedAnimation, pastedAnimationTrack } from './animation-clipboard.js';
import {
  compileTimeline,
  timelineFromReference,
  defaultPoints,
  timelineTypes,
  sampleTimeline,
  timelineSampler,
  animationProperty,
} from './timeline.js';
import { keyframeBase } from './animation-data.js';
import {
  identifyFrames,
  insertKeyframe,
  moveKeyframes,
  copyKeyframes,
  pasteKeyframes,
  deleteKeyframes,
  scaleKeyframes,
} from './timeline-edit.js';
import { uniqueName } from './operations.js';
import { chainSegmentNames, definitionKey, shortName, unreferencedDefinitions } from './animation-chain.js';
import { timelineDuration, snapTimelineTime } from './animation-timeline.js';
import { AnimationRuntime } from './animation-runtime.js';
import { spriteFrames } from './sprite-resource.js';
import { evaluate } from './expression.js';
import { layoutConstraints } from './layout-constraints.js';
const el = (tag, text) => {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  return n;
};
import { easingNames as easeNames } from './ui-constants.js';
const animatedReferences = node => animationReferences(node.raw, node.vars);
// Textura e tamanho do quadro são do controle: entra só o que difere do que está escrito nele,
// e não do que a prévia da faixa mostra.
function spriteControlProperties(target, track) {
  const written = property => evaluate(target.raw?.[property], target.vars),
    size = track.frameSize;
  return {
    ...(track.texture && track.texture !== written('texture') ? { texture: track.texture } : {}),
    ...(size && JSON.stringify(size) !== JSON.stringify(written('uv_size')) ? { uv_size: [...size] } : {}),
  };
}
// Aviso de vínculo novo que divide a propriedade com outra animação do controle.
function competingWarning(type, competing) {
  return animationProperty(type) === 'uv'
    ? 'O vínculo novo ocupa a propriedade uv no lugar de ' +
        competing.join(', ') +
        '; essa definição continua no arquivo.'
    : competing.join(', ') +
        ' também anima ' +
        animationProperty(type) +
        ' no mesmo evento; as animações rodam juntas.';
}
export class AnimationTools {
  constructor(host) {
    this.host = host;
    this.runtime = new AnimationRuntime();
    this.tracks = new Map();
    this.inspectorPreview = new Map();
    this.selected = new Set();
    this.zoom = 160;
    this.fps = 60;
    this.snap = true;
    this.markers = [];
    this.expanded = new Set();
    this.collapsedControls = new Set();
    this.metrics = { gestures: 0, commits: 0, scrubs: 0 };
    this.definitionEditor = new DefinitionEditor(host);
    this.install();
  }
  targetNode(previous, scene = this.host.scene()) {
    if (!previous) return null;
    const normalize = path =>
      JSON.stringify(path.map(part => (typeof part === 'string' ? part.split('@')[0] : part)));
    const nodes = [...scene.items, ...(this.discoveryScene?.items || [])];
    return (
      nodes.find(node => node.key === previous.key) ||
      nodes.find(node => normalize(node.path) === normalize(previous.path))
    );
  }
  refreshTargets() {
    for (const track of this.tracks.values()) {
      track.target = this.targetNode(track.target);
      if (
        track.attached &&
        track.reference &&
        !animatedReferences(track.target || {}).includes(track.reference)
      ) {
        this.tracks.delete(track.id);
        if (this.activeTrack === track.id) this.activeTrack = this.tracks.keys().next().value;
      }
    }
    this.target = this.targetNode(this.target);
  }
  get track() {
    return this.tracks.get(this.activeTrack);
  }
  get previewActive() {
    return this.active && this.tracks.size > 0;
  }
  button(label, run) {
    const b = el('button', label);
    b.onclick = () => this.run(run);
    return b;
  }
  run(fn) {
    try {
      const result = fn();
      if (result?.catch) result.catch(e => this.message(e.message));
      return result;
    } catch (error) {
      this.message(error.message);
    }
  }
  message(text) {
    if (this.status) this.status.textContent = text;
  }
  install() {
    this.dock = el('section');
    this.dock.id = 'animation-workspace';
    this.dock.hidden = true;
    this.dock.classList.toggle(
      'timeline-collapsed',
      localStorage.getItem('bedrock-timeline-collapsed') === 'true',
    );
    this.dock.tabIndex = 0;
    this.dock.setAttribute('aria-label', 'Workspace de animações');
    this.dock.style.height = (Number(localStorage.getItem('bedrock-timeline-height')) || 290) + 'px';
    const separator = el('div');
    separator.className = 'animation-height-handle';
    separator.setAttribute('role', 'separator');
    separator.setAttribute('aria-label', 'Altura da timeline');
    separator.tabIndex = 0;
    separator.onpointerdown = e => {
      const y = e.clientY,
        height = this.dock.clientHeight;
      separator.setPointerCapture(e.pointerId);
      separator.onpointermove = move => {
        this.dock.style.height = Math.max(160, Math.min(innerHeight * 0.7, height + y - move.clientY)) + 'px';
        this.host.measure?.();
      };
      separator.onpointerup = () => {
        separator.onpointermove = null;
        localStorage.setItem('bedrock-timeline-height', String(this.dock.clientHeight));
      };
    };
    this.dock.append(separator);
    const toolbar = el('div');
    toolbar.className = 'animation-transport';
    this.mode = el('select');
    this.mode.setAttribute('aria-label', 'Modo de edição do preview');
    this.mode.append(new Option('Editar layout base', 'layout'), new Option('Editar keyframe', 'keyframe'));
    this.mode.value = 'keyframe';
    this.mode.onchange = () => {
      this.inspectorPreview.clear();
      this.renderInspector();
      this.host.changedPreview();
      this.message(
        this.mode.value === 'keyframe'
          ? 'Arraste no preview para editar o keyframe selecionado.'
          : 'Arraste no preview para editar o layout base.',
      );
    };
    this.playButton = this.button('▶ Reproduzir', () => this.togglePlay());
    const pause = this.button('Ⅱ Pausar', () => {
        this.host.play(false);
        this.updatePlayhead();
      }),
      stop = this.button('■ Parar', () => {
        this.host.play(false);
        this.scrub(0);
      });
    pause.id = 'animation-pause';
    this.playButton.id = 'animation-play';
    this.currentTime = el('input');
    this.currentTime.type = 'number';
    this.currentTime.step = '.001';
    this.currentTime.min = 0;
    this.currentTime.value = 0;
    this.currentTime.setAttribute('aria-label', 'Tempo atual da timeline');
    // O campo mostra frames ou segundos; scrub sempre recebe segundos, convertidos só aqui.
    this.currentTime.oninput = () => (this.currentTimeDraft = true);
    this.currentTime.onchange = () => {
      this.currentTimeDraft = false;
      const value = Number(this.currentTime.value);
      this.scrub(this.units.value === 'frames' ? value / this.fps : value);
    };
    this.units = el('select');
    this.units.setAttribute('aria-label', 'Unidade temporal');
    this.units.append(new Option('Segundos', 'seconds'), new Option('Frames', 'frames'));
    this.units.onchange = () => this.updatePlayhead();
    this.fpsInput = el('input');
    this.fpsInput.type = 'number';
    this.fpsInput.min = 1;
    this.fpsInput.max = 240;
    this.fpsInput.value = this.fps;
    this.fpsInput.setAttribute('aria-label', 'FPS de edição');
    this.fpsInput.onchange = () => {
      this.fps = Math.min(240, Math.max(1, Number(this.fpsInput.value) || 60));
      this.renderTracks();
    };
    this.zoomInput = el('input');
    this.zoomInput.type = 'range';
    this.zoomInput.min = 30;
    this.zoomInput.max = 1600;
    this.zoomInput.value = this.zoom;
    this.zoomInput.setAttribute('aria-label', 'Zoom temporal');
    this.zoomInput.oninput = () => {
      this.zoom = Number(this.zoomInput.value);
      this.renderTracks();
    };
    const snap = el('input');
    snap.type = 'checkbox';
    snap.checked = true;
    snap.setAttribute('aria-label', 'Snap temporal');
    snap.onchange = () => (this.snap = snap.checked);
    const snapLabel = el('label');
    snapLabel.title = 'Snap temporal · Alt suspende durante o arraste';
    snapLabel.append(snap, ' Snap');
    const loop = el('input');
    loop.type = 'checkbox';
    this.previewLoop = loop;
    loop.setAttribute('aria-label', 'Loop da prévia');
    loop.onchange = () => (this.host.playback.loop = loop.checked);
    const loopLabel = el('label');
    loopLabel.append(loop, ' Loop');
    const fpsGroup = el('span');
    fpsGroup.className = 'animation-transport-group';
    fpsGroup.append(this.fpsInput, el('span', 'FPS'));
    toolbar.append(
      el('strong', 'TIMELINE'),
      this.playButton,
      stop,
      this.button('◀ Frame', () => this.scrub(Math.max(0, this.host.playback.time - 1 / this.fps))),
      this.button('Frame ▶', () => this.scrub(this.host.playback.time + 1 / this.fps)),
      this.currentTime,
      this.units,
      fpsGroup,
      this.zoomInput,
      snapLabel,
      loopLabel,
      this.mode,
      this.button('Ajustar tempo', () => this.fit()),
      this.button('Adicionar keyframe', () => this.insert()),
      this.button('Recolher / expandir timeline', () => {
        const collapsed = this.dock.classList.toggle('timeline-collapsed');
        localStorage.setItem('bedrock-timeline-collapsed', String(collapsed));
      }),
      this.button('Maximizar timeline', () => this.host.workspace?.()?.maximize('timeline')),
      this.button('Sair de Animações', () => this.leave()),
    );
    this.autoKey = el('input');
    this.autoKey.type = 'checkbox';
    try {
      this.autoKeyPreference = localStorage.getItem('bedrock-auto-key') !== 'false';
    } catch {
      this.autoKeyPreference = true;
    }
    this.autoKey.checked = this.autoKeyPreference;
    this.autoKey.onchange = () => {
      this.autoKeyPreference = this.autoKey.checked;
      try {
        localStorage.setItem('bedrock-auto-key', String(this.autoKeyPreference));
      } catch {}
    };
    this.autoKey.setAttribute('aria-label', 'Criar keyframes automaticamente ao editar no preview');
    const autoLabel = el('label');
    autoLabel.append(this.autoKey, ' Auto-key');
    toolbar.append(autoLabel);
    for (const b of toolbar.querySelectorAll('button')) {
      const label = b.textContent,
        icon = label.includes('Reproduzir')
          ? 'simulate'
          : label.includes('Parar')
            ? 'stop'
            : label === '◀ Frame'
              ? 'previous'
              : label === 'Frame ▶'
                ? 'next'
                : label.includes('Adicionar keyframe')
                  ? 'keyframe'
                  : label.includes('Recolher')
                    ? 'collapse'
                    : label.includes('Maximizar')
                      ? 'maximize'
                      : label.includes('Sair')
                        ? 'exit'
                        : 'fit';
      this.transportLabel(b, label, icon);
      if (label === 'Sair de Animações') {
        b.hidden = true;
        b.dataset.secondaryAnimationExit = 'true';
      }
    }
    // Em janela estreita a barra fica numa linha só, e estes itens vão para o botão Mais, nesta
    // ordem. Reproduzir, Parar e Adicionar keyframe ficam sempre na barra.
    const overflowOrder = new Map([
      ['Maximizar timeline', 1],
      ['Recolher / expandir timeline', 2],
      ['Ajustar tempo', 3],
      ['Zoom temporal', 4],
      ['FPS de edição', 5],
      ['Unidade temporal', 6],
      ['Snap temporal', 7],
      ['Loop da prévia', 8],
      ['Frame ▶', 9],
      ['◀ Frame', 10],
      ['Criar keyframes automaticamente ao editar no preview', 11],
      ['Modo de edição do preview', 12],
      ['Tempo atual da timeline', 13],
    ]);
    for (const item of toolbar.children) {
      const control = item.matches('[aria-label]') ? item : item.querySelector('[aria-label]'),
        order = overflowOrder.get(control?.getAttribute('aria-label'));
      if (order) item.dataset.overflowOrder = String(order);
    }
    const more = el('button', '⋯');
    more.className = 'animation-icon-action';
    more.title = 'Mais controles da timeline';
    more.setAttribute('aria-label', 'Mais controles da timeline');
    this.transportOverflow = new ToolbarOverflow(toolbar, {
      button: more,
      label: 'Mais controles da timeline',
    });
    this.dock.append(toolbar);
    this.viewport = el('div');
    this.viewport.className = 'animation-track-scroll';
    this.tracksElement = el('div');
    this.tracksElement.className = 'animation-tracks';
    this.viewport.append(this.tracksElement);
    this.viewport.addEventListener(
      'scroll',
      () => {
        if (this.scrollFrame || this.timelineGesture || this.previewGesture) return;
        this.scrollFrame = requestAnimationFrame(() => {
          this.scrollFrame = 0;
          this.renderTracks();
        });
      },
      { passive: true },
    );
    this.dock.append(this.viewport);
    this.status = el('p');
    this.status.className = 'animation-status';
    this.dock.append(this.status);
    document.querySelector('.diagnostics').before(this.dock);
    this.left = el('section');
    this.left.id = 'animation-list';
    this.left.hidden = true;
    document.querySelector('.left').append(this.left);
    this.inspector = el('section');
    this.inspector.id = 'animation-keyframe-inspector';
    this.inspector.hidden = true;
    document.querySelector('.right').prepend(this.inspector);
    this.dock.addEventListener('keydown', e => this.keydown(e));
    this.inspector.addEventListener('keydown', e => this.keydown(e));
    this.left.addEventListener('keydown', e => this.keydown(e));
    this.viewport.addEventListener(
      'wheel',
      e => {
        if (!e.ctrlKey) return;
        e.preventDefault();
        const rect = this.viewport.getBoundingClientRect(),
          x = e.clientX - rect.left + this.viewport.scrollLeft,
          old = this.zoom;
        this.zoom = Math.max(30, Math.min(1600, this.zoom * Math.exp(-e.deltaY * 0.002)));
        this.zoomInput.value = this.zoom;
        this.renderTracks();
        this.viewport.scrollLeft = (x * this.zoom) / old - e.clientX + rect.left;
      },
      { passive: false },
    );
    this.resizeObserver = new ResizeObserver(() => {
      if (!this.active) return;
      this.transportOverflow.fit();
      this.host.measure?.();
    });
    this.resizeObserver.observe(this.dock);
  }
  open(target = this.host.selection()) {
    if (this.active) {
      if (target && target.key !== this.target?.key) {
        this.target = target;
        this.renderList();
      }
      return;
    }
    if (!this.host.document().data) throw Error('Corrija o JSON primeiro.');
    this.playbackBefore = structuredClone(this.host.playback);
    this.owner = this.host.document();
    if (/(?:^|[\\/])_(?:global_variables|ui_defs)\.json$/i.test(this.owner.name)) {
      this.message('Este documento usa a Central de Variáveis e Definições.');
      return;
    }
    this.markerKey =
      'bedrock-animation-markers|' + (this.owner.path || this.owner.name) + '|' + this.owner.data.namespace;
    try {
      this.markers = JSON.parse(localStorage.getItem(this.markerKey) || '[]')
        .filter(value => Number.isFinite(value) && value >= 0 && value <= 3600)
        .slice(0, 100);
    } catch {
      this.markers = [];
    }
    target ??=
      this.host.scene().items.find(n => n.value.type === 'button' && !n.hidden) ||
      this.host.scene().items.find(n => ['image', 'label'].includes(n.value.type) && !n.hidden) ||
      this.host.scene().items[0];
    this.target = target;
    this.workspaceBefore = this.host.workspace?.()?.state && structuredClone(this.host.workspace().state);
    if (this.workspaceBefore) {
      const w = this.host.workspace();
      w.state = {
        ...w.state,
        hidden: { ...w.state.hidden, left: false, right: false, bottom: true },
        maximized: null,
        view: 'visual',
      };
      w.apply();
    }
    this.interactionBefore = document.getElementById('interact')?.checked;
    if (document.getElementById('interact')) document.getElementById('interact').checked = false;
    const variables = document.querySelector('.variable-studio');
    if (variables) variables.hidden = true;
    this.host.cancelDrawing?.();
    this.active = true;
    this.autoKey.checked = this.autoKeyPreference;
    this.updateModeButton();
    this.dock.hidden = this.left.hidden = this.inspector.hidden = false;
    document.body.classList.add('animation-workspace-active');
    this.ownerRevision = this.owner.revision;
    this.tracks.clear();
    this.runtime.clear();
    this.unparsed = new Map();
    this.discoveryScene = this.host.animationScene?.() || this.host.scene();
    let count = 0;
    for (const node of this.discoveryScene?.items || this.host.scene().items)
      for (const ref of animatedReferences(node)) {
        const id = node.key + '|' + ref;
        if (this.tracks.has(id)) continue;
        try {
          this.addTrack(ref, node, false);
          count++;
        } catch (error) {
          this.noteUnparsed(ref, node, error);
        }
      }
    this.discoverUnlinked();
    this.renderList();
    if (this.tracks.size) {
      const match =
        [...this.tracks.values()].find(t => t.target?.key === target?.key) ||
        this.tracks.values().next().value;
      this.activate(match.id);
    } else if (!this.unparsed?.size) {
      const draft = this.newAnimation('offset');
      draft.placeholder = true;
    }
    this.fit();
    this.host.changedPreview();
    this.host.measure?.();
  }
  transportLabel(button, label, icon) {
    button.title = label;
    button.setAttribute('aria-label', label);
    button.classList.add('animation-icon-action');
    const caption = el('span', label);
    caption.className = 'studio-command-caption';
    button.replaceChildren(commandIcon(icon), caption);
  }
  updateModeButton() {
    const tab = document.getElementById('animations-tab');
    if (tab) {
      tab.textContent = 'Animação';
      tab.title = 'Modo Animação';
      const design = document.getElementById('design-tab');
      if (design) {
        design.setAttribute('aria-pressed', String(!this.active));
        design.classList.toggle('active', !this.active);
        design.title = 'Modo Design';
      }
      tab.setAttribute('aria-pressed', String(!!this.active));
      tab.classList.toggle('active', !!this.active);
    }
  }
  // Faixas com configuração de spritesheet que ainda não foi para o JSON (ANIM-37, D3, D91).
  pendingSprite() {
    return [...this.tracks.values()].filter(track => track.spritePending).map(track => track.name);
  }
  setSpritePending(track, pending) {
    if (!!track.spritePending === !!pending) return;
    if (pending) track.spritePending = true;
    else delete track.spritePending;
    this.host.pendingChanged?.();
  }
  // Pedido de sair do modo Animação: o que ainda não foi gravado só se perde com um sim.
  leave() {
    const pending = this.pendingSprite(),
      t = text => this.host.translate?.(text) ?? text;
    if (
      pending.length &&
      !confirm(
        t(
          'A configuração da spritesheet ainda não foi aplicada ao JSON. Sair do modo Animação e descartá-la?',
        ) +
          '\n\n' +
          pending.join(', '),
      )
    )
      return false;
    this.close();
    return true;
  }
  close() {
    for (const track of this.tracks.values()) this.setSpritePending(track, false);
    this.host.finishNudge?.();
    if (this.previewGesture) this.endPreviewGesture(true);
    this.inspectorPreview.clear();
    this.rememberModes();
    this.active = false;
    this.runtime.clear();
    this.autoKey.checked = false;
    this.updateModeButton();
    if (document.getElementById('interact'))
      document.getElementById('interact').checked = !!this.interactionBefore;
    this.host.play(false);
    if (this.playbackBefore) {
      replacePlayback(this.host.playback, { ...this.playbackBefore, running: false });
    } else this.host.playback.loop = false;
    this.host.restoredPlayback?.();
    this.transportOverflow.close();
    this.dock.hidden = this.left.hidden = this.inspector.hidden = true;
    document.body.classList.remove('animation-workspace-active');
    this.closeContext();
    if (this.workspaceBefore) {
      const workspace = this.host.workspace?.();
      if (workspace) {
        workspace.state = this.workspaceBefore;
        workspace.apply();
      }
    }
    if (this.owner === this.host.document()) {
      this.host.changedPreview();
      this.host.restoreInspector?.();
    }
  }
  modeKey(reference) {
    return (this.owner.path || this.owner.name) + '|' + reference;
  }
  rememberModes() {
    try {
      const saved = JSON.parse(localStorage.getItem('bedrock-animation-modes') || '{}');
      for (const track of this.tracks.values())
        if (track.reference && track.model.playback_mode) {
          const key = this.modeKey(track.reference);
          delete saved[key];
          saved[key] = track.model.playback_mode;
        }
      const entries = Object.entries(saved).slice(-200);
      localStorage.setItem('bedrock-animation-modes', JSON.stringify(Object.fromEntries(entries)));
    } catch {}
  }
  noteUnparsed(reference, target, error) {
    this.unparsed ??= new Map();
    this.unparsed.set((target?.key || 'unlinked') + '|' + reference, {
      reference,
      target,
      error: error.message,
    });
  }
  discoverUnlinked() {
    for (const [name, value] of Object.entries(this.owner.data)) {
      if (
        !value ||
        typeof value !== 'object' ||
        Array.isArray(value) ||
        (!value.anim_type && !name.includes('@'))
      )
        continue;
      const reference = '@' + this.owner.data.namespace + '.' + name.split('@')[0];
      if (
        [...this.tracks.values()].some(
          t =>
            t.reference === reference ||
            t.model.chain?.some(
              part => part.data === this.owner.data && part.name.split('@')[0] === name.split('@')[0],
            ),
        )
      )
        continue;
      try {
        const found = this.host.registry.lookup(reference.slice(1), this.owner.data);
        if (found && this.host.registry.resolve(found.name, found.value, found.data).value.anim_type)
          this.addTrack(reference, null, false);
      } catch (error) {
        this.noteUnparsed(reference, null, error);
      }
    }
  }
  addTrack(reference, target, activate = true) {
    const context = target?.context || this.owner.data,
      model = timelineFromReference(reference, this.host.registry, context, target?.vars || {});
    if (!model.type) throw Error('A referência não é uma animação.');
    try {
      const saved = JSON.parse(localStorage.getItem('bedrock-animation-modes') || '{}')[
        this.modeKey(reference)
      ];
      if (saved === 'mirror' && isMirroredTimeline(model.points)) model.playback_mode = 'mirror';
    } catch {}
    if (!['flip_book', 'aseprite_flip_book'].includes(model.type))
      model.points = identifyFrames(model.points);
    const first = model.chain[0],
      same = first.data === this.owner.data,
      name = same
        ? first.name.split('@')[0]
        : uniqueName(
            first.name.split('@')[0] + '_copy',
            new Set([...Object.keys(this.owner.data), ...[...this.tracks.values()].map(t => t.name)]),
          ),
      id = (target?.key || 'unlinked') + '|' + reference;
    const shared = same && [...this.tracks.values()].find(t => t.reference === reference && !t.external);
    if (shared) model.points = shared.model.points;
    const track = {
      id,
      name,
      reference,
      model: shared?.model || model,
      target,
      source: first,
      external: !same,
      attached: !!target && animatedReferences(target).includes(reference),
      collapsed: false,
      generatedNames: new Set(
        model.chain.filter(d => d.data === this.owner.data).map(d => d.name.split('@')[0]),
      ),
    };
    this.tracks.set(id, track);
    if (activate) this.activate(id);
    return track;
  }
  activate(id, { inspect = false } = {}) {
    if (inspect) this.inspectorTab = 'animation';
    this.activeTrack = id;
    this.selected = new Set(this.track?.model.points?.[0] ? [this.track.model.points[0].id] : []);
    // Seleciona antes de desenhar: se o desenho falhar, lista e controle selecionado continuam de acordo.
    if (this.track?.target) this.host.select?.(this.track.target);
    this.renderList();
    this.renderTracks();
    this.revealTrack(id);
    this.renderInspector();
    this.host.changedPreview();
  }
  // Rola a timeline na vertical até a faixa, também quando ela ainda não foi desenhada (lista virtual).
  revealTrack(id = this.activeTrack) {
    if (!this.active || !this.viewport) return;
    const view = this.viewport,
      header = timelineRowHeights.ruler,
      find = () =>
        [...this.tracksElement.querySelectorAll('[data-track-group]')].find(n => n.dataset.trackGroup === id);
    let group = find();
    if (!group) {
      const offset = trackGroupOffset(this.tracks.values(), this.collapsedControls, id);
      if (!offset) return;
      view.scrollTop = Math.max(0, offset.top - header);
      this.renderTracks();
      group = find();
      if (!group) return;
    }
    const top = group.offsetTop,
      bottom = top + group.offsetHeight;
    if (top < view.scrollTop + header) view.scrollTop = Math.max(0, top - header);
    else if (bottom > view.scrollTop + view.clientHeight)
      view.scrollTop = Math.max(0, Math.min(top - header, bottom - view.clientHeight));
  }
  animationName(type, target) {
    return (
      String(target?.runtimeName || target?.name || 'control')
        .split('@')[0]
        .replace(/[^a-zA-Z0-9_]/g, '_') +
      '_anim_' +
      type
    );
  }
  syncSelection(target) {
    if (!this.active || !target || this.target?.key === target.key) return;
    this.target = target;
    this.inspectorPreview.clear();
    if (this.track?.target?.key !== target.key) this.inspectorTab = 'control';
    this.renderInspector();
    const controls = this.left.querySelector('select[aria-label="Controle da animação"]');
    if (controls) controls.value = target.key;
  }
  newAnimation(type = 'offset', selectedTarget) {
    if (!this.active) return this.open();
    const target = selectedTarget || this.host.selection() || this.target;
    if (!target)
      throw Error('Selecione um controle no preview ou na hierarquia antes de criar uma animação.');
    this.target = target;
    const name = uniqueName(
        this.animationName(type, target),
        new Set([...Object.keys(this.owner.data), ...[...this.tracks.values()].map(t => t.name)]),
      ),
      sprite = ['flip_book', 'aseprite_flip_book'].includes(type)
        ? spriteDraft(
            type,
            target,
            this.host.assets.textureMetadata?.(target.value?.texture),
            this.host.assets.images?.get(target.value?.texture),
          )
        : null,
      points = sprite ? [] : defaultPoints(type),
      raw = this.propertyValues(target)[animationProperty(type)],
      // default, fill, %sm ou variável não interpolam: os keyframes partem do tamanho medido.
      base =
        raw !== undefined && !String(raw).startsWith('@')
          ? keyframeBase(type, raw, type === 'size' ? [target.w, target.h] : undefined)
          : undefined;
    if (!sprite && base !== undefined) points.forEach(p => (p.value = structuredClone(base)));
    const model = {
        type,
        points: identifyFrames(points),
        resettable: true,
        playback_mode: 'hold',
        play_event: '',
        flipbook: sprite?.flipbook || { initial_uv: [0, 0], frame_count: 4, fps: 8, frame_step: 16 },
      },
      id = target.key + '|new:' + name,
      track = {
        id,
        name,
        model,
        target,
        reference: null,
        autoAttach: true,
        generatedNames: new Set(),
        ...(sprite ? { frameSize: sprite.frameSize, spriteEdited: sprite.spriteEdited } : {}),
      };
    const previous = this.activeTrack;
    this.tracks.set(id, track);
    this.activeTrack = id;
    this.selected = new Set(model.points[0] ? [model.points[0].id] : []);
    try {
      this.renderList();
      this.renderTracks();
      this.revealTrack(id);
      this.renderInspector();
    } catch (error) {
      // Faixa que não abre não fica para trás como rascunho.
      this.tracks.delete(id);
      this.activeTrack = this.tracks.has(previous) ? previous : this.tracks.keys().next().value;
      this.run(() => {
        this.renderList();
        this.renderTracks();
        this.renderInspector();
      });
      throw error;
    }
    this.message(
      'Nova faixa em rascunho. Editar um keyframe cria a definição e o vínculo nativo no controle; abrir a timeline não altera o JSON.',
    );
    return track;
  }
  createDialog() {
    const dialog = el('dialog');
    dialog.className = 'studio-tool animation-create-dialog';
    dialog.setAttribute('aria-label', 'Nova animação');
    const fields = {};
    dialog.append(el('h2', 'Nova animação'));
    for (const [key, label, value, type, choices] of [
      [
        'name',
        'Nome',
        uniqueName(
          this.animationName('offset', this.host.selection() || this.target),
          new Set([
            ...Object.keys(this.owner.data),
            ...[...this.tracks.values()].filter(t => !t.placeholder).map(t => t.name),
          ]),
        ),
        'text',
      ],
      ['type', 'Tipo', 'offset', 'text', timelineTypes],
      ['from', 'De', '', 'text'],
      ['to', 'Para', '', 'text'],
      ['duration', 'Duração (s)', 1, 'number'],
      ['play_event', 'Evento de início', '', 'text'],
      ['reset_event', 'Evento de reset', '', 'text'],
      ['end_event', 'Evento final', '', 'text'],
      ['easing', 'Easing', 'out_quad', 'text', easeNames],
    ]) {
      const field = this.field(label, value, () => {}, type, choices);
      fields[key] = field.input;
      dialog.append(field.wrap);
    }
    const preset = el('select');
    preset.setAttribute('aria-label', 'Preset de animação');
    preset.append(new Option('Personalizada', ''));
    for (const row of animationPresets)
      preset.append(new Option(this.host.translate?.(row.name) || row.name, row.id));
    preset.onchange = () => {
      const row = animationPresets.find(row => row.id === preset.value);
      fields.type.disabled = !!row;
      fields.from.disabled = fields.to.disabled = !!row;
      if (row) {
        fields.type.value = row.type;
        fields.duration.value = row.duration;
      }
    };
    dialog.prepend(preset, el('label', 'Preset de animação'));
    const target = el('select');
    target.setAttribute('aria-label', 'Controle de destino');
    for (const node of this.host.scene().items.filter(node => node.key && node.w > 0 && node.h > 0))
      target.append(new Option(node.runtimeName || node.name, node.key));
    target.value = this.target?.key || this.host.selection()?.key || '';
    dialog.append(
      el('label', 'Controle de destino'),
      target,
      el(
        'p',
        'Eventos vazios preservam a inicialização nativa. Loop e transporte da prévia não são exportados como comportamento da tela.',
      ),
    );
    const error = el('p');
    dialog.append(
      error,
      this.button('Criar e aplicar', () => {
        // Uma criação que falha não deixa faixa em rascunho para trás.
        const previous = this.activeTrack;
        let created;
        try {
          const name = fields.name.value.trim(),
            duration = Number(fields.duration.value);
          if (
            !/^[A-Za-z_][\w]*$/.test(name) ||
            Object.keys(this.owner.data).some(key => shortName(key) === name) ||
            [...this.tracks.values()].some(t => !t.placeholder && t.name === name)
          )
            throw Error('Escolha um nome válido e exclusivo.');
          if (!(duration > 0 && duration <= 3600)) throw Error('Duração deve estar entre 0 e 3600 s.');
          const node = this.host.scene().items.find(n => n.key === target.value);
          if (!node) throw Error('Selecione o controle de destino.');
          this.host.select(node);
          this.target = node;
          const prepared = preset.value
            ? animationPreset(preset.value, { offset: this.propertyValues(node).offset, duration })
            : null;
          for (const [id, draft] of this.tracks)
            if (draft.placeholder && !draft.reference && !draft.inspectorOwned) this.tracks.delete(id);
          const type = prepared?.type || fields.type.value,
            endpoints =
              !prepared && hasEndpoints(type)
                ? [parseEndpoint(type, fields.from.value, 'De'), parseEndpoint(type, fields.to.value, 'Para')]
                : null;
          const track = (created = this.newAnimation(type));
          if (prepared) {
            track.model = { ...track.model, ...prepared, points: identifyFrames(prepared.points) };
            this.selected = new Set([track.model.points[0].id]);
          }
          this.inspectorTab = 'control';
          track.name = name;
          track.inspectorOwned = true;
          track.model.points.forEach((p, i) => {
            if (!prepared) {
              p.time = i ? duration : 0;
              p.easing = fields.easing.value;
              if (endpoints) p.value = structuredClone(endpoints[i ? 1 : 0]);
            }
          });
          for (const key of ['play_event', 'reset_event', 'end_event'])
            track.model[key] = fields[key].value.trim();
          this.commit(true);
          this.fit();
          this.revealTrack(track.id);
          this.renderInspector();
          dialog.close();
          dialog.remove();
          this.scrub(duration);
          this.message(
            [
              ...(this.lastAttachWarnings || []),
              this.autoKey.checked
                ? 'Edite o elemento no preview ou no Inspector. O keyframe final está selecionado.'
                : 'O keyframe final está selecionado. Ative Auto-key para gravar alterações do preview.',
            ].join(' '),
          );
        } catch (e) {
          if (created && !created.reference && this.tracks.get(created.id) === created) {
            this.tracks.delete(created.id);
            this.activeTrack = this.tracks.has(previous) ? previous : this.tracks.keys().next().value;
            this.run(() => {
              this.renderList();
              this.renderTracks();
              this.renderInspector();
            });
          }
          error.textContent = e.message;
        }
      }),
      this.button('Cancelar', () => {
        dialog.close();
        dialog.remove();
      }),
    );
    const heading = dialog.querySelector('h2'),
      presetLabel = [...dialog.querySelectorAll(':scope>label')].find(
        n => n.textContent === 'Preset de animação',
      ),
      targetLabel = target.previousElementSibling;
    presetLabel?.remove();
    targetLabel?.remove();
    const primary = el('section'),
      advanced = el('details'),
      summary = el('summary', 'Eventos e opções avançadas'),
      footer = el('footer'),
      presetField = el('label', 'Preset de animação'),
      targetField = el('label', 'Controle de destino');
    primary.className = 'animation-create-fields';
    presetField.append(preset);
    targetField.append(target);
    targetField.className = 'animation-target-field';
    presetField.className = 'animation-target-field';
    // Início, fim e curva ficam à vista: sem eles a animação nasce parada (1 para 1).
    primary.append(
      targetField,
      fields.type.parentElement,
      fields.from.parentElement,
      fields.to.parentElement,
      fields.duration.parentElement,
      fields.easing.parentElement,
      presetField,
    );
    advanced.append(
      summary,
      fields.name.parentElement,
      ...['play_event', 'reset_event', 'end_event'].map(key => fields[key].parentElement),
    );
    for (const button of [...dialog.querySelectorAll(':scope>button')]) {
      this.transportLabel(button, button.textContent, button.textContent === 'Cancelar' ? 'close' : 'new');
      if (button.getAttribute('aria-label') === 'Criar e aplicar') button.classList.add('primary');
      footer.append(button);
    }
    const note = [...dialog.querySelectorAll(':scope>p')].find(n => n !== error);
    if (note) advanced.append(note);
    const hint = el(
      'p',
      'Escolha o elemento e a propriedade. Depois, mova a agulha e edite no preview ou no Inspector.',
    );
    hint.className = 'animation-create-hint';
    let automaticName = fields.name.value;
    const updateName = () => {
      if (fields.name.value !== automaticName) return;
      const node = this.host.scene().items.find(n => n.key === target.value);
      automaticName = uniqueName(
        this.animationName(fields.type.value, node),
        new Set([
          ...Object.keys(this.owner.data),
          ...[...this.tracks.values()].filter(t => !t.placeholder).map(t => t.name),
        ]),
      );
      fields.name.value = automaticName;
    };
    // De e Para partem do valor atual do controle; o que a pessoa digitou não é trocado.
    const automatic = { from: '', to: '' };
    const updateEndpoints = () => {
      const type = fields.type.value,
        node = this.host.scene().items.find(n => n.key === target.value),
        visible = hasEndpoints(type);
      fields.from.parentElement.hidden = fields.to.parentElement.hidden = !visible;
      if (!visible || !node) return;
      const raw = this.propertyValues(node)[animationProperty(type)],
        base =
          raw !== undefined && !String(raw).startsWith('@')
            ? keyframeBase(type, raw, type === 'size' ? [node.w, node.h] : undefined)
            : undefined,
        [first, last] = defaultPoints(type),
        values = defaultEndpoints(type, base, { from: first.value, to: last.value });
      for (const key of ['from', 'to'])
        if (fields[key].value === automatic[key]) {
          automatic[key] = formatEndpoint(values[key]);
          fields[key].value = automatic[key];
        }
    };
    const changeType = () => {
      // Trocar a propriedade troca também os valores que ainda são os automáticos.
      automatic.from = fields.from.value;
      automatic.to = fields.to.value;
      updateName();
      updateEndpoints();
    };
    target.onchange = () => {
      updateName();
      updateEndpoints();
    };
    fields.type.onchange = changeType;
    fields.from.setAttribute('aria-label', 'Valor inicial (De)');
    fields.to.setAttribute('aria-label', 'Valor final (Para)');
    fields.from.placeholder = fields.to.placeholder = 'ex.: 0 ou 10, 20';
    fields.easing.setAttribute('aria-label', 'Curva (easing)');
    fields.easing.parentElement.firstChild.textContent = 'Curva';
    const changePreset = preset.onchange;
    preset.onchange = () => {
      changePreset();
      changeType();
    };
    fields.type.setAttribute('aria-label', 'Propriedade animada');
    fields.type.parentElement.firstChild.textContent = 'Propriedade';
    const labels = {
      offset: 'Posição',
      size: 'Tamanho',
      alpha: 'Opacidade',
      color: 'Cor',
      uv: 'Recorte UV',
      clip: 'Progresso',
      flip_book: 'Spritesheet',
      aseprite_flip_book: 'Aseprite',
      wait: 'Espera',
    };
    for (const option of fields.type.options) option.textContent = labels[option.value] || option.value;
    dialog.replaceChildren(heading, hint, primary, advanced, error, footer);
    updateEndpoints();
    document.body.append(dialog);
    dialog.showModal();
  }
  renderList() {
    if (!this.active) return;
    this.left.replaceChildren();
    const title = el('div', 'ANIMAÇÕES');
    title.className = 'section-title';
    const tools = el('div');
    tools.className = 'animation-list-toolbar';
    const create = this.button('＋ Nova animação', () => this.createDialog()),
      advanced = this.button('Editar definição avançada', () => {
        this.definitionEditor.open();
      });
    this.transportLabel(create, '＋ Nova animação', 'new');
    this.transportLabel(advanced, 'Editar definição avançada', 'code');
    tools.append(create, advanced);
    this.left.append(title, tools);
    const controls = el('select');
    controls.setAttribute('aria-label', 'Controle da animação');
    for (const node of this.host
      .scene()
      .items.filter(n => !n.generated && n.w > 0 && n.h > 0)
      .slice(0, 1000))
      controls.append(new Option(node.runtimeName || node.name, node.key));
    controls.value = this.target?.key || '';
    controls.onchange = () => {
      this.target = this.host.scene().items.find(n => n.key === controls.value);
      this.host.select?.(this.target);
    };
    this.left.append(controls);
    const existing = el('select');
    existing.setAttribute('aria-label', 'Aplicar animação existente');
    existing.append(new Option('Selecionar definição…', ''));
    for (const [ref] of animationDefinitionEntries(this.host.registry)) existing.append(new Option(ref, ref));
    existing.onchange = () => {
      const reference = existing.value;
      existing.value = '';
      if (reference) this.run(() => this.applyExisting('@' + reference));
    };
    this.left.append(existing);
    const search = el('input');
    search.type = 'search';
    search.placeholder = 'Buscar animação ou controle';
    search.setAttribute('aria-label', 'Buscar animação ou controle');
    search.value = this.trackSearch || '';
    this.left.append(search);
    const filter = () => {
      this.trackSearch = search.value;
      const fold = value =>
        value
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLocaleLowerCase();
      const query = fold(search.value.trim());
      for (const section of this.left.querySelectorAll('.animation-control-list-group')) {
        let visible = 0;
        for (const entry of section.querySelectorAll('.animation-list-entry')) {
          entry.hidden = !!query && !fold(entry.dataset.search).includes(query);
          if (!entry.hidden) visible++;
        }
        section.hidden = !visible;
        const body = section.querySelector('.animation-control-list-body');
        body.hidden = !query && this.collapsedControls.has(section.dataset.control);
      }
    };
    search.oninput = filter;
    for (const control of animationTrackGroups(this.tracks.values())) {
      const section = el('section');
      section.className = 'animation-control-list-group';
      section.dataset.control = control.key;
      const header = el('div');
      header.className = 'animation-control-list-header';
      const collapse = this.button('', () => this.toggleControlGroup(control.key));
      this.transportLabel(
        collapse,
        (this.collapsedControls.has(control.key) ? 'Expandir animações de ' : 'Recolher animações de ') +
          control.label,
        this.collapsedControls.has(control.key) ? 'next' : 'collapse',
      );
      collapse.setAttribute('aria-expanded', String(!this.collapsedControls.has(control.key)));
      const label = this.button(control.label, () => {
        if (control.target) this.host.select?.(control.target);
        this.target = control.target;
        this.inspectorTab = 'control';
        this.renderInspector();
      });
      label.title = control.label + ' · ' + control.tracks.length + ' faixa(s)';
      header.append(collapse, label);
      const body = el('div');
      body.className = 'animation-control-list-body';
      section.append(header, body);
      this.left.append(section);
      for (const track of control.tracks) {
        const b = this.button(track.name, () => this.activate(track.id, { inspect: true }));
        b.dataset.search = control.label + ' ' + track.name + ' ' + track.model.type;
        b.title = control.label + ' · ' + track.name;
        b.className = 'animation-list-entry' + (track.id === this.activeTrack ? ' active' : '');
        b.oncontextmenu = e => {
          e.preventDefault();
          this.activeTrack = track.id;
          this.menu(e, [
            ['Reproduzir', () => this.togglePlay()],
            ['Renomear', () => this.renameDialog()],
            ['Duplicar animação', () => this.duplicateTrack()],
            [
              'Copiar animação',
              () => {
                this.animationClipboard = copiedAnimation(track);
                this.renderList();
                this.message('Animação copiada. Selecione outro controle e use Colar animação independente.');
              },
            ],
            ['Aplicar ao controle selecionado', () => this.attach()],
            ['Mostrar controles que utilizam', () => this.showUsers()],
            ['Localizar definição JSON', () => this.openCode()],
            ['Excluir animação', () => this.removeTrack()],
          ]);
        };
        body.append(b);
      }
    }
    filter();
    for (const row of this.unparsed?.values() || []) {
      const button = this.button(
        (row.target?.runtimeName || 'Definição') + ' · ' + row.reference + ' ⚠',
        () => {
          this.definitionEditor.open();
          this.definitionEditor.select.value = row.reference.replace(/^@/, '');
          this.definitionEditor.render();
        },
      );
      button.className = 'animation-list-entry animation-native-chain';
      button.title = 'Cadeia nativa preservada · ' + row.error;
      this.left.append(button);
    }
    if (this.animationClipboard)
      this.left.append(this.button('Colar animação independente', () => this.pasteTrack()));
  }
  duration() {
    return timelineDuration(this.tracks.values());
  }
  span() {
    return Math.min(3600, Math.max(1, this.duration() * 1.15));
  }
  fit() {
    this.zoom = Math.max(30, Math.min(1600, (this.viewport.clientWidth - 200) / this.span()));
    this.zoomInput.value = this.zoom;
    // A animação inteira cabe na largura: a rolagem horizontal antiga esconderia o começo.
    this.viewport.scrollLeft = 0;
    this.renderTracks();
  }
  timeAt(event) {
    const rect = this.tracksElement.getBoundingClientRect();
    return Math.max(0, Math.min(3600, (event.clientX - rect.left - 185) / this.zoom));
  }
  snapTime(time, event) {
    return snapTimelineTime(time, this.fps, this.snap && !event?.altKey);
  }
  toggleControlGroup(key) {
    if (this.collapsedControls.has(key)) this.collapsedControls.delete(key);
    else this.collapsedControls.add(key);
    this.renderList();
    this.renderTracks();
  }
  renderTracks() {
    if (!this.active) return;
    const content = document.createDocumentFragment();
    const span = this.span(),
      width = Math.max(this.viewport.clientWidth, 185 + span * this.zoom);
    this.tracksElement.style.width = width + 'px';
    this.ruler = el('div');
    this.ruler.className = 'animation-ruler';
    const title = el('span', 'Controle / propriedade');
    title.className = 'animation-track-name';
    this.ruler.append(title);
    const step =
      [1 / 60, 1 / 30, 0.1, 0.25, 0.5, 1, 2, 5, 10, 30, 60, 300].find(v => v * this.zoom >= 55) || 300;
    const tickStart = Math.max(0, Math.floor((this.viewport.scrollLeft - 185) / this.zoom / step) * step),
      tickEnd = Math.min(span, (this.viewport.scrollLeft + this.viewport.clientWidth) / this.zoom);
    for (let time = tickStart, count = 0; time <= tickEnd && count++ < 150; time += step) {
      const mark = el(
        'span',
        this.units.value === 'frames' ? String(Math.round(time * this.fps)) : Number(time.toFixed(3)) + ' s',
      );
      mark.className = 'animation-tick';
      mark.style.left = 185 + time * this.zoom + 'px';
      this.ruler.append(mark);
    }
    this.ruler.style.backgroundSize = this.zoom / this.fps + 'px 100%';
    this.ruler.onpointerdown = e => {
      if (e.button !== 0 || e.target === title) return;
      e.preventDefault();
      this.timelineGesture = true;
      this.ruler.setPointerCapture(e.pointerId);
      const move = event => this.scrub(this.snapTime(this.timeAt(event), event));
      move(e);
      this.ruler.onpointermove = move;
      this.ruler.onpointerup = () => {
        this.timelineGesture = false;
        this.ruler.onpointermove = null;
      };
    };
    this.ruler.oncontextmenu = e => {
      e.preventDefault();
      this.timelineMenu(e);
    };
    content.append(this.ruler);
    let groupTop = timelineRowHeights.ruler;
    const viewTop = this.viewport.scrollTop,
      viewBottom = viewTop + this.viewport.clientHeight,
      firstTime = Math.max(0, (this.viewport.scrollLeft - 220) / this.zoom),
      lastTime = (this.viewport.scrollLeft + this.viewport.clientWidth + 100) / this.zoom;
    for (const control of animationTrackGroups(this.tracks.values())) {
      const controlHeader = el('div');
      controlHeader.className = 'animation-control-group';
      controlHeader.dataset.controlGroup = control.key;
      const collapsed = this.collapsedControls.has(control.key),
        toggle = this.button('', () => this.toggleControlGroup(control.key));
      toggle.className = 'animation-control-collapse';
      toggle.title = (collapsed ? 'Expandir animações de ' : 'Recolher animações de ') + control.label;
      toggle.setAttribute('aria-label', toggle.title);
      toggle.setAttribute('aria-expanded', String(!collapsed));
      toggle.append(commandIcon(collapsed ? 'next' : 'collapse'));
      const select = this.button(control.label, () => {
        if (control.target) this.host.select?.(control.target);
        this.target = control.target;
        this.inspectorTab = 'control';
        this.renderInspector();
      });
      select.className = 'animation-control-name';
      select.title = control.label + ' · ' + control.tracks.length + ' faixa(s)';
      select.setAttribute('aria-label', 'Selecionar controle ' + control.label);
      const count = el('small', String(control.tracks.length));
      select.append(count);
      const label = el('div');
      label.className = 'animation-control-label';
      label.append(toggle, select);
      controlHeader.append(label);
      for (const frame of groupKeyframes(control, firstTime, lastTime).slice(0, 300)) {
        const marker = this.button('◆', () => {
          this.inspectorTab = 'control';
          this.target = frame.track.target;
          this.activate(frame.track.id);
          this.scrub(frame.time);
        });
        marker.className = 'animation-keyframe animation-summary-keyframe';
        marker.style.left = 185 + frame.time * this.zoom + 'px';
        marker.title = frame.time.toFixed(3) + ' s · ' + frame.count + ' keyframe(s)';
        marker.setAttribute('aria-label', control.label + ' resumo ' + frame.time.toFixed(3));
        controlHeader.append(marker);
      }
      content.append(controlHeader);
      groupTop += timelineRowHeights.control;
      if (collapsed) continue;
      for (const track of control.tracks) {
        const groupHeight = trackGroupHeight(track);
        if (groupTop + groupHeight < viewTop - 120 || groupTop > viewBottom + 120) {
          const placeholder = el('div');
          placeholder.className = 'animation-virtual-group';
          placeholder.style.height = groupHeight + 'px';
          content.append(placeholder);
          groupTop += groupHeight;
          continue;
        }
        groupTop += groupHeight;
        const group = el('div');
        group.className = 'animation-track-group';
        group.dataset.trackGroup = track.id;
        const heading = this.button((track.collapsed ? '▸ ' : '▾ ') + track.name, () => {
          this.activeTrack = track.id;
          this.renderInspector();
        });
        heading.className = 'animation-group-title';
        heading.ondblclick = () => {
          track.collapsed = !track.collapsed;
          this.renderTracks();
        };
        const header = el('div');
        header.className = 'animation-group-header';
        const collapse = this.button('', () => {
          track.collapsed = !track.collapsed;
          this.renderTracks();
        });
        collapse.className = 'animation-track-collapse';
        collapse.title = track.collapsed ? 'Expandir faixa' : 'Recolher faixa';
        collapse.setAttribute('aria-label', collapse.title);
        collapse.setAttribute('aria-expanded', String(!track.collapsed));
        collapse.append(commandIcon(track.collapsed ? 'next' : 'collapse'));
        header.append(collapse, heading);
        group.append(header);
        if (!track.collapsed) {
          const type = track.model.type,
            components = animationChannels(type, track.model.points);
          for (const [component, label] of components.entries()) {
            const row = el('div');
            row.className = 'animation-property-track';
            row.dataset.track = track.id;
            row.dataset.component = component;
            const name = this.button(label === type ? type : type + ' ' + label, () => {
              this.activeTrack = track.id;
              this.component = component;
              this.renderInspector();
            });
            name.className = 'animation-track-name';
            row.append(name);
            if (Array.isArray(track.model.points))
              // Trecho de espera: faixa tracejada entre os dois keyframes, sem curva.
              track.model.points.forEach((point, index, points) => {
                const before = points[index - 1];
                if (!point.wait || !before || point.time < firstTime || before.time > lastTime) return;
                const span = el('span');
                span.className = 'animation-wait-span';
                span.title = index === 1 ? 'Atraso antes de começar' : 'Espera (wait)';
                span.style.left = 185 + before.time * this.zoom + 'px';
                span.style.width = (point.time - before.time) * this.zoom + 'px';
                row.append(span);
              });
            if (Array.isArray(track.model.points))
              for (const point of track.model.points) {
                if (point.time < firstTime || point.time > lastTime) continue;
                const marker = this.button('◆', () => {});
                marker.className =
                  'animation-keyframe' +
                  (this.activeTrack === track.id && this.selected.has(point.id) ? ' selected' : '');
                marker.style.left = 185 + point.time * this.zoom + 'px';
                marker.dataset.frame = point.id;
                marker.title = point.time.toFixed(3) + ' s · ' + JSON.stringify(point.value);
                marker.setAttribute(
                  'aria-label',
                  track.name + ' keyframe ' + point.time.toFixed(3) + ' ' + label,
                );
                marker.onpointerdown = e => this.dragFrame(e, track, point, marker, component);
                // Na faixa ativa, o primeiro e o último keyframe mostram o valor: início e fim à vista.
                const edge =
                  this.activeTrack === track.id && track.model.type !== 'wait'
                    ? point === track.model.points[0]
                      ? 'Início'
                      : point === track.model.points.at(-1)
                        ? 'Fim'
                        : ''
                    : '';
                if (edge) {
                  const value = Array.isArray(point.value) ? point.value[component] : point.value,
                    tag = el(
                      'span',
                      edge + ' · ' + (typeof value === 'number' ? Number(value.toFixed(3)) : value),
                    );
                  tag.className = 'animation-keyframe-value';
                  tag.style.left = 185 + point.time * this.zoom + 'px';
                  row.append(tag);
                }
                marker.oncontextmenu = e => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!this.selected.has(point.id)) {
                    this.activeTrack = track.id;
                    this.selected = new Set([point.id]);
                  }
                  this.keyframeMenu(e, track, point);
                };
                row.append(marker);
              }
            row.ondblclick = e => {
              if (e.target === row) {
                this.activeTrack = track.id;
                this.insert(this.snapTime(this.timeAt(e), e));
              }
            };
            row.onpointerdown = e => {
              if (e.target === row && e.button === 0) this.marquee(e, track, row);
            };
            row.oncontextmenu = e => {
              if (e.target.closest('[data-frame]')) return;
              e.preventDefault();
              this.activeTrack = track.id;
              this.menu(e, [
                ['Reproduzir por evento', () => this.playByEvent()],
                ['Adicionar keyframe aqui', () => this.insert(this.snapTime(this.timeAt(e), e))],
                ['Colar keyframes', () => this.paste(this.timeAt(e))],
                [
                  'Selecionar todos da faixa',
                  () => {
                    this.selected = new Set(track.model.points.map(p => p.id));
                    this.renderTracks();
                  },
                ],
                [
                  'Copiar faixa',
                  () =>
                    (this.clipboard = {
                      type: track.model.type,
                      points: structuredClone(track.model.points),
                    }),
                ],
                ['Duplicar faixa', () => this.duplicateTrack()],
                ['Localizar definição JSON', () => this.openCode()],
                [
                  'Expandir / recolher',
                  () => {
                    track.collapsed = !track.collapsed;
                    this.renderTracks();
                  },
                ],
              ]);
            };
            group.append(row);
          }
        }
        content.append(group);
      }
    }
    this.renderTimeMarkers(content);
    this.playhead = el('div');
    this.playhead.className = 'animation-playhead';
    this.playhead.setAttribute('aria-label', 'Playhead');
    content.append(this.playhead);
    this.tracksElement.replaceChildren(content);
    this.updatePlayhead();
  }
  addMarker(time) {
    if (this.markers.length >= 100) throw Error('Limite de 100 marcadores por documento.');
    if (!this.markers.some(value => Math.abs(value - time) < 0.0001))
      this.markers.push(Math.max(0, Math.min(3600, time)));
    this.markers.sort((a, b) => a - b);
    localStorage.setItem(this.markerKey, JSON.stringify(this.markers));
    this.renderTracks();
  }
  renderTimeMarkers(mount = this.tracksElement) {
    for (const time of this.markers) {
      const marker = this.button('⚑ ' + Number(time.toFixed(3)) + ' s', () => this.scrub(time));
      marker.className = 'animation-time-marker';
      marker.style.left = 185 + time * this.zoom + 'px';
      marker.title = 'Marcador · ' + time.toFixed(3) + ' s';
      marker.oncontextmenu = event => {
        event.preventDefault();
        this.menu(event, [
          ['Ir ao marcador', () => this.scrub(time)],
          [
            'Remover marcador',
            () => {
              this.markers = this.markers.filter(value => value !== time);
              localStorage.setItem(this.markerKey, JSON.stringify(this.markers));
              this.renderTracks();
            },
          ],
        ]);
      };
      this.ruler.append(marker);
      const line = el('div');
      line.className = 'animation-marker-line';
      line.style.left = 185 + time * this.zoom + 'px';
      mount.append(line);
    }
  }
  updateMarkers() {
    const track = this.track;
    if (!track) return;
    for (const marker of this.tracksElement.querySelectorAll('[data-frame]')) {
      const point = track.model.points?.find(p => p.id === marker.dataset.frame);
      if (point && marker.parentElement.dataset.track === track.id) {
        marker.style.left = 185 + point.time * this.zoom + 'px';
        marker.classList.toggle('selected', this.selected.has(point.id));
        marker.title = point.time.toFixed(3) + ' s · ' + JSON.stringify(point.value);
      }
    }
    if (this.frameTime && this.focusedPoint) this.frameTime.value = this.focusedPoint.time;
  }
  dragFrame(event, track, point, marker, component) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    this.timelineGesture = true;
    this.dock.focus();
    if (this.activeTrack !== track.id) {
      this.selected.clear();
      this.activeTrack = track.id;
    }
    if (event.ctrlKey) {
      if (this.selected.has(point.id)) this.selected.delete(point.id);
      else this.selected.add(point.id);
    } else if (event.shiftKey && this.lastSelected) {
      const a = track.model.points.findIndex(p => p.id === this.lastSelected),
        b = track.model.points.indexOf(point);
      for (const p of track.model.points.slice(Math.min(a, b), Math.max(a, b) + 1)) this.selected.add(p.id);
    } else if (!this.selected.has(point.id)) this.selected = new Set([point.id]);
    this.lastSelected = point.id;
    this.component = component;
    this.focusedPoint = point;
    const original = structuredClone(track.model.points),
      x = event.clientX;
    this.renderInspector();
    this.updateMarkers();
    this.scrub(point.time, { keepSelection: true });
    marker.setPointerCapture(event.pointerId);
    let moved = false;
    marker.onpointermove = e => {
      if (!marker.hasPointerCapture(e.pointerId)) return;
      const delta = (e.clientX - x) / this.zoom;
      if (Math.abs(e.clientX - x) < 2 && !moved) return;
      moved = true;
      this.run(() => {
        track.sampler = null;
        track.model.points = moveKeyframes(track.model.type, original, this.selected, delta, {
          fps: this.fps,
          snap: this.snap && !e.altKey,
          markers: this.markers,
          threshold: 7 / this.zoom,
          active: point.id,
        });
        this.focusedPoint = track.model.points.find(p => p.id === point.id);
        this.updateMarkers();
        this.scrub(this.focusedPoint.time, { keepSelection: true });
      });
    };
    marker.onpointerup = e => {
      this.timelineGesture = false;
      marker.onpointermove = null;
      marker.releasePointerCapture(e.pointerId);
      if (moved) {
        this.metrics.gestures++;
        this.run(() => this.commit());
      }
      this.renderTracks();
      this.renderInspector();
    };
    marker.onpointercancel = () => {
      this.timelineGesture = false;
      marker.onpointermove = null;
      track.model.points = original;
      this.renderTracks();
      this.host.changedPreview();
    };
  }
  marquee(event, track, row) {
    event.preventDefault();
    this.activeTrack = track.id;
    if (!event.ctrlKey) this.selected.clear();
    const start = event.clientX,
      box = el('div');
    box.className = 'animation-marquee';
    row.append(box);
    row.setPointerCapture(event.pointerId);
    row.onpointermove = e => {
      const a = this.timeAt({ clientX: Math.min(start, e.clientX) }),
        b = this.timeAt({ clientX: Math.max(start, e.clientX) });
      for (const p of track.model.points) if (p.time >= a && p.time <= b) this.selected.add(p.id);
      const rect = row.getBoundingClientRect();
      box.style.left = Math.min(start, e.clientX) - rect.left + 'px';
      box.style.width = Math.abs(e.clientX - start) + 'px';
      this.updateMarkers();
    };
    row.onpointerup = () => {
      row.onpointermove = null;
      box.remove();
      this.renderInspector();
    };
  }
  insert(time = this.host.playback.time) {
    const track = this.track;
    if (!track || ['flip_book', 'aseprite_flip_book'].includes(track.model.type))
      throw Error('Esta propriedade usa frames da spritesheet.');
    const result = insertKeyframe(track.model.type, track.model.points, time);
    track.model.points = result.points;
    this.selected = new Set([result.id]);
    this.focusedPoint = track.model.points.find(p => p.id === result.id);
    this.commit();
    this.renderTracks();
    this.renderInspector();
  }
  copy() {
    const track = this.track;
    if (!track) return;
    this.clipboard = { type: track.model.type, points: copyKeyframes(track.model.points, this.selected) };
  }
  paste(time = this.host.playback.time) {
    const track = this.track;
    if (this.clipboard?.type !== track.model.type)
      throw Error('Cole keyframes do mesmo tipo de propriedade.');
    const next = pasteKeyframes(track.model.type, track.model.points, this.clipboard.points, time);
    track.model.points = next.points;
    this.selected = next.selected;
    this.commit();
    this.renderTracks();
    this.renderInspector();
  }
  duplicate() {
    this.copy();
    const points = this.clipboard.points;
    this.paste(Math.max(this.host.playback.time, Math.max(...points.map(p => p.time)) + 1 / this.fps));
  }
  removeFrames() {
    const track = this.track;
    if (!track) return;
    const first = this.selected.has(track.model.points[0]?.id),
      next = deleteKeyframes(track.model.type, track.model.points, this.selected);
    // Nada a excluir não grava nem entra no histórico; o primeiro keyframe nunca sai.
    if (next.length === track.model.points.length) {
      this.message(
        first
          ? 'O primeiro keyframe (0 s) não pode ser excluído, porque a faixa começa nele.'
          : 'Selecione um keyframe para excluir.',
      );
      return;
    }
    track.model.points = next;
    this.selected.clear();
    this.commit();
    this.message(
      first
        ? 'Keyframes excluídos. O primeiro keyframe (0 s) continua, porque a faixa começa nele.'
        : 'Keyframes excluídos.',
    );
    this.renderTracks();
    this.renderInspector();
  }
  field(label, value, onchange, type = 'text', choices) {
    const wrap = el('label');
    wrap.className = 'field';
    const input = el(choices ? 'select' : 'input');
    input.setAttribute('aria-label', label);
    if (choices) {
      for (const choice of choices) input.append(new Option(choice, choice));
      if (value && !choices.includes(value)) input.append(new Option(value + ' (existente)', value));
    } else input.type = type;
    input.value = value ?? '';
    if (type === 'number') presentNumericInput(input, value);
    if (type === 'number') input.step = ['X', 'Y', 'Largura', 'Altura'].includes(label) ? '1' : '.001';
    input.onchange = () => this.run(() => onchange(type === 'number' ? Number(input.value) : input.value));
    wrap.append(el('span', label), input);
    return { wrap, input };
  }
  ensureCurrentKeyframe() {
    const track = this.track,
      time = this.host.playback.time,
      existing = track.model.points.find(p => Math.abs(p.time - time) < 0.000001),
      result = existing
        ? { points: track.model.points, id: existing.id }
        : insertKeyframe(track.model.type, track.model.points, time);
    track.model.points = result.points;
    this.selected = new Set([result.id]);
    this.focusedPoint = track.model.points.find(p => p.id === result.id);
    return this.focusedPoint;
  }
  animateProperty(node, property, chosenId) {
    const type = keyframePropertyTypes[property];
    if (!type) throw Error('Esta propriedade não possui canal de keyframes.');
    if (!this.active) this.open(node);
    if (!this.active) return;
    node = this.targetNode(node);
    if (!node) throw Error('Selecione um controle na composição atual.');
    const candidates = this.propertyTracks(node, property).filter(track => !track.placeholder);
    let track = chosenId
      ? candidates.find(track => track.id === chosenId)
      : candidates.length === 1
        ? candidates[0]
        : null;
    if (!track && candidates.length > 1) {
      const dialog = el('dialog');
      dialog.className = 'studio-tool animation-property-picker';
      dialog.setAttribute('aria-label', 'Escolher faixa de animação');
      dialog.append(el('h2', 'Escolher faixa de animação'));
      for (const candidate of candidates)
        dialog.append(
          this.button(candidate.name, () => {
            dialog.close();
            dialog.remove();
            this.animateProperty(node, property, candidate.id);
          }),
        );
      dialog.append(
        this.button('Cancelar', () => {
          dialog.close();
          dialog.remove();
        }),
      );
      document.body.append(dialog);
      dialog.showModal();
      return;
    }
    const created = !track,
      time = this.host.playback.time;
    if (created) {
      for (const [id, draft] of this.tracks)
        if (draft.placeholder && !draft.reference && !draft.inspectorOwned) this.tracks.delete(id);
      track = this.newAnimation(type, node);
      track.inspectorOwned = true;
      this.commit(true);
    }
    this.target = node;
    this.inspectorTab = 'control';
    this.activate(track.id);
    this.mode.value = 'keyframe';
    this.scrub(created ? track.model.points.at(-1).time : time);
    this.renderInspector();
    // Filho de stack ou grid: o offset animado parte do lugar que o pai dá a ele (INS-021).
    const flowChild = created && property === 'offset' && layoutConstraints(node);
    this.message(
      flowChild
        ? 'Faixa criada. O deslocamento parte do lugar que o stack ou grid dá ao controle. No modo Keyframe, arrastar move só este controle.'
        : created
          ? 'Faixa criada. Mova a agulha e edite esta propriedade no Inspector.'
          : 'Faixa selecionada no tempo atual.',
    );
    return track;
  }
  propertyTracks(node, property) {
    return [...this.tracks.values()].filter(
      track => track.target?.key === node.key && animationProperty(track.model.type) === property,
    );
  }
  propertyValues(node) {
    const raw = { ...node.raw },
      defaults = { offset: [0, 0], size: [node.w, node.h], alpha: 1, color: [1, 1, 1], uv: [0, 0] };
    for (const property of Object.keys(keyframePropertyTypes)) {
      const tracks = this.propertyTracks(node, property),
        track = tracks.find(t => t.id === this.activeTrack) || tracks[0];
      if (track && keyframePropertyTypes[property] === track.model.type) {
        const point = track.model.points.find(p => Math.abs(p.time - this.host.playback.time) < 0.000001);
        raw[property] = structuredClone(
          point ? point.value : sampleTimeline(track.model.type, track.model.points, this.host.playback.time),
        );
      } else if (property in node.value) raw[property] = node.value[property];
      else if (property in defaults) raw[property] = defaults[property];
    }
    return raw;
  }
  renderControlInspector() {
    const node = this.targetNode(this.target || this.host.selection?.());
    if (!node || !this.host.controlProperties) {
      this.inspector.append(el('p', 'Selecione um controle no preview.'));
      return;
    }
    const keyframe = this.mode.value === 'keyframe';
    this.inspector.append(
      el(
        'p',
        keyframe
          ? 'Propriedades animáveis editam o keyframe no playhead. Para outras propriedades, escolha Editar layout base.'
          : 'Layout base: alterações são gravadas nas propriedades do controle.',
      ),
    );
    this.host.controlProperties(this.inspector, node, {
      ...(keyframe
        ? {
            raw: n => this.propertyValues(n),
            mode: () => 'keyframe',
            scopeLabel: () =>
              (this.host.translate?.('Keyframe local') || 'Keyframe local') +
              ' · ' +
              this.host.playback.time +
              ' s',
            allowRemove: false,
            canWrite: (_n, property) => !!keyframePropertyTypes[property],
          }
        : {}),
      preview: (n, property, value) => {
        if (!keyframe) return this.host.previewProperty?.(n, property, value);
        if (!keyframePropertyTypes[property]) return;
        this.inspectorPreview.set(n.key, { ...this.inspectorPreview.get(n.key), [property]: value });
        this.host.changedPreview();
      },
      write: (n, values) => {
        if (!keyframe) return this.host.writeProperties?.(n, values);
        return this.writeInspectorProperties(n, values);
      },
    });
  }
  writeInspectorProperties(previous, values) {
    return this.writeInspectorBatch([{ node: previous, values }]);
  }
  writeInspectorBatch(rows) {
    if (!rows.length) return;
    const targets = rows.map(row => ({ ...row, node: this.targetNode(row.node) }));
    if (targets.some(row => !row.node || !Object.keys(row.values).length))
      throw Error('Selecione uma propriedade de um controle disponível.');
    const previousActive = this.activeTrack,
      previousSelected = this.selected,
      previousFocused = this.focusedPoint,
      edits = [];
    try {
      for (const { node, values } of targets)
        for (const [property, value] of Object.entries(values)) {
          const type = keyframePropertyTypes[property];
          if (!type || value === undefined) throw Error('Esta alteração exige Editar layout base.');
          const tracks = this.propertyTracks(node, property);
          let track = tracks.find(t => t.id === previousActive) || tracks[0];
          if (tracks.length > 1 && !tracks.some(t => t.id === previousActive))
            throw Error('Há mais de uma faixa para esta propriedade. Selecione a faixa na timeline.');
          if (track && track.model.type !== type)
            throw Error('Use o editor de spritesheet para editar esta animação UV.');
          const created = !track;
          if (!track) {
            if (!this.autoKey.checked) throw Error('Ative Auto-key para criar a faixa desta propriedade.');
            track = this.newAnimation(type, node);
          }
          const before = { ...track };
          edits.push({ track, before, created });
          const edit = propertyKeyframeEdit(track.model, this.host.playback.time, value, {
            autoKey: this.autoKey.checked,
          });
          if (track.reference && !track.inspectorOwned) {
            track.name = uniqueName(
              this.animationName(type, node),
              new Set([...Object.keys(this.owner.data), ...[...this.tracks.values()].map(t => t.name)]),
            );
            track.generatedNames = new Set();
            track.external = false;
          }
          track.model = edit.model;
          track.inspectorOwned = true;
          track.sampler = null;
          this.activeTrack = track.id;
          this.selected = new Set([edit.id]);
          this.focusedPoint = track.model.points.find(p => p.id === edit.id);
        }
      for (const { node } of targets) this.inspectorPreview.delete(node.key);
      this.commitTracks(
        edits.map(edit => edit.track),
        true,
      );
      this.renderTracks();
      this.renderInspector();
      this.host.changedPreview();
    } catch (error) {
      for (const { track, before, created } of edits) {
        Object.assign(track, before);
        track.sampler = null;
        if (created) this.tracks.delete(track.id);
      }
      this.activeTrack = previousActive;
      this.selected = previousSelected;
      this.focusedPoint = previousFocused;
      for (const { node } of targets) this.inspectorPreview.delete(node.key);
      this.renderList();
      this.renderTracks();
      this.renderInspector();
      this.host.changedPreview();
      throw error;
    }
  }

  playByEvent() {
    return animationEventDialog(
      {
        document: this.host.document,
        registry: this.host.registry,
        scene: this.host.scene,
        pickControl: this.host.pickControl,
        connect: (source, target, reference, options) =>
          this.host.connectEvent(source, target, reference, options),
        connected: (plan, target) => {
          this.syncFromDocument();
          const next =
            [...this.tracks.values()].find(
              track => track.reference === plan.reference && track.target?.key === target.key,
            ) || this.addTrack(plan.reference, this.targetNode(target), false);
          this.target = next.target;
          this.activate(next.id, { inspect: true });
          this.message(
            'Evento ' + plan.event + ' conectado. Saia para Design e ative o In Game para testar o botão.',
          );
        },
      },
      this.track,
    );
  }
  renderBreadcrumb(node) {
    this.inspector.querySelector(':scope>.control-breadcrumb')?.remove();
    if (node && this.host.breadcrumb) this.inspector.prepend(this.host.breadcrumb(node));
  }
  renderInspector() {
    if (!this.active) return;
    if (!this.track) this.inspectorTab = 'control';
    const identity =
        (this.target?.key || '') + '|' + (this.inspectorTab || 'animation') + '|' + this.mode.value,
      previous = this.inspector.dataset.identity,
      focus = this.inspector.contains(document.activeElement) ? document.activeElement : null,
      key = focus?.dataset.editorKey,
      label = focus?.getAttribute('aria-label'),
      selection =
        focus && ['text', 'search'].includes(focus.type) ? [focus.selectionStart, focus.selectionEnd] : null,
      scroll = this.inspector.scrollTop,
      outer = this.inspector.parentElement.scrollTop;
    this.renderInspectorContent();
    this.inspector.dataset.identity = identity;
    if (previous === identity) {
      this.inspector.scrollTop = scroll;
      this.inspector.parentElement.scrollTop = outer;
      if (focus && (key || label)) {
        const field = [...this.inspector.querySelectorAll('input,select,textarea')].find(n =>
          key ? n.dataset.editorKey === key : n.getAttribute('aria-label') === label,
        );
        if (field && !field.disabled) {
          field.focus({ preventScroll: true });
          if (selection && field.setSelectionRange)
            try {
              field.setSelectionRange(...selection);
            } catch {}
        }
      }
    }
  }
  renderInspectorContent() {
    if (!this.active) return;
    this.inspector.replaceChildren();
    const track = this.track;
    if (!track) this.inspectorTab = 'control';
    const currentTab = this.inspectorTab || 'animation';
    this.inspector.append(el('div', 'INSPECTOR'));
    this.renderBreadcrumb(this.target || track?.target || this.host.selection?.());
    const tabs = el('div');
    tabs.className = 'animation-inspector-tabs';
    for (const [tab, title, icon] of [
      ['animation', 'Animação e keyframes', 'keyframe'],
      ['control', 'Propriedades do controle', 'properties'],
    ]) {
      const action = this.button('', () => {
        this.inspectorTab = tab;
        this.renderInspector();
      });
      action.title = title;
      action.setAttribute('aria-label', title);
      action.setAttribute('aria-pressed', String(currentTab === tab));
      action.disabled = tab === 'animation' && !track;
      action.append(commandIcon(icon));
      tabs.append(action);
    }
    this.inspector.append(tabs);
    if (currentTab === 'control') {
      this.renderControlInspector();
      return;
    }
    if (!track) return;
    this.inspector.append(el('div', 'ANIMAÇÃO / KEYFRAME'));
    const selected = track.model.points?.filter(p => this.selected.has(p.id)) || [],
      actual = (this.focusedPoint && selected.find(p => p.id === this.focusedPoint.id)) || selected[0],
      point =
        actual ||
        (!['flip_book', 'aseprite_flip_book'].includes(track.model.type) && this.autoKey.checked
          ? {
              draft: true,
              time: this.host.playback.time,
              value: sampleTimeline(track.model.type, track.model.points, this.host.playback.time),
              easing: 'linear',
            }
          : null);
    this.focusedPoint = actual;
    const name = this.field('Nome da animação', track.name, value => this.rename(value));
    const type = this.field(
      'Tipo de animação',
      track.model.type,
      value => {
        if (track.reference)
          throw Error('Crie uma faixa independente para mudar o tipo de uma definição existente.');
        track.model.type = value;
        const base = track.target?.value?.[animationProperty(value)];
        if (['flip_book', 'aseprite_flip_book'].includes(value)) {
          const texture = track.texture || track.target?.value?.texture,
            sprite = spriteDraft(
              value,
              track.target,
              this.host.assets.textureMetadata?.(texture),
              this.host.assets.images?.get(texture),
            );
          Object.assign(track, { frameSize: sprite.frameSize, spriteEdited: sprite.spriteEdited });
          track.model.points = [];
          track.model.flipbook = sprite.flipbook;
        } else {
          track.model.points = identifyFrames(
            defaultPoints(value, base !== undefined && !String(base).startsWith('@') ? base : undefined),
          );
          track.model.flipbook = { frame_count: 4, fps: 8, frame_step: 16, initial_uv: [0, 0] };
        }
        this.selected = new Set(track.model.points[0] ? [track.model.points[0].id] : []);
        this.renderTracks();
        this.renderInspector();
      },
      'text',
      timelineTypes,
    );
    this.inspector.append(name.wrap, type.wrap);
    const eventAction = this.button('', () => this.playByEvent());
    this.transportLabel(eventAction, 'Reproduzir por evento', 'button');
    eventAction.disabled = !track.reference || !track.target;
    if (!['flip_book', 'aseprite_flip_book'].includes(track.model.type)) {
      const behavior = this.field(
        'Comportamento da animação',
        track.model.playback_mode || 'native',
        value => {
          const entering = value === 'mirror' && track.model.playback_mode !== 'mirror';
          track.model.points = playbackPoints(track.model.points, value, {
            editedId: this.focusedPoint?.id,
            entering,
          });
          track.model.playback_mode = value;
          this.host.playback.loop = value === 'loop';
          this.previewLoop.checked = value === 'loop';
          this.commit();
          this.renderTracks();
          this.renderInspector();
        },
        'text',
        track.model.playback_mode
          ? [
              'hold',
              'loop',
              'mirror',
              ...(track.model.playback_mode === 'native-loop' ? ['native-loop'] : []),
            ]
          : ['native', 'hold', 'loop', 'mirror'],
      );
      for (const option of behavior.input.options)
        option.textContent = {
          'native-loop': 'Loop nativo · mantém salto existente',
          native: 'Comportamento nativo existente',
          hold: 'Parar no último frame',
          loop: 'Loop · extremos sincronizados',
          mirror: 'Reversa espelhada · duração total',
        }[option.value];
      this.inspector.append(behavior.wrap);
    }
    for (const [key, label] of [
      ['play_event', 'Evento de início'],
      ['reset_event', 'Evento de reset'],
      ['end_event', 'Evento final'],
    ]) {
      const field = this.field(label, track.model[key] || '', value => {
        track.model[key] = value;
        this.commit();
      });
      if (key === 'play_event') {
        field.wrap.classList.add('animation-event-field');
        field.wrap.append(eventAction);
      }
      this.inspector.append(field.wrap);
    }
    if (point) {
      this.inspector.append(
        el('h3', point.draft ? 'Novo keyframe no tempo atual' : selected.length + ' keyframe(s)'),
      );
      const time = this.field(
        'Tempo do keyframe (s)',
        point.time,
        value => {
          const next = moveKeyframes(
            track.model.type,
            track.model.points,
            this.selected,
            value - (track.model.points.find(p => p.id === point.id)?.time || 0),
            { fps: this.fps, snap: false, active: point.id },
          );
          track.model.points = next;
          this.commit();
          this.renderTracks();
        },
        'number',
      );
      time.input.disabled = point.draft || point.time === 0;
      this.frameTime = time.input;
      this.inspector.append(time.wrap);
      const vector = Array.isArray(point.value),
        labels =
          track.model.type === 'color'
            ? ['R', 'G', 'B', 'A']
            : track.model.type === 'size'
              ? ['Largura', 'Altura']
              : ['X', 'Y'];
      for (const [index, value] of (vector ? point.value : [point.value]).entries()) {
        const field = this.field(
          vector ? labels[index] : 'Valor',
          value,
          next => {
            if (point.draft) this.ensureCurrentKeyframe();
            for (const p of track.model.points.filter(p => this.selected.has(p.id))) {
              if (vector) {
                p.value = [...p.value];
                p.value[index] = next;
              } else p.value = next;
            }
            this.commit();
            this.scrub(point.time, { keepSelection: true });
            if (point.draft) this.renderInspector();
          },
          typeof value === 'number' ? 'number' : 'text',
        );
        this.inspector.append(field.wrap);
      }
      const easing = this.field(
        'Easing',
        (!point.draft && track.model.points[Math.max(1, track.model.points.indexOf(point))]?.easing) ||
          point.easing ||
          'linear',
        value => {
          if (point.draft) this.ensureCurrentKeyframe();
          this.applyEasing(value);
        },
        'text',
        easeNames,
      );
      const curves = this.button('', () => this.chooseEasing(track, point));
      this.transportLabel(curves, 'Curvas de interpolação', 'keyframe');
      easing.wrap.append(curves);
      this.inspector.append(easing.wrap);
      if (point.easing === 'spring')
        this.inspector.append(
          el(
            'p',
            'spring é preservado no JSON; a curva nativa ainda não foi reproduzida no aplicativo. A prévia e o gráfico usam interpolação linear.',
          ),
        );
      this.inspector.append(
        this.button('Adicionar keyframe', () => this.insert()),
        this.button('Duplicar keyframes', () => this.duplicate()),
        this.button('Excluir keyframes', () => this.removeFrames()),
      );
      this.graph = el('canvas');
      this.graph.width = 250;
      this.graph.height = 100;
      this.graph.className = 'animation-easing-graph';
      this.inspector.append(this.graph);
      this.drawGraph();
    }
    if (['flip_book', 'aseprite_flip_book'].includes(track.model.type)) this.spriteInspector(track);
    const duration = this.field(
      'Duração (s)',
      track.model.type === 'flip_book'
        ? track.model.flipbook.frame_count / track.model.flipbook.fps
        : track.model.type === 'aseprite_flip_book'
          ? (track.frames || []).reduce((sum, frame) => sum + frame.duration, 0) / 1000
          : track.model.points?.at(-1)?.time || 1,
      value => {
        if (!(value > 0)) throw Error('Duração precisa ser positiva.');
        if (track.model.type === 'flip_book')
          track.model.flipbook.fps = track.model.flipbook.frame_count / value;
        else {
          const previous = track.model.points.at(-1).time;
          track.model.points = scaleKeyframes(
            track.model.type,
            track.model.points,
            new Set(track.model.points.map(p => p.id)),
            value / previous,
          );
        }
        this.commit();
        this.fit();
        this.renderInspector();
      },
      'number',
    );
    duration.input.disabled = track.model.type === 'aseprite_flip_book';
    // Atraso inicial: um wait antes do primeiro trecho, gravado na mesma cadeia.
    const timed =
        Array.isArray(track.model.points) && track.model.points.length > 1 && track.model.type !== 'wait',
      delay = timed
        ? this.field(
            'Atraso antes de começar (s)',
            leadingDelay(track.model.points),
            value => {
              track.model.points = setLeadingDelay(track.model.points, Number(value));
              this.commit();
              this.fit();
              this.renderInspector();
            },
            'number',
          )
        : null;
    if (delay) delay.input.min = '0';
    const ignored = unsimulatedAnimationFields([
        ...(track.model.points || []).map(point => point.native),
        track.model.flipbook,
      ]),
      ignoredNote = ignored.length
        ? el(
            'p',
            'A prévia não simula ' +
              ignored.join(', ') +
              '. O arquivo mantém esses campos; confira o efeito no jogo.',
          )
        : null;
    if (ignoredNote) {
      ignoredNote.className = 'animation-preview-note';
      ignoredNote.setAttribute('role', 'note');
    }
    this.inspector.append(
      duration.wrap,
      ...(delay ? [delay.wrap] : []),
      ...(ignoredNote ? [ignoredNote] : []),
      this.button('Aplicar ao controle', () => this.attach()),
      this.button('Abrir JSON da animação', () => this.openCode()),
      this.button('Adicionar marcador no tempo atual', () => {
        this.addMarker(this.host.playback.time);
      }),
    );
    const out = el('details');
    out.append(el('summary', 'JSON nativo gerado'));
    const code = el('pre');
    try {
      code.textContent = JSON.stringify(this.compile(track).definitions, null, 2);
    } catch (e) {
      code.textContent = e.message;
    }
    out.append(code);
    this.inspector.append(
      out,
      el(
        'p',
        'Reprodução no aplicativo é uma simulação. Eventos de início/fim dependem do contexto da tela no Minecraft.',
      ),
    );
  }
  applyEasing(name) {
    const track = this.track;
    if (!track) throw Error('Selecione uma faixa.');
    track.model.points = keyframeEasing(track.model.points, this.selected, name);
    track.sampler = null;
    this.focusedPoint = track.model.points.find(point => this.selected.has(point.id));
    this.commit();
    this.renderTracks();
    this.renderInspector();
    this.host.changedPreview();
  }
  chooseEasing(track = this.track, point = this.focusedPoint) {
    if (!track || !point || track.model.type === 'wait')
      throw Error('Selecione um keyframe com interpolação.');
    this.activeTrack = track.id;
    if (!point.draft) {
      if (!this.selected.has(point.id)) this.selected = new Set([point.id]);
      this.focusedPoint = point;
    }
    const index = track.model.points.findIndex(p => p.id === point.id),
      destination = track.model.points[Math.max(1, index)];
    return easingPicker({
      selected: destination?.easing || 'linear',
      onChoose: name => {
        if (this.track !== track) throw Error('A faixa mudou. Abra as curvas novamente.');
        if (point.draft) this.ensureCurrentKeyframe();
        this.applyEasing(name);
      },
    });
  }
  drawGraph() {
    drawAnimationGraph(this, timelineSampler);
  }
  spriteInspector(track) {
    renderSpriteInspector(this, track);
  }
  loadSprite(track) {
    const texture = track.texture || track.target?.value.texture,
      image = this.host.assets.images.get(texture);
    if (!image) {
      this.message('Carregue a textura e seus metadados antes de editar os frames.');
      return;
    }
    const result = spriteFrames({
      width: image.naturalWidth,
      height: image.naturalHeight,
      uvSize: track.frameSize || track.target?.value.uv_size,
      definition: { ...track.model.flipbook, anim_type: track.model.type },
      metadata: this.host.assets.textureMetadata(texture),
    });
    track.frames = result.frames;
  }
  // Segmentos da cadeia que a faixa edita, relendo a cadeia quando ela veio de um objeto antigo do arquivo.
  segmentNames(track) {
    return chainSegmentNames(
      track,
      this.owner.data,
      () =>
        timelineFromReference(track.reference, this.host.registry, this.owner.data, track.target?.vars || {})
          .chain,
    );
  }
  compile(track = this.track) {
    const segmentNames = this.segmentNames(track),
      own = new Set([...track.generatedNames, ...segmentNames.filter(Boolean)]),
      reserved = new Set();
    for (const key of Object.keys(this.owner.data)) {
      if (own.has(key)) continue;
      reserved.add(key);
      // `nome@base` ocupa o nome curto: um segmento novo com esse nome cairia na mesma chave.
      if (key.includes('@') && !own.has(shortName(key))) reserved.add(shortName(key));
    }
    return compileTimeline(
      { namespace: this.owner.data.namespace, name: track.name, ...track.model },
      reserved,
      segmentNames,
    );
  }
  // O que uma chave `nome@base` herda da base, já resolvido; null quando a base não resolve.
  inheritedDefinition(key, data) {
    try {
      return this.host.registry.resolve(key, {}, data).value;
    } catch {
      return null;
    }
  }
  commit(attach = false) {
    return this.track ? this.commitTracks([this.track], attach)[0] : undefined;
  }
  commitTracks(tracks, attach = false) {
    if (this.owner !== this.host.document() || !this.owner.valid)
      throw Error('Reabra a animação no documento de origem válido.');
    const prepared = [],
      definitions = new Map(),
      targets = new Map(),
      previousSegments = new Set(),
      warnings = [];
    for (const track of tracks) {
      if (
        track.model.type === 'aseprite_flip_book' &&
        !Array.isArray(this.host.assets.textureMetadata(track.texture || track.target?.value.texture).frames)
      )
        throw Error('Aseprite: exporte metadados Array ao lado da imagem antes de aplicar.');
      const model =
          track.model.playback_mode && track.model.points?.length
            ? {
                ...track.model,
                points: playbackPoints(track.model.points, track.model.playback_mode, {
                  editedId:
                    tracks.length > 1
                      ? track.model.points.find(
                          point => Math.abs(point.time - this.host.playback.time) < 0.000001,
                        )?.id
                      : this.focusedPoint?.id,
                }),
              }
            : track.model,
        result = this.compile({ ...track, model });
      for (const name of this.segmentNames(track)) if (name) previousSegments.add(name);
      for (const [name, value] of Object.entries(result.definitions)) {
        if (definitions.has(name))
          throw Error(
            'Duas faixas tentam gravar a mesma definição. Especialize cada faixa antes de aplicar.',
          );
        definitions.set(name, value);
      }
      // Editar a definição não toca no controle. O vínculo só é gravado quando pedido, na primeira
      // gravação da faixa ou quando o nome muda; textura e quadro, quando a pessoa os trocou.
      const same =
          !!track.reference && sameAnimation(track.reference, result.reference, this.owner.data.namespace),
        reference = same ? track.reference : result.reference,
        link = attach || (track.attached && !same) || (track.autoAttach && !track.attached),
        sprite = ['flip_book', 'aseprite_flip_book'].includes(model.type) && (link || track.spriteEdited);
      let target;
      if ((link || sprite) && track.target) {
        target = this.targetNode(track.target);
        if (!target)
          throw Error('O controle foi removido ou movido na hierarquia. Selecione o destino novamente.');
        let entry = targets.get(target.key);
        if (!entry) {
          entry = { target, values: {} };
          targets.set(target.key, entry);
        }
        const view = { ...target, raw: { ...(target.raw || target.value), ...entry.values } };
        if (link) {
          const competing = competingAnimations(
            view,
            reference,
            model.type,
            this.host.registry,
            result.definitions[track.name]?.play_event,
          );
          if (competing.length) warnings.push(competingWarning(model.type, competing));
        }
        Object.assign(entry.values, {
          ...(link
            ? animationAttachmentProperties(view, reference, model.type, {
                registry: this.host.registry,
                oldReference: track.reference,
                replacesReference: track.replacesReference,
              })
            : {}),
          ...(sprite ? spriteControlProperties(target, track) : {}),
          // Faixa nova de alpha num controle com filhos também liga propagate_alpha (ANIM-48, D118).
          ...(link && !track.reference ? fadeChildrenProperties(view, model.type) : {}),
        });
      }
      prepared.push({ track, model, result, reference, target });
    }
    // Merge attachments per control before producing patches: two property edits
    // must not overwrite each other's native reference or anims filtering.
    // Cada segmento volta à chave que já tinha, inclusive nome@base. Segmento que a cadeia deixou de usar
    // e ninguém mais referencia sai do arquivo.
    const data = this.owner.data,
      replaced = Object.fromEntries(
        // Só um segmento que já era desta cadeia volta a uma chave `nome@base`; nome novo nunca cai na
        // chave de outra definição que tenha o mesmo nome curto.
        [...definitions].map(([name, value]) => [
          previousSegments.has(name) ? definitionKey(data, name) : name,
          value,
        ]),
      ),
      source = document => this.host.assets?.documentSources?.get(document),
      abandoned = unreferencedDefinitions({
        data,
        candidates: [...previousSegments].filter(name => !definitions.has(name)),
        replaced,
        documents: this.host.registry.documents.filter(
          document =>
            document !== data && !(source(document)?.path && source(document).path === this.owner.path),
        ),
      });
    // Filha `nome@base` grava só o que é dela; o resto continua vindo da base (ANIM-38, D11). A base é
    // lida já com as definições novas, porque ela pode ser outro segmento gravado agora.
    const next = { ...data, ...replaced },
      written = Object.fromEntries(
        Object.entries(replaced).map(([key, value]) => [
          key,
          key.includes('@') && Object.hasOwn(data, key)
            ? ownDefinitionFields(value, data[key], this.inheritedDefinition(key, next))
            : value,
        ]),
      );
    const patches = [
      ...definitionPatches(data, written),
      ...abandoned.map(key => ({ path: [key], value: undefined })),
    ];
    for (const { target, values } of targets.values())
      if (Object.keys(values).length) patches.push(...this.host.properties(target, values));
    this.syncing = true;
    try {
      if (patches.length || this.owner.readOnly) this.owner.editMany(patches);
      for (const { track, model, result, reference, target } of prepared) {
        Object.assign(track, {
          model,
          reference,
          generatedNames: new Set(Object.keys(result.definitions)),
          segments: { head: track.name, names: result.names },
          external: false,
          sampler: null,
          spriteEdited: false,
          source: {
            data: this.owner.data,
            name: track.name,
            path: [definitionKey(this.owner.data, track.name)],
            value: result.definitions[track.name],
          },
        });
        this.setSpritePending(track, false);
        if (target) Object.assign(track, { target, attached: true, replacesReference: null });
        if (track.id === this.activeTrack)
          this.focusedPoint =
            track.model.points?.find(point => point.id === this.focusedPoint?.id) || this.focusedPoint;
        // Outras instâncias da mesma definição usam o mesmo modelo e precisam da nova amostra.
        for (const other of this.tracks.values())
          if (other !== track && other.reference === result.reference)
            Object.assign(other, {
              model,
              sampler: null,
              ...(other.name === track.name
                ? { segments: track.segments, generatedNames: new Set(track.generatedNames) }
                : {}),
            });
      }
      this.ownerRevision = this.owner.revision;
      this.lastAttachWarnings = warnings;
      if (warnings.length) this.message(warnings.join(' '));
      this.metrics.commits++;
      this.rememberModes();
      this.host.changed();
      this.refreshTargets();
    } finally {
      this.syncing = false;
    }
    this.renderList();
    this.updatePlayhead();
    return prepared.map(row => row.result);
  }

  attach() {
    const track = this.track;
    if (!track) throw Error('Selecione uma faixa.');
    const target = this.host.selection() || track.target;
    if (!target) throw Error('Selecione um controle.');
    track.target = target;
    this.target = target;
    this.commit(true);
    this.renderInspector();
  }
  // Escolher uma definição existente já a aplica ao controle: o vínculo vai para o JSON (D18) e a
  // definição não é regravada, inclusive quando ela herda de outra.
  applyExisting(reference) {
    const target = this.target || this.host.selection();
    if (!target) throw Error('Selecione um controle antes de aplicar uma animação existente.');
    const track = this.addTrack(reference, target),
      label = target.runtimeName || target.name;
    if (track.attached) {
      this.message(reference + ' já está aplicada em ' + label + '.');
      return track;
    }
    this.linkTrack(track);
    this.renderInspector();
    this.message(
      [
        ...(this.lastAttachWarnings || []),
        reference +
          ' foi aplicada em ' +
          label +
          '. Editar os keyframes muda a definição para todos que a usam.',
      ].join(' '),
    );
    return track;
  }
  linkTrack(track) {
    if (this.owner !== this.host.document() || !this.owner.valid)
      throw Error('Reabra a animação no documento de origem válido.');
    const target = this.targetNode(track.target);
    if (!target)
      throw Error('O controle foi removido ou movido na hierarquia. Selecione o destino novamente.');
    const type = track.model.type,
      competing = competingAnimations(
        target,
        track.reference,
        type,
        this.host.registry,
        track.model.play_event,
      ),
      values = {
        ...animationAttachmentProperties(target, track.reference, type, { registry: this.host.registry }),
        ...(['flip_book', 'aseprite_flip_book'].includes(type) ? spriteControlProperties(target, track) : {}),
      };
    this.lastAttachWarnings = competing.length ? [competingWarning(type, competing)] : [];
    this.syncing = true;
    try {
      if (Object.keys(values).length) this.owner.editMany(this.host.properties(target, values));
      Object.assign(track, { target, attached: true });
      this.ownerRevision = this.owner.revision;
      this.host.changed();
      this.refreshTargets();
    } finally {
      this.syncing = false;
    }
    this.renderList();
    this.updatePlayhead();
  }
  // Pelo menu: campo próprio, porque o Electron não tem prompt().
  renameDialog() {
    const track = this.track;
    if (!track) throw Error('Selecione uma faixa.');
    const dialog = el('dialog'),
      form = el('form'),
      field = this.field('Novo nome da animação', track.name, () => {}),
      error = el('p'),
      footer = el('footer'),
      ok = el('button', 'Renomear'),
      cancel = el('button', 'Cancelar');
    dialog.className = 'studio-tool animation-rename-dialog';
    dialog.setAttribute('aria-label', 'Renomear animação');
    error.setAttribute('role', 'status');
    ok.type = 'submit';
    ok.className = 'primary';
    cancel.type = 'button';
    const close = () => {
      dialog.close();
      dialog.remove();
    };
    cancel.onclick = close;
    dialog.addEventListener('cancel', () => dialog.remove());
    form.onsubmit = event => {
      event.preventDefault();
      try {
        this.rename(field.input.value.trim());
        close();
      } catch (e) {
        error.textContent = e.message;
      }
    };
    footer.append(ok, cancel);
    form.append(el('h2', 'Renomear animação'), field.wrap, error, footer);
    dialog.append(form);
    document.body.append(dialog);
    dialog.showModal();
    field.input.select();
    return dialog;
  }
  rename(value) {
    const track = this.track;
    if (!track) return;
    const name = String(value ?? '').trim();
    if (!name || name === track.name) return;
    if (
      !/^[A-Za-z_][\w]*$/.test(name) ||
      Object.keys(this.owner.data).some(key => key.split('@')[0] === name)
    )
      throw Error('Nome inválido ou já existente.');
    const old = track.name,
      data = this.owner.data,
      local =
        !!track.reference &&
        !track.external &&
        sameAnimation(track.reference, '@' + data.namespace + '.' + old, data.namespace) &&
        Object.hasOwn(data, definitionKey(data, old));
    if (local) return this.renameDefinition(track, name);
    track.name = name;
    const result = this.commit(track.attached);
    this.message('Criada definição ' + name + '. A definição ' + old + ' foi preservada para outros usos.');
    this.renderList();
    return result;
  }
  // Renomeia a definição no arquivo e as referências dele, numa só edição (um Ctrl+Z desfaz tudo).
  renameDefinition(track, name) {
    if (this.owner !== this.host.document() || !this.owner.valid)
      throw Error('Reabra a animação no documento de origem válido.');
    if (this.owner.readOnly) throw Error('Este arquivo é protegido; duplique a animação para mudar o nome.');
    const old = track.name,
      data = this.owner.data,
      source = document => this.host.assets?.documentSources?.get(document),
      documents = this.host.registry.documents.filter(
        document =>
          document !== data && !(source(document)?.path && source(document).path === this.owner.path),
      ),
      result = renameDefinitionText(this.owner.text, data, old, name, { documents }),
      oldReference = track.reference,
      reference = '@' + data.namespace + '.' + name;
    this.syncing = true;
    try {
      this.owner.setText(result.text);
      for (const other of this.tracks.values())
        if (other.reference && sameAnimation(other.reference, oldReference, data.namespace)) {
          other.reference = reference;
          if (other.name === old) other.name = name;
          other.generatedNames = new Set([...(other.generatedNames || [])].map(n => (n === old ? name : n)));
          if (other.segments?.head === old)
            other.segments = {
              ...other.segments,
              head: name,
              names: [name, ...other.segments.names.slice(1)],
            };
          other.source = {
            data: this.owner.data,
            name,
            path: [result.key],
            value: this.owner.data[result.key],
          };
          other.sampler = null;
        }
      this.ownerRevision = this.owner.revision;
      this.host.changed();
      this.refreshTargets();
    } finally {
      this.syncing = false;
    }
    this.renderList();
    this.renderTracks();
    this.renderInspector();
    this.message(
      result.preserved
        ? 'Animação renomeada para ' +
            name +
            '. Outro arquivo usa ' +
            old +
            ', então essa definição foi mantida para ele.'
        : 'Animação renomeada para ' + name + '.',
    );
    return result;
  }
  duplicateTrack() {
    const source = this.track;
    if (!source) return;
    const name = uniqueName(source.name + '_copy', new Set(Object.keys(this.owner.data))),
      id = source.id + '|copy:' + name,
      track = {
        ...source,
        id,
        name,
        model: structuredClone(source.model),
        reference: null,
        source: null,
        external: false,
        attached: false,
        autoAttach: false,
        replacesReference: source.reference,
        generatedNames: new Set(),
      };
    track.model.points = identifyFrames(track.model.points.map(p => ({ ...p, id: undefined })));
    this.tracks.set(id, track);
    this.activate(id);
    this.commit();
  }
  pasteTrack() {
    if (!this.animationClipboard || !this.target) return;
    const source = this.animationClipboard,
      name = uniqueName(source.name + '_copy', new Set(Object.keys(this.owner.data))),
      id = this.target.key + '|paste:' + name;
    this.tracks.set(id, pastedAnimationTrack(source, { id, name, target: this.target }));
    this.activate(id);
    this.commit(true);
  }
  removeTrack() {
    const track = this.track;
    if (!track) return;
    const hide = () => {
      this.tracks.delete(track.id);
      this.activeTrack = this.tracks.keys().next().value;
      this.renderList();
      this.renderTracks();
      this.renderInspector();
    };
    if (!track.reference) {
      hide();
      return;
    }
    const source = data => this.host.assets.documentSources.get(data),
      reference = track.reference,
      plan = animationRemoval(this.owner, reference, this.host.registry, { source }),
      control = track.target && this.targetNode(track.target),
      slots = control ? referencedProperties(control, reference) : [],
      inherited = slots.some(property => !writtenOnControl(control, property)),
      dialog = el('dialog');
    dialog.className = 'studio-tool';
    dialog.setAttribute('aria-label', 'Excluir animação');
    dialog.append(
      el('h2', 'Excluir animação'),
      el(
        'p',
        track.reference +
          ' · ' +
          plan.references.length +
          ' vínculos locais · ' +
          plan.external.length +
          ' fontes externas',
      ),
      el('pre', plan.references.map(row => row.path.join(' / ')).join('\n')),
    );
    if (plan.external.length)
      dialog.append(
        el(
          'p',
          'A definição é usada em outros arquivos. Remova o vínculo desta instância ou revise os usos no JSON.',
        ),
      );
    const inheritors = [...plan.inheritors, ...plan.external.flatMap(use => use.inheritors || [])];
    if (inheritors.length)
      dialog.append(
        el(
          'p',
          'Outra definição herda desta animação e ficaria sem base. Remova a herança no JSON antes de excluir. · ' +
            inheritors.join(', '),
        ),
      );
    if (plan.ambiguous.length)
      dialog.append(
        el(
          'p',
          'Há referências em parâmetros de template. Revise esses parâmetros antes de excluir a definição.',
        ),
      );
    const leave = () => {
      dialog.close();
      dialog.remove();
    };
    // Referência escrita na propriedade não deixa valor anterior no arquivo: a pessoa escolhe o que fica.
    const choices = removalChoices(track.model.points),
      after = el('select'),
      value = () => choices.find(choice => choice.id === after.value)?.value;
    after.setAttribute('aria-label', 'Valor depois de remover');
    for (const choice of choices) after.append(new Option(choice.label, choice.id));
    if (slots.length || plan.references.some(row => row.kind === 'property')) {
      const field = el('label', 'Valor da propriedade');
      field.append(after);
      dialog.append(
        el(
          'p',
          'A animação está escrita na própria propriedade, então o arquivo não guarda o valor de antes. Escolha o que fica no lugar.',
        ),
        field,
      );
    }
    const unlink =
      track.target &&
      this.button('Remover vínculo desta instância', () => {
        const current = this.targetNode(track.target);
        if (!current) throw Error('Selecione novamente o controle da animação.');
        this.owner.editMany(
          this.host.properties(current, animationDetachmentProperties(current, reference, value())),
        );
        this.host.changed();
        leave();
        hide();
      });
    if (unlink) dialog.append(unlink);
    const remove = this.button('Excluir definição e vínculos locais', () => {
      this.owner.editMany(
        animationRemoval(this.owner, reference, this.host.registry, { source, value: value() }).patches,
      );
      this.host.changed();
      leave();
      hide();
    });
    remove.disabled = !plan.canDelete;
    // Valor herdado não sai do controle: só dá para trocar por outro nesta instância.
    const held = el('p', 'Esta animação vem da definição herdada. Escolha o valor que este controle usa.');
    after.onchange = () => {
      const blocked = inherited && after.value === 'remove';
      held.hidden = !blocked;
      if (unlink) unlink.disabled = blocked;
    };
    after.onchange();
    dialog.append(
      held,
      remove,
      this.button('Ocultar faixa sem editar JSON', () => {
        leave();
        hide();
      }),
      this.button('Cancelar', leave),
    );
    document.body.append(dialog);
    dialog.showModal();
  }
  showUsers() {
    const track = this.track;
    if (!track) return;
    const users = this.host.scene().items.filter(n => animatedReferences(n).includes(track.reference));
    this.message(
      users.map(n => n.runtimeName || n.name).join(', ') ||
        'Nenhum controle desta composição usa a definição.',
    );
    if (users[0]) this.host.select?.(users[0]);
  }
  openCode() {
    const track = this.track;
    const source =
      (track?.reference && this.host.registry.lookup(track.reference.replace(/^@/, ''), this.owner.data)) ||
      track?.source;
    if (!source) throw Error('Aplique a animação para criar uma definição JSON.');
    this.host.open(source);
  }
  togglePlay() {
    this.host.playback.duration = this.duration();
    this.host.playback.event = this.track?.model.play_event || 'screen.enter';
    delete this.host.playback.eventBatch;
    if (this.host.playback.time >= this.duration()) this.scrub(0);
    this.host.play(!this.host.playback.running);
    this.updatePlayhead();
  }
  // O botão segue playback.running: volta a Reproduzir no fim, ao parar, ao pausar e ao arrastar a agulha.
  updatePlayLabel() {
    const running = !!this.host.playback.running;
    if (!this.playButton || this.playButton.dataset.running === String(running)) return;
    this.playButton.dataset.running = String(running);
    this.transportLabel(
      this.playButton,
      running ? 'Ⅱ Pausar' : '▶ Reproduzir',
      running ? 'pause' : 'simulate',
    );
  }
  scrub(value, { keepSelection = false } = {}) {
    this.host.playback.duration = this.duration();
    this.host.scrub(Math.max(0, Math.min(3600, value)), this.track?.model.play_event || 'screen.enter');
    this.metrics.scrubs++;
    if (!keepSelection && !this.previewGesture && !(this.timelineGesture && this.selected.size > 1)) {
      const point = this.track?.model.points?.find(
          p => Math.abs(p.time - this.host.playback.time) < 0.000001,
        ),
        id = point?.id;
      if (
        this.focusedPoint?.id !== id ||
        this.selected.size !== (point ? 1 : 0) ||
        (point && !this.selected.has(id))
      ) {
        this.selected = new Set(point ? [point.id] : []);
        this.focusedPoint = point;
        this.updateMarkers();
        this.renderInspector();
      }
    }
    this.updatePlayhead();
  }
  updatePlayhead() {
    if (!this.active) return;
    this.updatePlayLabel();
    paintSpriteFrame(this, this.track);
    const time = this.host.playback.time;
    this.playhead?.style.setProperty('left', 185 + time * this.zoom + 'px');
    if (!this.currentTimeDraft)
      this.currentTime.value =
        this.units.value === 'frames' ? Math.round(time * this.fps) : Number(time.toFixed(3));
  }
  isPlayingDraft() {
    return (
      this.active &&
      this.host.playback.running &&
      (this.host.playback.loop || this.host.playback.time < this.duration())
    );
  }
  canProjectSpatial(scene) {
    if (
      !this.active ||
      !scene ||
      this.owner !== this.host.document() ||
      this.ownerRevision !== this.owner.revision
    )
      return false;
    this.safetyCache ??= new WeakMap();
    const previous = this.safetyCache.get(scene);
    if (previous?.revision === this.host.registry.revision) return previous.safe;
    const paintOnly = (reference, context, vars) => {
      const seen = new Set();
      for (let i = 0; i < 100; i++) {
        const ref = String(evaluate(reference, vars)).replace(/^@/, '');
        if (seen.has(ref)) return true;
        seen.add(ref);
        const def = this.host.registry.lookup(ref, context);
        if (!def) return false;
        const value = this.host.registry.resolve(def.name, def.value, def.data, new Set(), vars).value;
        if (
          !['alpha', 'color', 'uv', 'clip', 'flip_book', 'aseprite_flip_book', 'wait'].includes(
            value.anim_type,
          )
        )
          return false;
        if (!value.next) return true;
        reference = value.next;
        context = def.data;
      }
      return false;
    };
    const safe = (scene.animationTracks || []).every(
      native =>
        [...this.tracks.values()].some(
          track => track.target?.key === native.ownerKey && track.reference === native.ref,
        ) || paintOnly(native.ref, native.context, native.vars),
    );
    this.safetyCache.set(scene, { revision: this.host.registry.revision, safe });
    return safe;
  }
  previewScene(scene, at = this.host.playback.time, { transport = true } = {}) {
    if (!this.active) return scene;
    if (this.owner !== this.host.document()) {
      queueMicrotask(() => this.close());
      return scene;
    }
    if (transport) {
      this.syncFromDocument();
      this.updatePlayhead();
    }
    const nodes = new Set(scene.items.map(node => node.key));
    const properties = this.runtime.sample(this.tracks.values(), nodes, this.inspectorPreview, at);
    if (!properties.size) return scene;
    const viewport = this.host.geometry?.() || { width: scene.viewport.w, height: scene.viewport.h };
    return projectAnimationProperties(scene, properties, viewport);
  }
  syncFromDocument() {
    if (
      !this.active ||
      this.syncing ||
      this.owner !== this.host.document() ||
      this.ownerRevision === this.owner.revision
    )
      return;
    if (!this.owner.valid) {
      this.message('JSON inválido: a timeline mantém a última definição válida.');
      return;
    }
    const previousActive = this.activeTrack;
    this.ownerRevision = this.owner.revision;
    this.unparsed = new Map();
    this.discoveryScene = this.host.animationScene?.() || this.host.scene();
    this.refreshTargets();
    for (const track of this.tracks.values())
      if (
        track.attached &&
        track.reference &&
        !animatedReferences(track.target || {}).includes(track.reference)
      ) {
        this.tracks.delete(track.id);
        if (this.activeTrack === track.id) this.activeTrack = this.tracks.keys().next().value;
      }
    for (const track of this.tracks.values())
      if (track.reference && !track.external) {
        if (!this.host.registry.lookup(track.reference.replace(/^@/, ''), this.owner.data)) {
          this.tracks.delete(track.id);
          if (this.activeTrack === track.id) this.activeTrack = this.tracks.keys().next().value;
          continue;
        }
        try {
          const current = timelineFromReference(
              track.reference,
              this.host.registry,
              this.owner.data,
              track.target?.vars || {},
            ),
            old = track.model.points || [];
          current.points = identifyFrames((current.points || []).map((p, i) => ({ ...p, id: old[i]?.id })));
          track.model = current;
          track.sampler = null;
        } catch (e) {
          this.message(e.message);
        }
      }
    for (const node of this.discoveryScene?.items || this.host.scene().items)
      for (const reference of animatedReferences(node)) {
        const id = node.key + '|' + reference;
        if (
          this.tracks.has(id) ||
          [...this.tracks.values()].some(t => t.target?.key === node.key && t.reference === reference)
        )
          continue;
        try {
          this.addTrack(reference, node, false);
        } catch (error) {
          this.noteUnparsed(reference, node, error);
        }
      }
    this.discoverUnlinked();
    if (!this.track && this.tracks.size) {
      this.activeTrack = this.tracks.keys().next().value;
      this.selected = new Set(this.track.model.points?.[0] ? [this.track.model.points[0].id] : []);
    }
    queueMicrotask(() => {
      if (this.activeTrack !== previousActive && this.track?.target) {
        this.target = this.track.target;
        this.inspectorPreview.clear();
        this.host.select?.(this.target);
      }
      const points = this.track?.model.points || [];
      this.selected = new Set([...this.selected].filter(id => points.some(point => point.id === id)));
      this.focusedPoint = points.find(point => point.id === this.focusedPoint?.id);
      this.renderList();
      this.renderTracks();
      this.renderInspector();
    });
  }
  nudgePreview(key) {
    const node = this.targetNode(this.target || this.host.selection?.());
    if (!node) throw Error('Selecione um controle.');
    const candidates = this.propertyTracks(node, 'offset'),
      track = candidates.find(t => t.id === this.activeTrack) || candidates[0],
      point = track?.model.points.find(p => Math.abs(p.time - this.host.playback.time) < 0.000001),
      value = track
        ? (point?.value ?? sampleTimeline('offset', track.model.points, this.host.playback.time))
        : (node.value.offset ?? [0, 0]);
    this.writeInspectorProperties(node, { offset: nudgeOffset(value, key) });
  }
  beginPreviewGesture(event, point, hit, handle, dragTarget = null) {
    if (!this.active || this.mode.value !== 'keyframe' || (!hit && !handle)) return false;
    const target = handle ? this.host.selection?.() || this.target || this.track?.target : hit;
    if (!target) return false;
    if (this.host.selection?.()?.key !== target.key) this.host.select?.(target);
    if (handle) {
      const scene = this.host.previewScene?.() || this.host.scene(),
        node = scene.items.find(n => n.key === target.key) || target;
      this.previewGesture = {
        resize: true,
        target,
        point,
        client: { clientX: event.clientX, clientY: event.clientY },
        handle,
        revision: this.owner.revision,
        values: this.propertyValues(target),
        node,
        rect: { x: node.x, y: node.y, w: node.w, h: node.h },
        candidates: guideCandidates(scene, node),
        moved: false,
      };
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      return true;
    }
    const type = handle ? 'size' : 'offset',
      track = this.track;
    if (!track?.target || track.target.key !== target.key || track.model.type !== type) {
      this.previewGesture = {
        pending: true,
        point,
        target,
        handle,
        dragTarget,
        previousActive: this.activeTrack,
        startEvent: {
          currentTarget: event.currentTarget,
          pointerId: event.pointerId,
          clientX: event.clientX,
          clientY: event.clientY,
          preventDefault() {},
        },
      };
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      return true;
    }
    const original = structuredClone(track.model.points),
      time = this.host.playback.time,
      existing = track.model.points.find(p => Math.abs(p.time - time) < 0.000001);
    if (!existing && !this.autoKey.checked) {
      this.message('Não há keyframe neste tempo. Ative Auto-key ou adicione um keyframe.');
      return true;
    }
    const current = existing
        ? { points: structuredClone(track.model.points), id: existing.id }
        : insertKeyframe(track.model.type, track.model.points, time),
      pointValue = current.points.find(p => p.id === current.id);
    if (!Array.isArray(pointValue.value) || !pointValue.value.every(Number.isFinite)) {
      this.message('Valores relativos/expressões exigem edição no Inspector; o layout base foi preservado.');
      return true;
    }
    const previousModel = track.model;
    track.model = { ...track.model, points: current.points };
    this.selected = new Set([current.id]);
    this.focusedPoint = pointValue;
    const scene = this.host.previewScene?.() || this.host.scene(),
      node = scene.items.find(n => n.key === target.key) || target;
    this.previewGesture = {
      point,
      client: { clientX: event.clientX, clientY: event.clientY },
      selected: [structuredClone(pointValue)],
      original,
      previousModel,
      track,
      handle,
      moved: false,
      rect: { x: node.x, y: node.y, w: node.w, h: node.h },
      candidates: guideCandidates(scene, node),
    };
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    return true;
  }
  movePreviewGesture(point, event) {
    let g = this.previewGesture;
    if (!g) return false;
    if (g.resize) {
      if (!g.moved && !animationDragStarted(g.point, point, g.client, event)) return true;
      if (g.revision !== this.owner.revision) {
        this.endPreviewGesture(true);
        this.message('O documento mudou durante o gesto. Redimensionamento cancelado.');
        return true;
      }
      try {
        // D14: Shift mantém a proporção do retângulo atual, em qualquer controle; imagem não trava sozinha.
        // Aqui cada eixo só soma pixels ao valor do keyframe, então a proporção vale também com percentual.
        const ratio = event.shiftKey && g.rect.w > 0 && g.rect.h > 0 ? g.rect.w / g.rect.h : false,
          proposed = dragRect(g.rect, point.x - g.point.x, point.y - g.point.y, g.handle, ratio),
          snapped = this.host.snapPreview?.(proposed, g.candidates, event, g.handle, !!ratio) || {
            rect: proposed,
            guides: [],
          };
        g.next = animationResizeValues(g.node, g.values, snapped.rect);
        g.moved = true;
        this.inspectorPreview.set(g.target.key, { size: g.values.size, offset: g.values.offset, ...g.next });
        this.host.changedPreview();
        this.host.paintGuides?.(snapped.guides);
      } catch (error) {
        this.endPreviewGesture(true);
        this.message(error.message);
      }
      return true;
    }
    if (g.pending) {
      if (!animationDragStarted(g.point, point, g.startEvent, event)) return true;
      if (g.dragTarget && g.target.key !== g.dragTarget.key) {
        g.target = g.dragTarget;
        this.host.select?.(g.target);
      }
      const property = g.handle ? 'size' : 'offset',
        candidates = this.propertyTracks(g.target, property);
      let track = candidates.find(t => t.id === this.activeTrack) || candidates[0];
      if (candidates.length > 1 && !candidates.some(t => t.id === this.activeTrack)) {
        this.message('Selecione a faixa desta propriedade na timeline.');
        return true;
      }
      if (!track && !this.autoKey.checked) {
        this.message('Ative Auto-key para criar a faixa deste controle.');
        return true;
      }
      const created = !track;
      if (!track) track = this.newAnimation(property, g.target);
      this.activeTrack = track.id;
      this.previewGesture = null;
      this.beginPreviewGesture(g.startEvent, g.point, g.target, g.handle);
      if (!this.previewGesture) return true;
      this.previewGesture.created = created;
      this.previewGesture.previousActive = g.previousActive;
      g = this.previewGesture;
    }
    let dx = point.x - g.point.x,
      dy = point.y - g.point.y;
    if (!g.moved && !animationDragStarted(g.point, point, g.client, event)) return true;
    g.moved = true;
    const offset = g.track.model.type === 'offset',
      proposed = offset
        ? { ...g.rect, x: g.rect.x + dx, y: g.rect.y + dy }
        : { ...g.rect, w: Math.max(1, g.rect.w + dx), h: Math.max(1, g.rect.h + dy) },
      snapped = this.host.snapPreview?.(proposed, g.candidates, event, offset ? null : 'se') || {
        rect: proposed,
        guides: [],
      };
    dx = offset ? snapped.rect.x - g.rect.x : snapped.rect.w - g.rect.w;
    dy = offset ? snapped.rect.y - g.rect.y : snapped.rect.h - g.rect.h;
    g.track.sampler = null;
    for (const original of g.selected) {
      const current = g.track.model.points.find(p => p.id === original.id);
      current.value = offset
        ? [original.value[0] + dx, original.value[1] + dy]
        : [Math.max(1, original.value[0] + dx), Math.max(1, original.value[1] + dy)];
    }
    this.host.changedPreview();
    this.host.paintGuides?.(snapped.guides);
    return true;
  }
  endPreviewGesture(cancel = false) {
    const g = this.previewGesture;
    if (!g) return false;
    this.previewGesture = null;
    if (g.resize) {
      this.inspectorPreview.delete(g.target.key);
      try {
        if (!cancel && g.moved && g.revision === this.owner.revision && Object.keys(g.next || {}).length) {
          this.writeInspectorProperties(g.target, g.next);
          this.metrics.gestures++;
        }
      } finally {
        this.host.changedPreview();
      }
      return true;
    }
    if (g.pending) return true;
    if (cancel || !g.moved) {
      g.track.model = g.previousModel;
      g.track.sampler = null;
      if (g.created) {
        this.tracks.delete(g.track.id);
        this.activeTrack = g.previousActive;
      }
      const point = this.track?.model.points?.find(
        p => Math.abs(p.time - this.host.playback.time) < 0.000001,
      );
      this.selected = new Set(point ? [point.id] : []);
      this.focusedPoint = point;
    } else if (JSON.stringify(g.original) !== JSON.stringify(g.track.model.points)) {
      this.activeTrack = g.track.id;
      if (
        g.track.reference &&
        ([...this.tracks.values()].some(t => t !== g.track && t.reference === g.track.reference) ||
          g.track.external)
      ) {
        g.track.name = uniqueName(
          this.animationName(g.track.model.type, g.track.target),
          new Set([...Object.keys(this.owner.data), ...[...this.tracks.values()].map(t => t.name)]),
        );
        g.track.generatedNames = new Set();
        g.track.external = false;
      }
      this.commit();
      this.metrics.gestures++;
    }
    this.renderTracks();
    this.renderInspector();
    this.host.changedPreview();
    return true;
  }
  keydown(event) {
    if (event.target.closest('input,textarea,select,.cm-editor,.monaco-editor,.studio-code-editor')) return;
    const mod = event.ctrlKey || event.metaKey,
      key = event.key.toLowerCase();
    let run;
    if (key === ' ') {
      run = () => this.togglePlay();
    } else if (key === 'home') run = () => this.scrub(0);
    else if (key === 'end') run = () => this.scrub(this.duration());
    else if (key === 'delete') run = () => this.removeFrames();
    else if (mod && key === 'c') run = () => this.copy();
    else if (mod && key === 'v') run = () => this.paste();
    else if (mod && key === 'd') run = () => this.duplicate();
    else if (mod && key === 'a')
      run = () => {
        this.selected = new Set(this.track?.model.points.map(p => p.id));
        this.updateMarkers();
        this.renderInspector();
      };
    else if (historyShortcut(event) === 'undo') run = () => this.host.undo?.();
    else if (historyShortcut(event) === 'redo') run = () => this.host.redo?.();
    else if (key === 'k') run = () => this.insert();
    if (run) {
      event.preventDefault();
      event.stopPropagation();
      this.run(run);
    }
  }
  closeContext() {
    this.context?.remove();
    this.context = null;
    this.contextCleanup?.();
    this.contextCleanup = null;
  }
  menu(event, actions) {
    this.closeContext();
    const menu = el('div');
    menu.className = 'context-menu animation-context-menu';
    menu.setAttribute('role', 'menu');
    for (const [caption, action] of actions) {
      const b = this.button(caption, () => {
        this.closeContext();
        action();
      });
      b.setAttribute('role', 'menuitem');
      menu.append(b);
    }
    document.body.append(menu);
    this.context = menu;
    const rect = menu.getBoundingClientRect();
    menu.style.left = Math.max(5, Math.min(event.clientX, innerWidth - rect.width - 5)) + 'px';
    menu.style.top = Math.max(5, Math.min(event.clientY, innerHeight - rect.height - 5)) + 'px';
    const outside = e => {
      if (!menu.contains(e.target)) this.closeContext();
    };
    document.addEventListener('pointerdown', outside, true);
    this.contextCleanup = () => document.removeEventListener('pointerdown', outside, true);
    menu.addEventListener('keydown', e => {
      if (e.key === 'Escape') this.closeContext();
    });
  }
  keyframeMenu(event, track, point) {
    this.menu(event, [
      ['Curvas de interpolação', () => this.chooseEasing(track, point)],
      [
        'Editar keyframe',
        () => {
          this.focusedPoint = point;
          this.renderInspector();
        },
      ],
      ['Copiar · Ctrl+C', () => this.copy()],
      [
        'Colar propriedades',
        () => {
          const original = this.clipboard?.points?.[0];
          if (!original || this.clipboard.type !== track.model.type)
            throw Error('Copie um keyframe compatível.');
          for (const p of track.model.points.filter(p => this.selected.has(p.id))) {
            p.value = structuredClone(original.value);
            p.easing = original.easing;
          }
          this.commit();
          this.renderInspector();
        },
      ],
      ['Duplicar · Ctrl+D', () => this.duplicate()],
      ...(track.model.type !== 'wait' && track.model.points?.[0] !== point
        ? [
            [
              point.wait ? 'Animar até este keyframe' : 'Esperar até este keyframe',
              () => {
                track.model.points = toggleWait(track.model.points, point.id);
                this.commit();
                this.renderTracks();
                this.renderInspector();
              },
            ],
          ]
        : []),
      ['Excluir · Delete', () => this.removeFrames()],
      [
        'Mover para o playhead',
        () => {
          track.model.points = moveKeyframes(
            track.model.type,
            track.model.points,
            this.selected,
            this.host.playback.time - point.time,
            { fps: this.fps, snap: false },
          );
          this.commit();
          this.renderTracks();
        },
      ],
      [
        'Próximo keyframe',
        () => this.scrub(track.model.points.find(p => p.time > point.time)?.time ?? point.time),
      ],
      [
        'Keyframe anterior',
        () =>
          this.scrub(
            track.model.points
              .slice()
              .reverse()
              .find(p => p.time < point.time)?.time ?? 0,
          ),
      ],
      [
        'Selecionar relacionados',
        () => {
          this.selected = new Set(track.model.points.map(p => p.id));
          this.renderTracks();
          this.renderInspector();
        },
      ],
    ]);
  }
  timelineMenu(event) {
    this.menu(event, [
      ['Adicionar keyframe aqui', () => this.insert(this.snapTime(this.timeAt(event), event))],
      ['Colar', () => this.paste(this.timeAt(event))],
      [
        'Adicionar marcador',
        () => {
          this.addMarker(this.timeAt(event));
        },
      ],
      ['Ajustar zoom à animação', () => this.fit()],
      [
        'Centralizar playhead',
        () =>
          (this.viewport.scrollLeft = Math.max(
            0,
            this.host.playback.time * this.zoom - this.viewport.clientWidth / 2,
          )),
      ],
      ['Ir ao início', () => this.scrub(0)],
      ['Ir ao fim', () => this.scrub(this.duration())],
      [
        'Configurar snap',
        () => {
          this.snap = !this.snap;
          this.message(
            'Snap ' + (this.snap ? 'ativado' : 'desativado') + ' · Alt suspende durante o arraste.',
          );
        },
      ],
      ['Sair de Animações', () => this.leave()],
    ]);
  }
}
