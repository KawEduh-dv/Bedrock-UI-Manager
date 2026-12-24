import { advanceTimeline } from './animation-timeline.js';
import { beginAnimationEventSession, dispatchAnimationEvents } from './animation-event-clock.js';
import { scrollPreview } from './preview-scroll.js';
import { bindingRelationDialog } from './binding-relation-dialog.js';
import { pickPreviewControl } from './preview-control-picker.js';
import { detachEventAnimationProperties, listedAnimations } from './animation-binding.js';
import { animationEventDialog } from './animation-event-dialog.js';
import { ActionDebugger } from './action-debugger.js';
let actionDebugger;
import { actionTrainingDocument } from './action-training.js';
import { folderExportPlan, openPack, projectExportPlan } from './folder-export-plan.js';
import { fileCount, firstUiFile, packStatus, tabCaptions } from './project-status.js';
import { openNewPackDialog } from './new-pack-dialog.js';
import { openScreenLinkDialog } from './screen-link-dialog.js';
import { knownScreen, packControls, screenChoices, screenLinkNotes } from './screen-link.js';
import { isUiDefinitionFile } from '../export-entries.mjs';
import { ControlVisibilitySimulation } from './control-visibility-simulation.js';
import { sceneIndex } from './scene-index.js';
import { discoverCollectionSchemas } from './collection-discovery.js';
import { PreviewCamera, peeledLayerKeys } from './preview-camera.js';
import { TemporaryPreviewMode, temporaryPreviewDelay } from './temporary-preview-mode.js';
import { DocumentHistory, indexedHistoryStore } from './document-history.js';
import { documentChanges } from './model.js';
import { langDocumentChanges } from './localization-model.js';
import { documentUnsaved, unsavedSummary, unsavedWork, unsavedWorkSync } from './unsaved-work.js';
import { PendingFieldEdit, parseFieldJSON } from './pending-field-edit.js';
import { RecoveryWriter, draftDocument, legacyDrafts, recoveryRows, unsavedStatus } from './recovery.js';
import { openRecoveryDialog } from './recovery-dialog.js';
import { AutoSave } from './autosave.js';
import { SaveGuard } from './save-guard.js';
import { PlaybackDocumentState } from './playback-document-state.js';
import { selectedSimulationSymbols } from './simulation-scope.js';
import { actionFormPresetDialog } from './action-form-preset.js';
import { actionAssistant } from './action-assistant.js';
import { liveActionsInspector } from './live-actions-inspector.js';
import { InspectorSearch } from './inspector-search.js';
import { NumericScrub } from './numeric-scrub.js';
import { TextureEditor } from './texture-editor.js';
import { PixelDocument } from './pixel-document.js';
import { installImageImport } from './image-import.js';
import { installPreviewPan, shortcutAction, updateShortcutHints } from './editor-controls.js';
import { appliedTextureProperties } from './texture-draft.js';
import { canOpenExternally, openExternalImage } from './external-image.js';
import { InspectorGuard } from './inspector-guard.js';
import { RenderExport } from './render-export.js';
import { canProjectRuntimeAnimations, projectRuntimeAnimations } from './animation-projection.js';
import './preview-options.css';
import { CodeNavigation } from './code-navigation.js';
import './code-navigation.css';
import './preset-preview.css';
import { LayerView } from './layer-view.js';
import { alignedOffsets, assertAlignmentKeepsValues, selectionRoots } from './alignment-plan.js';
import { planAlignmentEdit } from './alignment-edit.js';
import { openAlignmentPanel } from './alignment-panel.js';
import { modifiedSelection } from './selection.js';
import './monaco-main.css';
import { MainCodeEditor, codeScrollIntoView } from './main-code-editor.js';
import { createMonacoWorkspace } from './monaco-workspace.js';
import { OffsetNudgeSession } from './offset-nudge-session.js';
import { installRangeDesign } from './range-design.js';
import { ReferenceBook } from './reference-book.js';
import { openDocumentation } from './documentation-link.js';
import { previewMessage } from './preview-diagnostics.js';
import {
  documentProblem,
  openNotice,
  previewNotice,
  savedInvalidNotice,
  statusNotice,
} from './invalid-document.js';
import { buttonAnimationConnection } from './button-animation-connection.js';
import { nudgeOffset } from './offset-nudge.js';
import { RecentSnapshots } from './recent-snapshots.js';
import { materializeTexture } from './texture-materialization.js';
import { textInputDelta, refreshTextScene } from './text-scene-update.js';
import { nativeHoverTypes } from './native-hover.js';
import { hoverPanelDialog } from './hover-panel.js';
import { VariableStudio } from './variable-studio.js';
import { CrossDocumentHistory, protectedSource } from './variable-index.js';
import './variable-studio.css';
import {
  discoverUIContexts,
  planContextEdit,
  contextEditImpact,
  contextPathIdentity,
} from './context-editing.js';
import { referenceTokenAt } from './reference-token.js';
import { projectFlowReorder } from './flow-preview.js';
import { screenContentsDialog } from './screen-contents.js';
import { ControlPropertiesPanel, controlProperties, parseControlProperty } from './control-properties.js';
import {
  editableTemplateScope,
  templateScopedNode,
  planTemplateEdit,
  editChildList,
  controlDefinition,
  templateDefinition,
  parameterDefinition,
  generatedControl,
  planControlEdit,
  DefinitionReferenceIndex,
} from './referenced-editing.js';
import { createCompletionCatalog } from './completion-catalog.js';
import { DiagnosticWorker } from './diagnostic-worker-client.js';
import { PlayerScenario } from './runtime-schema.js';
import './animation-workspace.css';
import './animation-graph.css';
import { LearningCenter } from './learning-center.js';
import { WorkspaceLayout } from './workspace-layout.js';
import './workspace-layout.css';
import { DiagnosticCache, applyQuickFix } from './diagnostic-engine.js';
import { ProblemsPanel, compatibilitySummary } from './problems-panel.js';
import { progressTargets, progressInspector } from './progress-presets.js';
import { ActionEditor } from './action-editor.js';
import { connectionDialog } from './connection-editor.js';
import { ExternalDataPanel } from './external-data.js';
import { captureControls, cutControls } from './control-transfer.js';
import { transferDialog } from './transfer-dialog.js';
import { TreeDrag, moveDestination, planControlMove, relocatedValue } from './tree-drag.js';
import { LocalizationStudio } from './localization-studio.js';
import { platformProfile, logicalViewport, resizeViewport, ViewportCalibration } from './viewport-model.js';
import { Settings, appLocale } from './settings.js';
import { InterfaceLanguage } from './i18n.js';
import { backupWarning, protectedOriginal, textLock } from './text-lock.js';
import {
  clearDiskChange,
  diskChanged,
  diskConflictText,
  keepDiskChange,
  noteDiskChange,
  resolveDiskConflict,
  warnsAboutDisk,
} from './disk-conflict.js';
import { DiskChangeBanner, diskConflictDialog } from './disk-conflict-dialog.js';
import { ToastArea, failureLine, isBug, plainFailure, technicalDetail } from './toast-area.js';
import { NoticeHistory } from './notice-history.js';
import { forceLinting } from '@codemirror/lint';
import { initializeOnboarding } from './onboarding.js';
import { textureInspector } from './texture-inspector.js';
import { textureStateGroups, stateTextureChange, textureStatePreview } from './texture-states.js';
import { textureStatesInspector } from './texture-states-inspector.js';
import './texture-states.css';
import { graphicalTargets } from './sprite-resource.js';
import { anchorEditor } from './anchor-editor.js';
import { guideCandidates, snapRect, paintGuides } from './smart-guides.js';
import './browser-platform.js';
import { componentPayloads } from './payload-context.js';
import { compareScenes, traceNode, sha256Text } from './fidelity.js';
import { geometryDifference, auditSceneGeometry } from './reparent-geometry.js';
import { PreparationWorker } from './preparation-client.js';
import { DependencyIndex, SceneCache, preparationStates } from './preparation.js';
import { resourceParseStats } from './resources.js';
import {
  flowDrop,
  reorderFlowProperties,
  detachFlowPatch,
  detachFlowSelectionPatch,
  detachNestedControlPatch,
  reattachTargets,
  reattachToContainerPatch,
} from './flow-edit.js';
import { ScenarioTransactions } from './scenario-transaction.js';
import {
  copyConsentError,
  localPropertyPatch,
  localPropertiesPatch,
  provedPropertiesPatch,
  protectedTargetError,
  withCopyConsent,
} from './local-property.js';
import { hasSubtree, overrideAddress, overrideEntryKey } from './override-plan.js';
import { controlNames, copyDialog, copyImpact, definitionRemovalDialog } from './inheritance-dialogs.js';
import {
  typographyChanges,
  typographyRows,
  typographyScope,
  typographyTarget,
} from './control-typography.js';
import { typographyInspector } from './typography-inspector.js';
import { insertionPatch } from './insertion.js';
import { templateRequirementChanges } from './export-validation.js';
import { auditNativeDocument, uiRegistration } from './native-audit.js';
import { referenceHover } from './reference-hover.js';
import { labelEditor } from './label-editor.js';
import { TextureBrowser } from './texture-browser.js';
import { codeContextMenu, controlPathAt } from './code-context.js';
import { VanillaLibraryPanel } from './vanilla-library.js';
import { VanillaBaseNotice } from './vanilla-base-notice.js';
import { GameFonts } from './game-fonts.js';
import { openThirdPartyNotices } from './third-party-notices.js';
import { npcScenario, npcTransition } from './npc-simulation.js';
import { detectScenarioBranches } from './scenario-detection.js';
import { controlValues } from './reactive.js';
import { textureControls } from './texture-tools.js';
import { parseRecipes } from './recipes.js';
import { animationsActive, animationSnapshot, updatePaintAnimations } from './animations.js';
import { usageFrame } from './usage-frame.js';
import { InventoryWorkbench, inventoryBindings } from './inventory-workbench.js';
import { DependencyTools, localOverridePatch, qualifyControls } from './dependency-tools.js';
import { findNodeAtLocation, findNodeAtOffset, getNodePath } from 'jsonc-parser';
import { DynamicScenarios } from './dynamic-scenarios.js';
import { ReferenceTools } from './reference-tools.js';
import { InventoryTools } from './inventory-tools.js';
import { durabilityBindings, auxItem, InventoryState, itemCatalog } from './inventory.js';
import { EntityStudio } from './entity-studio.js';
import { addonScenarios } from './addon-scenarios.js';
import { describeControl, positionPatch } from './inspection.js';
import { focusTarget, tabTarget } from './inspector-focus.js';
import {
  anchorEditWarning,
  constraintLines,
  constraintNote,
  constraintTitle,
  layoutConstraints,
} from './layout-constraints.js';
import {
  allowsAutomaticRatio,
  animatedBaseMessage,
  constrainGesture,
  gestureLockMessage,
  gestureLocks,
  gestureProperties,
  nodeAsDefinition,
  selectionLocks,
  sizeWithAxis,
} from './gesture-edit.js';
import './style.css';
import './resources.css';
import './simulation.css';
import './ore.css';
import 'virtual:embedded-fonts';
import './professional.css';
import './workspace-chrome.css';
import { WorkspaceChrome, commandIcon } from './workspace-chrome.js';
import { DrawControls } from './draw-controls.js';
import { WorkspaceHome } from './workspace-home.js';
import './workspace-home.css';
import './workspace-home-entry.css';
import './toast-area.css';
import './ore-range.css';
import './ore-workspace.css';

import { Decoration, EditorView } from '@codemirror/view';
import { StateEffect, StateField, Compartment } from '@codemirror/state';
import {
  Document,
  Registry,
  demo,
  standaloneDemo,
  templates,
  controls,
  children,
  walk,
  get,
  keyOf,
  parseUI,
  chooseRoot,
  rootCandidates,
  attachNamespace,
} from './model.js';
import { activeControl, Interactions } from './interaction.js';
import { traceParameter, occurrences } from './trace.js';
import { handleAt, dragRect, transformScene, transformSceneMany } from './drag.js';
import { flowDragNotice } from './flow-drag-notice.js';
import { clearTextCache } from './text.js';
import { layout, relayoutScene } from './layout.js';
import {
  Resources,
  editableRole,
  patientRead,
  sourceLayer,
  sourcePrecedence,
  textureReference,
} from './resources.js';
import { linkNote, unreadLinks } from './resource-links.js';
import { textureIssues } from './texture-diagnostics.js';
import { imageFailure, readableError, undecodedImage } from './texture-failure.js';
import { ResourceSync } from './resource-sync.js';
import { Preview } from './renderer.js';
import { Simulation } from './simulation.js';
import { PreviewState } from './preview-state.js';
import {
  componentFor,
  slotComponent,
  resizedComponent,
  movementOwner,
  gridCellOwner,
  resolvePreviewSelectionTarget,
  flowResizeAllocation,
} from './geometry.js';
import { identifier, evaluate } from './expression.js';
import { InputPreview } from './input-preview.js';
import { VanillaElements } from './vanilla-elements.js';
import { AnimationTools } from './animation-workspace.js';
import { EditorLibrary } from './library.js';
import { SymbolBrowser } from './symbols.js';
import { MarqueeTool } from './selection.js';
import { selectionBounds } from './selection.js';
import { resolveMultiDragTargets } from './multi-drag.js';
import { commonProperties, commonValue, parseCommonValue } from './multi-inspector.js';
import { prepareGroup, prepareUngroup } from './operations.js';
import { tabContextMenu } from './tab-context-menu.js';
import { ElementTools } from './element-tools.js';
import { insertionContainer, smallestContainerAt } from './insertion-parent.js';
import { removalPatches, duplicationPlan } from './multi-selection-edit.js';
import {
  withSharedConsent,
  sharedConsentGiven,
  sharedEditError,
  sharedEditDialog,
} from './shared-edit-consent.js';
import { statusBar } from './status-bar.js';
import { watchPlaybackRunning } from './playback-running.js';
import { rememberTreeFocus, restoreTreeFocus, treeKeyDown } from './tree-keyboard.js';
import { installWorkspacePalettes } from './workspace-palettes.js';
import './workspace-palettes.css';
import './workspace-typography.css';
import './ore-reference.css';
import './ore-v5.css';
import './ore-acervo.css';
import { installOreEditorLayout } from './ore-editor-layout.js';
const $ = id => document.getElementById(id);
// Estado de abertura e objetos internos que os módulos consultam. Os testes o veem como window.studioTest.
let appState = { ready: false };
const settings = new Settings(),
  completionConfig = new Compartment(),
  diagnosticCache = new DiagnosticCache(),
  diagnosticWorker = new DiagnosticWorker();
installWorkspacePalettes(settings);
let interfaceLanguage,
  problems,
  workspace,
  workspaceChrome,
  drawControls,
  workspaceHome,
  learningCenter,
  variableStudio,
  addonExplorer;
const variableHistory = new CrossDocumentHistory();
const registry = new Registry(),
  assets = new Resources();
registry.animationAssets = assets;
const externalImage = canOpenExternally() ? reference => openExternalImage(assets, reference) : undefined;
const textureEditor = new TextureEditor({
  assets,
  adopt: openFolder,
  refresh: () => draw(),
  external: externalImage,
  translate: text => interfaceLanguage?.t(text) ?? text,
  changed: () => {
    recover();
    syncUnsavedWork();
  },
});
installImageImport(textureEditor, PixelDocument);
const inspectorEdit = new PendingFieldEdit({
  accepts: field => !!field.closest('#inspector,#animation-keyframe-inspector,[data-inspector-fields]'),
  context: () => doc(),
  changed: () => syncUnsavedWork(),
}).bind(document);
// Tab num campo com valor por gravar: confirma e leva o foco ao campo seguinte do painel novo,
// que substitui o antigo ao gravar (INS-015). Valor recusado deixa o foco no campo.
document.addEventListener(
  'keydown',
  event => {
    if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;
    const field = inspectorEdit.field,
      root = field?.closest('#inspector');
    if (!root || field !== event.target) return;
    const next = tabTarget(root, field, event.shiftKey);
    if (!next) return;
    event.preventDefault();
    inspectorEdit.commit();
    if (document.querySelector('dialog:modal')) return;
    if (inspectorEdit.field === field) field.focus();
    else focusTarget(document.getElementById('inspector'), next);
  },
  true,
);
// Campo do Inspector sem valor por gravar não tem o que desfazer: Ctrl+Z e Ctrl+Y vão ao documento.
// Só vale para campo cujo texto pendente o app acompanha (inspectorEdit) ou que não tem texto,
// como select e checkbox. Campo de texto que grava por botão, como o valor da seleção múltipla,
// mantém o desfazer do próprio texto (INS-026).
const documentHistoryField = target =>
  ['INPUT', 'SELECT', 'TEXTAREA'].includes(target?.tagName) &&
  !!target.closest('#inspector') &&
  (target.tagName === 'SELECT' ||
    ['checkbox', 'radio', 'range'].includes(target.type) ||
    inspectorEdit.tracked(target)) &&
  inspectorEdit.field !== target &&
  !document.querySelector('dialog:modal');
const textureBrowser = new TextureBrowser(assets, {
  editor: textureEditor,
  external: externalImage,
  importSource: async mount => {
    const folder = await window.studio.addSource({ mount });
    if (folder) await openFolder(folder);
    return folder;
  },
  materialize: async reference => {
    const result = await materializeTexture(assets, reference, request =>
      window.studio.copyResources(request),
    );
    if (result?.folder) await openFolder(result.folder);
    return result;
  },
});
const inventoryState = new InventoryState();
let inventoryTools;
let referenceTools;
let inventoryWorkbench;
const preview = new Preview($('canvas'), assets);
let viewportResizeHandle = null,
  viewportResize = null,
  viewportResizeFrame = 0,
  previewPlatform = 'auto';
const viewportHandles = [];
let documents = [],
  active = 0,
  selected = null,
  rootName = '',
  mode = 'visual',
  silent = false,
  folded = new Set(),
  imported = [],
  drag = null;
let workStatus = '';
const scrollStates = new Map();
const interactions = new Interactions();
const playback = { enabled: false, running: false, speed: 1, duration: 20, time: 0, event: 'screen.enter' };
const playbackDocuments = new PlaybackDocumentState(playback);
function syncPlaybackControls() {
  for (const [id, value] of [
    ['preview-animation-time', playback.time],
    ['preview-animation-event', playback.event],
    ['preview-animation-speed', playback.speed],
  ]) {
    const input = document.getElementById(id);
    if (!input) continue;
    if (input.type === 'range') input.max = Math.max(20, playback.duration || 20);
    if (input.value !== String(value)) input.value = String(value);
  }
  workspaceChrome?.previewSettings?.refresh();
}
let lastScene = { items: [], warnings: [] };
// Enquadramento automático da prévia (UX-23): documentos já enquadrados e escolha de zoom da pessoa.
const framedDocuments = new WeakSet();
let zoomChosen = false,
  zoomBeforeFrame = null,
  framedZoom = null;
let preparingOpen = false,
  preparedScene = null;
const paintOpportunity = () =>
  new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
let preparedOpenQueue = Promise.resolve();
let scenarioTransactions;
let simulator,
  elementTools,
  traceKey = '';
const previewState = new PreviewState();
const multiSelection = new Set();
let controlClipboard, marqueeTool, actionEditor, localization, animationTools, nudgeController;
let inspectMode = 'visual',
  inputPreview;
let editingContext = null;
let editSelection = null;
const definitionIndex = new DefinitionReferenceIndex();
let propertyPanel, lastEditedDocument, lastEditedContext;
const previewCamera = new PreviewCamera($('viewport'), $('canvas')),
  peeledLayers = new WeakMap();
let inGame = false;
let codeDocument = null;
const doc = () => documents[active];
const editDoc = () => editSelection?.document || doc();
const editPath = () => editSelection?.path || selected;
// O controle como a gravação o enxerga: no modo definição, com os valores da própria definição.
const writtenNode = node =>
  ['definition', 'template'].includes(editSelection?.mode) &&
  editSelection.key === node.key &&
  !editDoc().readOnly
    ? nodeAsDefinition(node, get(editDoc().data, editPath()))
    : node;
function openStateTextureEditor(row, options) {
  const owner = doc(),
    reference = row.resolved,
    metadata = {
      ...assets.textureMetadata(reference),
      ...(row.image.value.nineslice_size !== undefined
        ? { nineslice_size: row.image.value.nineslice_size }
        : {}),
      ...(row.image.value.base_size !== undefined ? { base_size: row.image.value.base_size } : {}),
    };
  return textureEditor.open({
    reference,
    metadata,
    apply: row.binding
      ? undefined
      : result => {
          if (doc() !== owner) throw Error('O documento mudou. A cópia foi preservada.');
          return writeStateTexture(row, result.texture, options);
        },
  });
}
function openTextureEditorForNode(node, importImage = false) {
  const owner = doc(),
    project = assets.project,
    reference = node.value.texture || '',
    metadata = {
      ...assets.textureMetadata(reference),
      ...(node.value.nineslice_size !== undefined ? { nineslice_size: node.value.nineslice_size } : {}),
      ...(node.value.base_size !== undefined ? { base_size: node.value.base_size } : {}),
    };
  let expected = reference;
  const apply = result => {
    const current = lastScene.items.find(n => n.key === node.key);
    if (doc() !== owner || !current || (current.value.texture || '') !== expected)
      throw Error('O controle mudou. A cópia foi salva; selecione o destino novamente.');
    writeNodeProperties(current, appliedTextureProperties(result));
    expected = result.texture;
  };
  if (importImage) return textureEditor.localImageImport({ apply, project });
  return textureEditor.open({ reference, metadata, apply, project, create: !assets.texturePath(reference) });
}
const toastArea = new ToastArea($('toast'), { guard: safe });
const noticeHistory = new NoticeHistory(toastArea, document.querySelector('footer'));
const heldFailures = new WeakSet();
const translated = text => interfaceLanguage?.t(text) ?? text;
function toast(message) {
  toastArea.note(message);
}
function logBug(error) {
  if (isBug(error))
    window.studio.logFailure?.({ message: String(error?.message), stack: String(error?.stack) });
}
// What the main process refused and what escaped from the code stay on screen. What the screen
// itself refuses is a quick note.
function reportFailure(error) {
  if (heldFailures.has(error)) return;
  logBug(error);
  // Código do Node, como ENOENT ou EBUSY, e imagem que não decodifica viram frase (TEX-16).
  // What the main process refused is already written for the person, with the action in it.
  const readable = window.studio.refused?.(error?.message) ? null : readableError(error);
  let shown;
  if (readable && readable !== String(error?.message ?? error)) toast((shown = readable));
  else if (isBug(error))
    toastArea.hold({ message: (shown = plainFailure(error)), detail: technicalDetail(error) });
  else if (window.studio.refused?.(error?.message))
    toastArea.hold({ message: (shown = plainFailure(error)) });
  else toastArea.note((shown = plainFailure(error)), { severity: 'warning' });
  // O aviso some ou é fechado: o Console de Problemas e Diagnósticos guarda o que foi mostrado, e o
  // tipo da falha quando ela escapou do código. O detalhe técnico vai para o registro em userData (UX-13).
  problems?.log(shown + (isBug(error) && error?.name ? ' (' + error.name + ')' : ''));
}
// Promessa rejeitada sem tratamento (o hover do editor de código, por exemplo) vira o mesmo aviso
// de falha, com o detalhe técnico para copiar. Cancelamento do Monaco não é falha.
window.addEventListener('unhandledrejection', event => {
  const reason = event.reason;
  if (reason?.name === 'Canceled' || reason?.message === 'Canceled' || reason?.name === 'AbortError') return;
  reportFailure(
    reason instanceof Error
      ? reason
      : Object.assign(new Error(String(reason)), { name: 'UnhandledRejection' }),
  );
});
function safe(fn) {
  return async (...args) => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e.code === 'copy-consent') {
        confirmCopy(e, { apply: () => safe(() => withCopyConsent(() => fn(...args)))() });
        return;
      }
      inspectorEdit.reject();
      reportFailure(e);
      console.error(e);
    }
  };
}
function button(text, click, className = '') {
  const b = document.createElement('button');
  b.textContent = text;
  b.className = className;
  b.onclick = safe(click);
  return b;
}
function bind(id, fn) {
  $(id).onclick = safe(fn);
}
const completionCatalog = createCompletionCatalog({
  registry,
  assets,
  document: editDoc,
  registrationDocuments: () => variableSources().filter(source => Array.isArray(source.data?.ui_defs)),
  selection: () => lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected))),
  globals: effectiveGlobals,
  globalRevision: () =>
    String(assets.revision) +
    '|' +
    documents
      .filter(document => document.name.endsWith('_global_variables.json'))
      .map(document => document.revision)
      .join(','),
  translate: text => interfaceLanguage?.t(text) ?? text,
});
function navigationSource(source = editDoc()) {
  if (!source) return null;
  const file = assets.documentSources.get(source.data) || {};
  return {
    document: source,
    data: source.data,
    text: source.text,
    path: source.path || null,
    name: source.name,
    role: source.readOnly ? 'vanilla' : file.role || 'project',
    pack: file.source || source.contextProject || file.role || '',
  };
}
function navigationSources() {
  const byPath = new Map(),
    memory = new Map(),
    openByPath = new Map(documents.filter(d => d.path).map(d => [d.path, d])),
    openByData = new Map(documents.map(d => [d.data, d]));
  for (const data of registry.documents) {
    const file = assets.documentSources.get(data) || {},
      open = openByData.get(data) || openByPath.get(file.path),
      source = open
        ? navigationSource(open)
        : {
            data,
            text: file.text || JSON.stringify(data, null, 2),
            path: file.path || null,
            name: file.relative?.split('/').at(-1) || (data.namespace || 'definitions') + '.json',
            role: file.role || 'unknown',
            pack: file.source || file.role || '',
          };
    if (source.path) byPath.set(source.path, source);
    else memory.set(source.document || data, source);
  }
  for (const document of documents) {
    const source = navigationSource(document);
    if (source.path) byPath.set(source.path, source);
    else memory.set(document, source);
  }
  return [...byPath.values(), ...memory.values()];
}
function renameCodeSymbol(position) {
  const token = referenceTokenAt(editor, position);
  if (token?.kind === 'variable') {
    const candidates = variableTargetsAt(token.reference, position);
    if (candidates.length !== 1)
      throw Error(
        'A variável não possui uma declaração única neste escopo. Revise as origens em Variáveis e Definições.',
      );
    variableStudio.rename(candidates[0]);
    return;
  }
  return codeNavigation.rename(position);
}
function openNavigationRow(row) {
  const target = variableDocument(row.source);
  if (target.text !== row.source.text) throw Error('O arquivo mudou; atualize a busca.');
  // A code jump changes the source being edited, not the composition being
  // previewed. Opening a tab/context remains an explicit preview action.
  if (row.kind === 'namespace-declaration') {
    selected = null;
    editSelection = { document: target, path: [], mode: 'definition' };
    syncCode();
    renderTabs();
    renderTree();
    renderInspector();
    setMode('split');
  } else openSourceDefinition(target.data, row.control || row.path);
  editor.dispatch({
    selection: { anchor: row.from, head: row.to },
    effects: codeScrollIntoView(row.from, { y: 'center' }),
  });
  selectCodeControl();
  editor.focus();
}
function captureNavigation() {
  return {
    owner: doc(),
    source: editDoc(),
    root: rootName,
    selected: selected && [...selected],
    editing: editSelection && { ...editSelection, path: [...(editSelection.path || [])] },
    mode,
    context: editingContext,
    ownerRevision: doc().revision,
    multi: [...multiSelection],
    selection: editor.state.selection.main,
    view: editor.workspace?.editor.saveViewState(),
  };
}
function restoreNavigation(state) {
  if (!documents.includes(state.owner) || !documents.includes(state.source)) return false;
  selectDocument(documents.indexOf(state.owner));
  rootName = state.root;
  selected = state.selected;
  editSelection = state.editing;
  editingContext = state.owner.revision === state.ownerRevision ? state.context : null;
  multiSelection.clear();
  for (const key of state.multi || []) multiSelection.add(key);
  syncCode();
  render();
  setMode(state.mode);
  const length = editor.state.doc.length;
  editor.dispatch({
    selection: {
      anchor: Math.min(length, state.selection.anchor),
      head: Math.min(length, state.selection.head),
    },
  });
  if (state.view) editor.workspace?.editor.restoreViewState(state.view);
  editor.focus();
  return true;
}
function selectCodeParent() {
  selectCodeControl();
  const source = editDoc(),
    path = controlPathAt(source, editor.state.selection.main.head);
  if (path.length < 4) throw Error('Este controle já é uma definição raiz.');
  const parent = path.slice(0, -3),
    position = source.offset(parent);
  editor.dispatch({
    selection: { anchor: position },
    effects: codeScrollIntoView(position, { y: 'center' }),
  });
  selectCodeControl();
  followSelection(false);
}
const selectionEffect = StateEffect.define();
const selectionField = StateField.define({
  create: () => Decoration.none,
  update: (value, tr) => {
    value = value.map(tr.changes);
    for (const e of tr.effects) if (e.is(selectionEffect)) value = Decoration.set(e.value);
    return value;
  },
  provide: f => EditorView.decorations.from(f),
});
function followSelection(navigate = true) {
  if (!doc()) return;
  const target = editDoc(),
    path = editPath(),
    start = path ? target.offset(path) : 0,
    raw = path ? get(target.data, path) : null;
  const nodes = lastScene.items.filter(n =>
      multiSelection.size ? multiSelection.has(n.key) : n.key === (editSelection?.key || keyOf(selected)),
    ),
    paths = [...(path ? [path] : []), ...nodes.filter(n => n.editable && target === doc()).map(n => n.path)],
    lines = new Set();
  for (const p of paths) {
    const node = findNodeAtLocation(target.tree, p);
    if (!node) continue;
    let pos = editor.state.doc.lineAt(Math.min(node.offset, editor.state.doc.length)).from,
      last = editor.state.doc.lineAt(Math.min(node.offset + node.length, editor.state.doc.length)).from;
    while (pos <= last) {
      lines.add(pos);
      const line = editor.state.doc.lineAt(pos);
      if (line.to >= editor.state.doc.length) break;
      pos = line.to + 1;
    }
  }
  const marks = [...lines]
    .sort((a, b) => a - b)
    .map(pos => Decoration.line({ class: 'cm-selected-control' }).range(pos));
  editor.dispatch({
    effects: [
      selectionEffect.of(marks),
      ...(raw && navigate ? [codeScrollIntoView(start, { y: 'center' })] : []),
    ],
  });
  const symbols = selectedSimulationSymbols(
    nodes.length ? nodes : [{ raw, value: raw, vars: {}, key: 'code-selection' }],
    lastScene.items,
  );
  simulator.focusedSymbol = null;
  simulator.selectedSymbols = symbols;
  simulator.selectionLabel =
    nodes.length > 1 ? nodes.length + ' elementos' : nodes[0]?.runtimeName || path?.at(-1) || '';
  if (navigate) {
    simulator.kind.value = 'all';
    simulator.search.value = '';
  }
  simulator.renderList();
}

const theme = EditorView.theme(
  {
    '&': { backgroundColor: 'var(--code-bg)', color: 'var(--code-text)' },
    '.cm-content': { caretColor: '#71ebba' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#71ebba', borderLeftWidth: '2px' },
    '.cm-gutters': { backgroundColor: '#161f2b', color: '#71849b', border: 'none' },
    '.cm-activeLine': { backgroundColor: '#ffffff06' },
    '.cm-activeLineGutter': { backgroundColor: '#253344' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: '#40675188' },
  },
  { dark: true },
);
const editor = new MainCodeEditor({
  toggleSidebars: () => workspace.toggleSidebars(),
  navigationToken: position => codeNavigation.token(position),
  rename: renameCodeSymbol,
  navigate: (position, action) => safe(() => codeNavigation.run(position, action))(),
  navigationHistory: direction => codeNavigation.history(direction),
  selectParent: selectCodeParent,
  parent: $('editor'),
  selectionEffect,
  catalog: completionCatalog,
  settings: () => settings.values,
  translate: text => interfaceLanguage?.t(text) ?? text,
  error: error => {
    toast(error.message);
    console.error(error);
  },
  undo,
  redo,
  format: safe(formatCode),
  documentation: property => openDocumentation(property, toast),
  reference: property => openReferenceEntry(property),
  diagnostics: source => diagnosticCache.get(source, registry, assets),
  fix: (source, fix) => {
    applyQuickFix(source, fix);
    changed();
  },
  referencePreview: async ref => {
    const image = await assets.load(ref);
    if (!image?.naturalWidth) return null;
    const canvas = document.createElement('canvas'),
      ratio = Math.min(1, 160 / image.naturalWidth, 120 / image.naturalHeight);
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return { url: canvas.toDataURL('image/png'), width: image.naturalWidth, height: image.naturalHeight };
  },
  referenceHover: (ref, token) => {
    if (token.kind === 'variable') {
      const targets = variableTargetsAt(ref, token.from);
      return targets.length
        ? 'Variável ' +
            ref +
            ' → ' +
            targets.map(row => row.source.path + ' / ' + row.path.join('/')).join(' · ')
        : null;
    }
    const path = assets.texturePath(ref);
    return path ? 'Textura: ' + path : null;
  },
  handlers: {
    contextmenu: (event, view) => {
      contextMenu?.remove();
      contextMenu = codeContextMenu(event, view, {
        symbol: position => codeNavigation.token(position),
        rename: renameCodeSymbol,
        navigate: (position, action) => safe(() => codeNavigation.run(position, action))(),
        parent: selectCodeParent,
        back: () => codeNavigation.history(-1),
        forward: () => codeNavigation.history(1),
        suggest: () => editor.triggerCompletion(),
        offlineReference: property => {
          if (!openReferenceEntry(property)) referenceBook.open();
        },
        documentation: property => openDocumentation(property, toast),
        document: editDoc,
        variable: (name, pos) => openVariableReference(name, pos),
        variableUses: name => variableStudio.open(4, name),
        variables: () => variableStudio.open(1),
        lookup: (ref, data) => registry.lookup(ref, data),
        open: openSourceDefinition,
        error: toast,
        undo,
        redo,
        format: formatCode,
        select: selectItem,
        instances: (source, path) =>
          lastScene.items.filter(
            n =>
              (keyOf(n.originPath || n.path) === keyOf(path) &&
                (n.context === source.data || assets.documentSources.get(n.context)?.path === source.path)) ||
              (n.editable && source === doc() && keyOf(n.path) === keyOf(path)),
          ),
      });
      return true;
    },
    focus: () => window.studio.setEditorFocused?.(true),
    blur: () => window.studio.setEditorFocused?.(false),
    mousedown: (event, view) => {
      if (event.button !== 0) return false;
      const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
      if (pos == null) return false;
      if (event.ctrlKey && event.shiftKey && event.detail === 2) {
        event.preventDefault();
        view.dispatch({ selection: { anchor: pos } });
        selectCodeControl();
        followSelection(false);
        return true;
      }
      if (!event.ctrlKey) return false;
      if (event.shiftKey) {
        const symbol = referenceTokenAt(view, pos);
        if (symbol && ['variable', 'binding'].includes(symbol.kind)) {
          event.preventDefault();
          view.dispatch({ selection: { anchor: pos } });
          selectCodeControl();
          followSelection(false);
          toggleSimulation(true);
          simulator.focusSymbol(symbol.reference);
          return true;
        }
        // O primeiro clique do Ctrl+Shift+duplo clique não abre navegação por cima da seleção.
        return false;
      }
      if (codeNavigation.token(pos)) {
        event.preventDefault();
        safe(() => codeNavigation.run(pos))();
        return true;
      }
      const token = referenceTokenAt(view, pos);
      if (token?.kind === 'variable') {
        event.preventDefault();
        safe(() => openVariableReference(token.reference, token.from))();
        return true;
      }
      if (textureReference(token?.reference)) {
        const path = assets.texturePath(token.reference),
          file = assets.files.find(row => row.path === path);
        if (file) {
          event.preventDefault();
          safe(() => showAsset(file))();
          return true;
        }
      }
      return false;
    },
  },
  update: update => {
    // Code selection stays in Monaco; Ctrl+Shift+double click explicitly selects the preview control.
    if (!silent && update.docChanged && doc()) {
      if (editDoc() !== doc() && editSelection) editSelection.mode = 'definition';
      lastEditedDocument = editDoc();
      lastEditedContext = doc();
      editDoc().setText(update.state.doc.toString());
      changed(false);
    }
  },
});
const codeNavigation = new CodeNavigation({
  source: navigationSource,
  sources: navigationSources,
  documentFor: variableDocument,
  commitRename: commitVariableChanges,
  open: openNavigationRow,
  capture: captureNavigation,
  restore: restoreNavigation,
  focus: () => editor.focus(),
  error: toast,
});
window.studio.onCompletion?.(() => {
  if (editor.hasFocus) editor.triggerCompletion();
});
function formatCode() {
  if (!editDoc().valid) throw Error('Corrija a sintaxe antes de formatar.');
  editDoc().format(settings.values.indent);
  changed();
}
function indentCode(view, back = false) {
  const { from, to } = view.state.selection.main,
    first = view.state.doc.lineAt(from),
    last = view.state.doc.lineAt(to);
  if (!back && from === to) {
    view.dispatch(
      view.state.replaceSelection(
        ' '.repeat(settings.values.indent - ((from - first.from) % settings.values.indent)),
      ),
    );
    return true;
  }
  const changes = [];
  for (let number = first.number; number <= last.number; number++) {
    const line = view.state.doc.line(number);
    if (line.from === to && number !== first.number) break;
    if (back) {
      const match = line.text.match(new RegExp('^(?: {1,' + settings.values.indent + '}|\\t)'));
      if (match) changes.push({ from: line.from, to: line.from + match[0].length, insert: '' });
    } else changes.push({ from: line.from, insert: ' '.repeat(settings.values.indent) });
  }
  view.dispatch({ changes });
  return true;
}
function syncCode() {
  const target = editDoc();
  if (!target) return;
  codeDocument = target;
  silent = true;
  try {
    editor.openDocument(target);
  } finally {
    silent = false;
  }
}

const currentUnsavedWork = () =>
  unsavedWork({
    documents,
    languages: [...(localization?.documents.values() || [])],
    textures: textureEditor.unsavedDrafts(),
    nudge: nudgeController?.pending,
    inspector: inspectorEdit.pending,
    animation: animationTools?.pendingSprite().length > 0,
  });
const syncUnsavedWork = unsavedWorkSync({
  read: currentUnsavedWork,
  active: doc,
  publish: value => {
    window.studio.setDirty(value);
    refreshStatus();
  },
  tabs: renderTabs,
  title: text => {
    document.title = text;
  },
});
documentChanges.add(() => {
  recover();
  syncUnsavedWork();
});
langDocumentChanges.add(() => {
  recover();
  syncUnsavedWork();
});
const claimsDraft = state => ['saved', 'failed'].includes(state.phase);
const recoveryWriter = new RecoveryWriter({
  store: { write: request => window.studio.recovery({ action: 'write', ...request }) },
  rows: () => recoveryRows(currentUnsavedWork(), documents),
  enabled: () => settings.values.autoSave,
  changed: (state, previous) => {
    if (state.phase === 'failed' && previous.phase !== 'failed') toast(state.message);
    if (claimsDraft(state) || claimsDraft(previous)) refreshWorkStatus();
  },
});
function recover() {
  recoveryWriter.schedule();
}
// A cor da barra segue a gravidade do que ela mostra (UX-16).
const statusLine = statusBar($('status'), { translate: text => interfaceLanguage?.t(text) ?? text });
const documentHistory = new DocumentHistory(indexedHistoryStore(indexedDB), {
  error: error => {
    statusLine.show(failureLine('Histórico local não salvo', error), 'error');
  },
});
documentChanges.add(document => {
  if (document.revision > 1) documentHistory.schedule(document);
});
const saves = new SaveGuard();
const diskBanner = new DiskChangeBanner({
  compare: safe(() => settleDiskChange(doc(), { compare: true })),
  reload: safe(() => settleDiskChange(doc(), { choice: 'reload' })),
  keep: () => {
    keepDiskChange(doc());
    renderDiskBanner();
  },
});
$('tabs').after(diskBanner.element);
// Coming back from another program is when a file edited there shows up.
window.addEventListener('focus', () => void reviewDisk());
const autoSave = new AutoSave({
  documents: () => (window.studio.platform === 'desktop' ? documents : []),
  busy: () => !appState.ready || editor.composing || !!drag || !!viewportResize,
  saving: target => saves.saving(target),
  turn: (target, text, work) => saves.run(target, { text, mode: 'automatic' }, work),
  write: async (target, text, expected) => {
    const result = await window.studio.save({ file: target.path, text, expected, automatic: true });
    if (!result?.conflict) return result;
    flagDiskChange(target, result);
    throw Error(diskConflictText.autosave);
  },
  saved: async (target, result) => {
    await documentHistory.flush(target);
    syncUnsavedWork();
    recover();
    toastArea.release(target);
    statusLine.show(
      (result.backupFailed ? backupWarning : 'Salvo automaticamente') + ' · ' + target.name,
      result.backupFailed ? 'warning' : 'ok',
    );
    if (target === doc()) void recentSnapshots.capture(result.path).catch(() => {});
  },
  error: (target, error) => {
    statusLine.show(failureLine('Autosave · ' + target.name, error), 'error');
    // The warning bar of the file already says what to do about a conflict.
    if (!target.externalConflict) holdSaveFailure(target, error, () => save(false, target));
  },
});
let codeRenderTimer;
function changed(code = true) {
  if (!variableHistory.applying) variableHistory.enabled = false;
  stopPreparation();
  clearTimeout(codeRenderTimer);
  if (code) {
    syncCode();
    render();
    variableStudio?.refresh();
  } else {
    codeRenderTimer = setTimeout(refreshTypedPreview, 300);
    $('status').textContent = 'Atualizando prévia…';
  }
  recover();
}
const openedWithProblem = new WeakSet();
// Arquivo que abriu sem leitura: a pessoa cai direto no primeiro erro, e só nessa hora,
// para o cursor nunca pular enquanto ela digita.
function revealOpenedProblem() {
  const target = doc();
  if (!openedWithProblem.delete(target) || target.valid) return;
  const problem = documentProblem(target),
    position = Math.min(problem.offset, editor.state.doc.length);
  setMode(problem.limit ? 'code' : 'split');
  editor.dispatch({
    selection: { anchor: position },
    effects: codeScrollIntoView(position, { y: 'center' }),
  });
  editor.focus();
  toast(openNotice(target, translated));
}
function addDocument(value) {
  confirmPendingEdits();
  workspaceHome?.close();
  // Os documentos que o worker já tem continuam valendo: o arquivo novo atravessa sozinho (BLD-15).
  stopPreparation(preparationWorker.pending.size === 0);
  scenarioTransactions?.cancel();
  editingContext = null;
  const existing = value.path && documents.findIndex(d => d.path === value.path);
  if (existing !== false && existing !== null && existing !== undefined && existing >= 0) {
    selectDocument(existing);
    const open = documents[existing];
    open.identity = value.identity || open.identity;
    if (open.text !== value.text) {
      if (open.dirty) {
        // Reading the file again tells what the disk has now. What the tab is based on stays.
        if (open.saved !== value.text)
          flagDiskChange(open, { text: value.text, lossless: value.lossless ?? true, missing: false });
      } else {
        documents[existing] = new Document({
          ...value,
          prepared: assets.preparedFile(value.path, value.text),
        });
        documents[existing].contextProject = open.contextProject;
        layoutCache = null;
        measuredUsage = null;
      }
    }
  } else {
    documents.push(new Document({ ...value, prepared: assets.preparedFile(value.path, value.text) }));
    active = documents.length - 1;
  }
  const opened = doc();
  if (!opened.valid) openedWithProblem.add(opened);
  opened.historyReady = documentHistory.attach(opened).then(() => {
    if (opened.historyConflict && !opened.recovered)
      toast('Histórico anterior preservado, mas o arquivo mudou fora do aplicativo; ele não foi aplicado.');
  });
  doc().contextProject ??= assets.project ?? null;
  void watchOpenDocuments();
  inventoryTools?.clearGhost();
  if (inventoryTools) {
    inventoryTools.enabled = false;
    inventoryTools.drag = null;
    inventoryTools.hover = null;
  }
  multiSelection.clear();
  selected = null;
  editSelection = null;
  rootName = '';
  syncCode();
  render();
  if (!doc().lossless) toast(textLock.detail);
  if (variableStudio && /_(?:global_variables|ui_defs)\.json$/i.test(doc().name))
    variableStudio.open(doc().name.endsWith('_ui_defs.json') ? 3 : 0);
}
function prepareOpen(run, fileName = '') {
  const next = preparedOpenQueue.catch(() => {}).then(() => prepareOpenInternal(run, fileName));
  preparedOpenQueue = next;
  return next;
}
async function prepareOpenInternal(run, fileName) {
  // Worker parado continua valendo para a próxima aba (BLD-15); só um trabalho em curso é interrompido.
  stopPreparation(preparationWorker.pending.size === 0);
  const dialog = document.createElement('dialog'),
    title = document.createElement('h2'),
    label = document.createElement('p'),
    progress = document.createElement('progress');
  dialog.className = 'operation-preview';
  dialog.setAttribute('aria-label', 'Preparando prévia');
  title.textContent = 'Preparando arquivo e prévia';
  label.textContent = fileName ? 'Lendo o arquivo…' : 'Resolvendo controles, bindings e recursos…';
  label.setAttribute('role', 'status');
  progress.setAttribute('aria-label', 'Preparação da prévia');
  dialog.append(title);
  if (fileName) {
    const target = document.createElement('p');
    target.className = 'operation-preview-file';
    target.textContent = fileName;
    target.setAttribute('data-user-content', 'true');
    dialog.append(target);
  }
  dialog.append(label, progress);
  dialog.addEventListener('cancel', e => e.preventDefault());
  document.body.append(dialog);
  dialog.showModal();
  const started = performance.now(),
    before = { misses: performanceStats.misses, frames: performanceStats.frames };
  const wasRunning = playback.running;
  playback.running = false;
  preparingOpen = true;
  preparedScene = null;
  try {
    await paintOpportunity();
    if ((await run(label)) === false && fileName) return;
    await prepareDependencies();
    // JSON inválido desde a abertura não tem cena a preparar: vale o que os diagnósticos mostram.
    if (!doc().data) return;
    await document.fonts.ready;
    await prepareCurrentScene();
    let loaded = 0;
    for (let pass = 0; pass < 3; pass++) {
      const scene = currentLayout(),
        textures = new Set();
      for (const n of scene.items) {
        if (n.hidden || n.alpha <= 0) continue;
        for (const texture of [
          n.value.texture,
          ...(n.value.type === 'custom' ? preview.customTextures(n) : []),
        ])
          if (
            typeof texture === 'string' &&
            !assets.images.get(texture)?.naturalWidth &&
            !['missing', 'error', 'unresolved'].includes(assets.imageStatus.get(texture)?.state)
          )
            textures.add(texture);
      }
      if (!textures.size) {
        preparedScene = scene;
        break;
      }
      const list = [...textures];
      for (let i = 0; i < list.length; i += 8) {
        label.textContent = 'Preparando texturas: ' + Math.min(i + 8, list.length) + ' / ' + list.length;
        progress.max = list.length;
        progress.value = i;
        await Promise.all(list.slice(i, i + 8).map(texture => assets.load(texture)));
        loaded += Math.min(8, list.length - i);
        await paintOpportunity();
      }
      textureRevision++;
      preparedScene = await prepareCurrentScene();
    }
    performanceStats.lastOpen = {
      elapsedMs: performance.now() - started,
      layouts: performanceStats.misses - before.misses,
      texturesPrepared: loaded,
      intermediatePaints: performanceStats.frames - before.frames,
    };
  } catch (error) {
    // Documento ou índice mudou no meio: a preparação perdeu o sentido, e a tela desenha o que vale agora.
    if (error.name !== 'AbortError') throw error;
  } finally {
    preparingOpen = false;
    dialog.close();
    dialog.remove();
    try {
      draw(preparedScene || undefined);
      renderTree();
      renderInspector();
      renderDiagnostics(lastScene);
      refreshStatus();
      revealOpenedProblem();
    } finally {
      preparedScene = null;
      playback.running = wasRunning;
      tickAt = performance.now();
      if (wasRunning) scheduleTick();
      void warmPreparation().catch(e => {
        preparation.phase = 'partial';
        preparation.error = e.message;
      });
    }
  }
}
// Só um projeto fica carregado por vez, e ele acompanha a aba em foco: a aba resolve definições e
// texturas sempre com o pack dela.
const projectPending = target => !!target?.contextProject && target.contextProject !== assets.project;
const projectLabels = new Map();
const projectLabel = id =>
  assets.sources.get(id)?.label ?? projectLabels.get(id) ?? id.split(/[\\/]/).filter(Boolean).at(-1);
// Reler um pack leva tempo, e quem termina por último vira o projeto aberto: as trocas de índice seguem a
// ordem dos pedidos.
let indexing = Promise.resolve();
function inIndexOrder(run) {
  const next = indexing.catch(() => {}).then(run);
  indexing = next;
  return next;
}
async function ensureDocumentProject(target, { strict = false } = {}) {
  if (!projectPending(target)) return false;
  try {
    const switched = await inIndexOrder(async () => {
      if (!projectPending(target)) return false;
      const folder = await window.studio.reindexProject?.(target.contextProject);
      if (folder) await indexNow(folder);
      return !!folder;
    });
    if (!switched) return false;
    clearAssetPreview();
    toast('Projeto ativo: ' + projectLabel(assets.project) + '. Cada aba usa o pack dela.');
    return true;
  } catch (error) {
    if (strict) throw error;
    toast(error.message);
    return false;
  }
}
// Aba aberta por um salto, como ir à definição: nasce no projeto de onde a pessoa veio.
function jumpDocument(options) {
  const target = new Document(options);
  target.contextProject = doc()?.contextProject ?? assets.project ?? null;
  documents.push(target);
  return target;
}
// Foco vindo de aba ou menu: ativa o projeto do documento antes de desenhar, e a seleção recomeça.
async function activateDocument(i) {
  const target = documents[i];
  if (!target) return;
  // Trocar de aba fecha o modo Animação: o que ainda não foi gravado só se perde com um sim (ANIM-37).
  if (target !== doc() && animationTools?.active && !animationTools.leave()) return;
  await ensureDocumentProject(target);
  active = documents.indexOf(target);
  // A seleção múltipla guarda chaves do documento anterior (INS-016).
  multiSelection.clear();
  selected = null;
  editSelection = null;
  rootName = '';
  syncCode();
  render();
}
// Foco vindo de um salto, como ir à origem de um controle: a seleção é de quem chamou, e o projeto da
// aba chega em seguida.
function selectDocument(i) {
  active = i;
  if (projectPending(documents[i]))
    void prepareOpen(async () => {
      if (await ensureDocumentProject(doc())) render();
    });
}
function renderTabs() {
  const captions = tabCaptions(documents, projectLabel);
  $('tabs').replaceChildren(
    ...documents.map((d, i) => {
      const b = button(
        (documentUnsaved(d) ? '● ' : '') +
          captions[i] +
          (d.readOnly ? ' ◇' : '') +
          (d.externalConflict ? ' ⚠' : '') +
          (d.recovered && documentUnsaved(d) ? ' · ' + translated('recuperado') : ''),
        () => prepareOpen(() => activateDocument(documents.indexOf(d))).then(() => reviewDisk([d.path])),
        'tab' + (i === active ? ' active' : '') + (editSelection?.document === d ? ' editing' : ''),
      );
      // The strip of tabs holds file names, so the interface dictionary stays out of it.
      b.title =
        (d.path || translated('Documento local')) +
        (d.contextProject ? '\nPack: ' + projectLabel(d.contextProject) : '') +
        (!d.lossless
          ? '\n' + translated(textLock.detail)
          : d.readOnly
            ? '\n' + translated('Referência protegida: salvar cria uma cópia.')
            : '') +
        (d.externalConflict ? '\n' + translated(diskConflictText.status) : '') +
        (d.recovered ? '\n' + translated('Rascunho recuperado: salve para concluir.') : '');
      b.onauxclick = event => {
        if (event.button === 1) closeTab(i);
      };
      // Botão direito abre o menu da aba em vez de fechar na hora; o X fecha com um clique (UX-17).
      b.oncontextmenu = event => {
        contextMenu?.remove();
        contextMenu = tabContextMenu(
          event,
          [
            { label: translated('Fechar aba'), run: () => closeTab(documents.indexOf(d)) },
            {
              label: translated('Fechar outras abas'),
              run: () => closeOtherTabs(d),
              disabled: documents.length < 2,
            },
            {
              label: translated('Copiar caminho'),
              run: () => navigator.clipboard.writeText(d.path).catch(error => toast(plainFailure(error))),
              disabled: !d.path,
            },
          ],
          { label: translated('Menu da aba') },
        );
      };
      const close = document.createElement('span');
      close.className = 'tab-close';
      close.setAttribute('aria-hidden', 'true');
      close.title = translated('Fechar aba') + ' · Ctrl+W';
      close.onclick = event => {
        event.stopPropagation();
        closeTab(documents.indexOf(d));
      };
      b.append(close);
      return b;
    }),
  );
  refreshSaveCommands();
  renderDiskBanner();
}
function renderDiskBanner() {
  const target = doc();
  if (target && warnsAboutDisk(target)) diskBanner.show(target.externalDisk);
  else diskBanner.hide();
}
const watchOpenDocuments = () => assets.syncWatches(documents.map(d => d.path).filter(Boolean));
// Fecha as outras abas uma a uma; cada uma com alteração pergunta antes, como no X.
function closeOtherTabs(keep) {
  for (const other of documents.filter(d => d !== keep)) {
    const at = documents.indexOf(other);
    if (at >= 0) closeTab(at);
  }
}
function closeTab(i, { discard = false } = {}) {
  if (!documents[i]) return;
  confirmPendingEdits();
  if (
    !discard &&
    documentUnsaved(documents[i]) &&
    !confirm('Fechar e descartar as alterações de ' + documents[i].name + '?')
  )
    return;
  void documentHistory.flush(documents[i]);
  editor.closeDocument(documents[i]);
  toastArea.release(documents[i]);
  const focused = doc();
  documents.splice(i, 1);
  editSelection = null;
  // Fechar outra aba não tira o foco da que está aberta, nem troca o projeto por causa disso.
  selectDocument(
    documents.includes(focused) ? documents.indexOf(focused) : Math.min(active, documents.length - 1),
  );
  if (!documents.length)
    addDocument({ text: JSON.stringify({ namespace: 'minha_ui', main: templates.panel }, null, 2) });
  else {
    selected = null;
    rootName = '';
    syncCode();
    render();
  }
  recover();
  void watchOpenDocuments();
}
function select(path) {
  multiSelection.clear();
  selected = path;
  editSelection = null;
  syncCode();
  renderTree();
  renderInspector();
  draw();
  followSelection();
}
function selectCodeControl() {
  const source = editDoc();
  if (!source?.valid) return;
  const path = controlPathAt(source, editor.state.selection.main.head);
  if (!path.length) return;
  const matches = lastScene.items.filter(
    n =>
      (keyOf(n.originPath || n.path) === keyOf(path) &&
        (n.context === source.data || assets.documentSources.get(n.context)?.path === source.path)) ||
      (n.editable && source === doc() && keyOf(n.path) === keyOf(path)),
  );
  const n =
    matches.find(n => n.key === (editSelection?.key || keyOf(selected))) ||
    matches.find(n => !n.hidden && !n.stateHidden) ||
    matches[0];
  if (!n) return;
  if (editSelection?.key === n.key) return;
  selected = n.path;
  editSelection = { document: source, path, key: n.key };
  renderTree();
  renderInspector();
  draw(lastScene);
}
function insideEditingContext(node) {
  if (!editingContext || editingContext.document !== doc()) return true;
  for (let parent = node; parent?.key; parent = parent.parent)
    if (parent.key === editingContext.key) return true;
  return false;
}
function previewCandidates(point, options) {
  return preview
    .candidates(point, options)
    .filter(
      node => insideEditingContext(node) && node.key !== editingContext?.key && node.value.type !== 'screen',
    );
}
const pickActionControl = options =>
  pickPreviewControl({
    canvas: $('canvas'),
    candidates: event => previewCandidates(preview.point(event)),
    ...options,
  });
// O Inspector de animação também recebe o arraste numérico (INS-008).
const inspectorNumericScrub = new NumericScrub(document, {
  within: '#inspector,#animation-keyframe-inspector',
});
function pickPreviewHit(event) {
  return previewCandidates(preview.point(event))[0] || null;
}
// D16: sem alvo visual, o menor contêiner sob o ponteiro responde, exceto a raiz e a raiz do
// contexto de edição. Vale para o clique simples e para Ctrl+clique (DES-30).
function containerAtPoint(point) {
  return smallestContainerAt(lastScene.items, point, {
    root: false,
    accept: node => insideEditingContext(node) && node.key !== editingContext?.key,
  });
}
function pickPreviewTarget(event) {
  return pickPreviewHit(event) || containerAtPoint(preview.point(event));
}
const previousChildren = new WeakMap();
function navigateAncestor(direction) {
  const node = lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected)));
  if (!node) return;
  let remembered = previousChildren.get(doc());
  if (!remembered) previousChildren.set(doc(), (remembered = new Map()));
  if (direction < 0) {
    if (node.parent?.key) {
      remembered.set(node.parent.key, node.key);
      selectItem(node.parent);
    }
  } else {
    const child = lastScene.items.find(n => n.key === remembered.get(node.key)) || node.kids?.[0];
    if (child) selectItem(child);
  }
}
document.addEventListener('keydown', event => {
  if (
    !event.altKey ||
    !['ArrowUp', 'ArrowDown'].includes(event.key) ||
    event.target.closest('input,textarea,select,.cm-editor,.monaco-editor,.studio-code-editor')
  )
    return;
  event.preventDefault();
  navigateAncestor(event.key === 'ArrowUp' ? -1 : 1);
});
function selectItem(item) {
  if (nudgeController?.session && nudgeController.session.target.key !== item?.key) {
    nudgeController.flush();
    item = lastScene.items.find(n => n.key === item?.key) || item;
  }
  animationTools?.syncSelection(item);
  if (!insideEditingContext(item)) editingContext = null;
  const prior = editSelection;
  multiSelection.clear();
  const source = sourceTarget(item);
  if (!source) return;
  selected = item.path;
  editSelection =
    prior?.key === item.key && ['definition', 'template'].includes(prior.mode)
      ? prior
      : { ...source, key: item.key, mode: 'instance' };
  syncCode();
  renderTabs();
  renderTree();
  renderInspector();
  revealTreeSelection();
  draw();
  followSelection();
}
// A hierarquia marca o que foi selecionado no canvas e abre os pais recolhidos (INS-022).
// Sem pai para abrir, só troca a marca, sem montar a árvore de novo.
function revealTreeSelection() {
  if (animationTools?.active || !doc()) return;
  const path = (editSelection?.document === doc() ? editSelection.path : selected) || [],
    key = keyOf(path),
    tree = $('tree');
  let reopened = false;
  for (let i = 1; i < path.length; i++) reopened = folded.delete(keyOf(path.slice(0, i))) || reopened;
  const rows = [...tree.querySelectorAll('.node-row')],
    row = rows.find(r => r.dataset.treeKey === key);
  if (reopened || !row || rows.some(r => !r.dataset.treeKey)) renderTree();
  else for (const r of rows) r.classList.toggle('active', r === row);
  tree.querySelector('.node-row.active')?.scrollIntoView({ block: 'nearest' });
}
function reconcileSelection(scene) {
  if (!selected && !editSelection?.key) return;
  if (
    editSelection?.document !== doc() &&
    ['definition', 'template'].includes(editSelection?.mode) &&
    !get(editSelection.document.data, editSelection.path)
  ) {
    selected = null;
    editSelection = { document: editSelection.document, path: [], key: null, mode: 'definition' };
    return;
  }
  const key = editSelection?.key || keyOf(selected),
    normalize = path => JSON.stringify(path.map(p => (typeof p === 'string' ? p.split('@')[0] : p)));
  const identity = normalize(selected || []);
  const node = scene.items.find(n => n.key === key) || scene.items.find(n => normalize(n.path) === identity);
  if (!node) {
    if (scene.bindingNodes?.some(n => n.key === key && n.hidden)) return;
    selected = null;
    // A renamed/deleted inherited control may disappear during typing. Keep the
    // code document open independently of its now-detached preview selection.
    editSelection =
      editSelection?.document !== doc() && ['definition', 'template'].includes(editSelection?.mode)
        ? { document: editSelection.document, path: [], key: null, mode: 'definition' }
        : null;
    syncCode();
    return;
  }
  if (editSelection?.mode === 'template') {
    const scope = projectTemplateScope(node),
      source = scope && definitionTarget(scope.definition);
    if (source) {
      const target = templateScopedNode(scope, node, source.document);
      selected = node.path;
      editSelection = { ...source, path: target.path, key: node.key, mode: 'template' };
      syncCode();
      return;
    }
  }
  if (node.key !== key || (editSelection && !get(editSelection.document.data, editSelection.path))) {
    selected = node.path;
    const source = sourceTarget(node);
    editSelection = source ? { ...source, key: node.key, mode: editSelection?.mode || 'instance' } : null;
    syncCode();
  }
}
function definitionTarget(definition) {
  if (!definition?.data || !definition.path) return null;
  let target = documents.find(d => d.data === definition.data);
  if (!target) {
    const source = assets.documentSources.get(definition.data);
    if (!source) return null;
    target = documents.find(d => d.path === source.path);
    if (!target) {
      target = new Document({
        text: source.text,
        path: source.path,
        prepared: assets.preparedFile(source.path, source.text),
        name: source.relative.split('/').at(-1),
        readOnly: !editableRole(source.role),
        lossless: source.lossless,
      });
      documents.push(target);
    }
  }
  target.contextProject ??= doc()?.contextProject ?? assets.project ?? null;
  return { document: target, path: definition.path };
}
function sourceTarget(item) {
  if (item?.editable) return { document: doc(), path: item.path };
  return definitionTarget(controlDefinition(item, registry));
}
function selectEditingDefinition(node, property) {
  const definition = property
      ? controlDefinition(node, registry, property)
      : templateDefinition(node, registry),
    source = definitionTarget(definition);
  if (!source) throw Error('Definição não encontrada nas fontes ativas.');
  selected = node.path;
  editSelection = { ...source, key: node.key, mode: 'definition' };
  syncCode();
  renderTabs();
  renderInspector();
  draw();
  followSelection();
  return source;
}
// "Ver origem" só mostra de onde vem o valor: o alcance da edição continua o mesmo.
// Editar a definição, que muda todos os usos, é um botão à parte (INS-023).
function showPropertyOrigin(node, property) {
  const definition = property
      ? controlDefinition(node, registry, property)
      : templateDefinition(node, registry),
    source = definitionTarget(definition);
  if (!source) throw Error('Definição não encontrada nas fontes ativas.');
  const dialog = document.createElement('dialog'),
    line = (label, value) => {
      const p = document.createElement('p');
      p.textContent = label + ' · ' + value;
      return p;
    },
    close = () => dialog.close();
  // Esc fecha o diálogo sem passar pelos botões: quem tira do DOM é o evento close.
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.className = 'studio-tool property-origin';
  dialog.setAttribute('aria-label', 'Origem do valor');
  const title = document.createElement('h2');
  title.textContent = 'Origem do valor' + (property ? ' · ' + property : '');
  dialog.append(title, line('Arquivo', source.document.name), line('Controle', source.path.join(' › ')));
  const stored = property ? get(source.document.data, source.path)?.[property] : undefined;
  if (stored !== undefined) dialog.append(line('Valor lá', JSON.stringify(stored)));
  const note = document.createElement('p');
  note.className = 'hint';
  note.textContent = 'Ver a origem não muda o que você edita. Editar a definição muda todos os usos dela.';
  dialog.append(
    note,
    button('Editar a definição', () => {
      close();
      selectEditingDefinition(node, property);
    }),
    button('Fechar', close),
  );
  document.body.append(dialog);
  dialog.showModal();
}
const uiContextStates = new WeakMap();
async function activateUIContext(context) {
  const owner = doc();
  let states = uiContextStates.get(owner);
  if (!states) uiContextStates.set(owner, (states = new Map()));
  states.set(rootName, {
    values: structuredClone(simulator.values),
    entries: new Map(simulator.entries),
    scenarioKeys: new Set(simulator.scenarioKeys),
  });
  const saved = states.get(context.name);
  simulator.values = saved?.values || Object.create(null);
  simulator.entries = saved?.entries || new Map();
  simulator.scenarioKeys = saved?.scenarioKeys || new Set();
  await prepareOpen(() => {
    rootName = context.name;
    selected = null;
    editSelection = null;
    internalScope = null;
    layoutCache = null;
    render();
  });
  if (doc() !== owner) return;
  const root = lastScene.items.find(node => node.depth === 0);
  editingContext = {
    document: owner,
    key: root.key,
    rootName: context.name,
    label: context.label,
    exclusive: true,
  };
  clearPreviewSelection();
  $('status').textContent =
    'Contexto de edição: ' + context.label + ' · overrides persistentes nesta composição';
}
function selectContextScope(node) {
  const root = lastScene.items.find(item => item.depth === 0),
    entry = discoverUIContexts(doc().data, registry).find(row => row.name === rootName);
  editingContext = {
    document: doc(),
    key: root.key,
    rootName,
    label: entry?.label || rootName,
    exclusive: true,
  };
  selectItem(node);
  editSelection = { ...sourceTarget(node), key: node.key, mode: 'instance' };
  syncCode();
  renderInspector();
}
function variableFiles() {
  const files = [...assets.files],
    root = assets.sources.get(assets.project)?.root?.replaceAll('\\', '/').replace(/\/$/, '');
  if (root)
    for (const target of documents) {
      const path = target.path?.replaceAll('\\', '/');
      if (
        path?.toLowerCase().startsWith(root.toLowerCase() + '/') &&
        !files.some(file => file.path === target.path)
      )
        files.push({ path: target.path, relative: path.slice(root.length + 1), role: 'project' });
    }
  return files;
}
function variableSources() {
  const byPath = new Map();
  for (const data of registry.documents) {
    const open = documents.find(document => document.data === data),
      file = assets.documentSources.get(data),
      path = open?.path || file?.path || 'memory:' + (open?.name || data.namespace);
    if (!byPath.has(path))
      byPath.set(path, {
        ...file,
        path,
        data,
        document: open,
        name: open?.name,
        text: open?.text || file?.text,
      });
  }
  for (const folder of assets.sources.values())
    for (const file of folder.files)
      if (/(?:^|[\\/])_(?:global_variables|ui_defs)\.json$/i.test(file.relative)) {
        const prepared = assets.preparedPaths.get(file.path);
        if (prepared && !prepared.result.issues.length)
          byPath.set(file.path, {
            ...file,
            role: file.role || folder.role,
            data: prepared.result.data,
            text: prepared.text,
          });
      }
  for (const open of documents)
    if (
      open.valid &&
      (/_(?:global_variables|ui_defs)\.json$/i.test(open.name) ||
        [...byPath.values()].some(source => source.path === open.path))
    )
      byPath.set(open.path || 'memory:' + open.name, {
        ...(byPath.get(open.path) || {}),
        path: open.path || 'memory:' + open.name,
        name: open.name,
        data: open.data,
        text: open.text,
        document: open,
        role: open.readOnly ? 'vanilla' : 'project',
      });
  return [...byPath.values()];
}
function createVariableFile(name, data) {
  if (!assets.project) throw Error('Abra um pack de projeto primeiro.');
  const existing = documents.find(
    document => !document.path && document.name === name && document.contextProject === assets.project,
  );
  if (existing) return existing;
  const target = new Document({ name, text: JSON.stringify(data, null, 2) });
  target.contextProject = assets.project;
  documents.push(target);
  target.saved = '';
  renderTabs();
  recover();
  return target;
}
function variableDocument(source) {
  if (!source) throw Error('Fonte de variável não encontrada.');
  let target =
    source.document ||
    documents.find(
      document => document.data === source.data || (document.path && document.path === source.path),
    );
  if (!target) {
    target = new Document({
      name: source.name || source.path?.split(/[\\/]/).at(-1) || 'definitions.json',
      path: source.path?.startsWith('memory:') ? null : source.path || null,
      text: source.text || JSON.stringify(source.data, null, 2),
      readOnly: protectedSource(source),
      lossless: source.lossless,
    });
    target.contextProject = doc()?.contextProject ?? assets.project ?? null;
    documents.push(target);
  }
  return target;
}
function openVariableSource(source, path) {
  const target = variableDocument(source),
    instance = lastScene.items.find(
      node =>
        node.context === source.data &&
        path.length &&
        path.every((part, i) => (node.originPath || node.path)[i] === part),
    );
  selected = null;
  editSelection = { document: target, path: [], key: null, mode: 'definition' };
  if (!instance && source.data.namespace && path.length && !String(path[0]).startsWith('$')) {
    selectDocument(documents.indexOf(target));
    rootName = path[0];
    selected = controlPathAt(target, target.offset(path));
    editSelection = null;
    syncCode();
    render();
  }
  if (instance) {
    selected = instance.path;
    editSelection = {
      document: target,
      path: instance.originPath || instance.path,
      key: instance.key,
      mode: 'definition',
    };
  }
  syncCode();
  renderTabs();
  renderTree();
  renderInspector();
  setMode('split');
  const offset = target.offset(path);
  editor.dispatch({ selection: { anchor: offset }, effects: codeScrollIntoView(offset, { y: 'center' }) });
}
function variableTargetsAt(name, position) {
  if (!variableStudio) return [];
  variableStudio.updateIndex();
  const owner = editDoc(),
    node = owner.tree && findNodeAtOffset(owner.tree, position, true);
  let path = node ? getNodePath(node) : [];
  if (node?.type === 'string' && node.parent?.type === 'property' && node.parent.children[0] === node)
    path = [...getNodePath(node.parent), node.value];
  return variableStudio.index.at(owner.data, path, name);
}
function openVariableReference(name, position) {
  const targets = variableTargetsAt(name, position);
  if (targets.length === 1) {
    openVariableSource(targets[0].source, targets[0].path);
    return true;
  }
  variableStudio.open(1, name);
  return targets.length > 0;
}
function commitVariableChanges(changes) {
  if (!changes.length) return;
  variableHistory.apply(changes);
  lastEditedDocument = changes.at(-1).document;
  lastEditedContext = doc();
  variableHistory.applying = true;
  try {
    changed();
  } finally {
    variableHistory.applying = false;
    variableHistory.enabled = true;
  }
  variableStudio?.refresh();
}
function projectTemplateScope(node) {
  return editableTemplateScope(
    node,
    registry,
    data =>
      editableRole(assets.documentSources.get(data)?.role) ||
      documents.some(source => source.data === data && !source.readOnly),
  );
}
function selectTemplateScope(node) {
  const scope = projectTemplateScope(node),
    source = scope && definitionTarget(scope.definition);
  if (!source)
    throw Error(
      'Nenhum template editável do projeto foi encontrado nesta cadeia. Use a definição de origem.',
    );
  const target = templateScopedNode(scope, node, source.document);
  selected = node.path;
  editSelection = { document: source.document, path: target.path, key: node.key, mode: 'template' };
  syncCode();
  renderTabs();
  renderInspector();
  draw();
  followSelection();
  return source;
}
let scopeQuestion = null;
const editedIn = target => {
  lastEditedDocument = target;
  lastEditedContext = doc();
};
function confirmCopy(error, { apply, cancel, definition }) {
  copyDialog(button, error, {
    apply,
    definition,
    cancel: () => {
      cancel?.();
      draw();
    },
  });
}
// Repete a operação depois do sim. Serve para quem não passa por `safe`, ou passa com um
// estado de gesto que não existe mais na segunda chamada.
function withCopyChoice(run, options = {}) {
  try {
    return run();
  } catch (error) {
    if (error.code === 'shared-consent') {
      // Com o sim, a operação se repete já aceita; uma cópia pedida depois mantém o aceite.
      sharedEditDialog(button, error, {
        apply: safe(() => withCopyChoice(() => withSharedConsent(run), options)),
        cancel: () => {
          options.cancel?.();
          draw();
        },
      });
      return;
    }
    if (error.code !== 'copy-consent') throw error;
    confirmCopy(error, { ...options, apply: safe(() => withCopyConsent(run)) });
  }
}
// Quem precisa da resposta na hora, como a animação montando uma lista de patches.
function askingCopy(run) {
  try {
    return run();
  } catch (error) {
    if (error.code !== 'copy-consent') throw error;
    const impact = copyImpact(error),
      question = [
        error.reason,
        'Copiar a lista herdada para ' +
          error.document.name +
          (impact ? ' (' + impact.names.length + ' controles)' : '') +
          '?',
        'A cópia deixa de acompanhar a origem.',
      ];
    if (!confirm(question.map(text => interfaceLanguage?.t(text) ?? text).join(' ')))
      throw Error('Nada foi gravado: a cópia dos controles foi cancelada.');
    return withCopyConsent(run);
  }
}
const selectionNode = () => lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected)));
// Arquivo editável do pack para um namespace. A aba ativa tem preferência, depois a
// aba de mesmo nome da referência, depois qualquer arquivo do projeto naquele namespace.
function writableDocument(address) {
  const owner = doc(),
    relative = assets.documentSources.get(address.data)?.relative,
    open = documents.filter(
      d =>
        !d.readOnly &&
        d.valid &&
        d.data?.namespace === address.namespace &&
        (d === owner || d.contextProject === owner.contextProject),
    );
  if (open.includes(owner)) return owner;
  const named = open.find(d => relative?.endsWith('/' + d.name)) || open[0];
  if (named) return named;
  const data = imported.find(
    item => item.namespace === address.namespace && editableRole(assets.documentSources.get(item)?.role),
  );
  return data ? definitionTarget({ data, path: [] })?.document : null;
}
// Mais de um uso da definição: gravar nela muda todos, não só o que está selecionado.
function declarationUseCount(target, node) {
  const name = (node.originPath || node.path)[0],
    uses = new Set(
      definitionIndex
        .uses({ data: target.data, name }, registry)
        .map(row => row.data.namespace + '|' + keyOf(row.path)),
    ),
    key = keyOf(node.originPath || node.path),
    instances = lastScene.items.filter(
      item => item.context === node.context && keyOf(item.originPath || item.path) === key,
    ).length;
  return Math.max(uses.size, instances);
}
const sharedDeclaration = (target, node) => declarationUseCount(target, node) > 1;
function planNodeWrite(node, properties, requestedMode) {
  const mode =
      requestedMode ||
      (['definition', 'template'].includes(editSelection?.mode) ? editSelection.mode : 'instance'),
    source =
      ['definition', 'template'].includes(mode) && editSelection?.key === node.key
        ? { document: editDoc(), path: editPath() }
        : sourceTarget(node),
    scope = mode === 'template' && projectTemplateScope(node),
    templateSource = scope && definitionTarget(scope.definition);
  return {
    source,
    ...(scope
      ? planTemplateEdit(templateSource.document, scope, node, properties)
      : planControlEdit(doc(), node, properties, {
          mode,
          source,
          writable: writableDocument,
          shared: sharedDeclaration,
        })),
  };
}
function overrideNotice(plan, node) {
  const uses = declarationUseCount(plan.document, node);
  return (
    'Gravado em ' +
    plan.document.name +
    ' como override de ' +
    plan.key +
    (uses > 1 ? '. Vale para os ' + uses + ' usos dessa definição.' : '. A referência protegida não muda.')
  );
}
// Toda edição de propriedade passa por aqui. A resposta da confirmação de cópia repete a
// gravação; `after` roda só depois que ela de fato aconteceu.
function writeNodeProperties(node, properties, options = {}) {
  const run = () => {
    const write = () => writeNodeNow(node, properties, options.mode);
    if ((options.sharedConsent ? withSharedConsent(write) : write()) !== 'asked') options.after?.();
  };
  try {
    run();
  } catch (error) {
    if (error.code === 'shared-consent') {
      // D31: o campo do Inspector fica pendente até a resposta; cancelar devolve tudo.
      inspectorEdit.reject();
      sharedEditDialog(button, error, {
        apply: safe(() => {
          inspectorEdit.discard();
          writeNodeProperties(node, properties, { ...options, sharedConsent: true });
        }),
        cancel: () => {
          inspectorEdit.discard();
          for (const key of Object.keys(properties)) previewState.set(doc(), node.key, key, undefined);
          renderInspector();
          draw();
        },
      });
      return;
    }
    if (error.code !== 'copy-consent') throw error;
    confirmCopy(error, {
      apply: safe(() => withCopyConsent(run)),
      // Quem pede a cópia pode ter deixado uma prévia na tela, como a seta.
      cancel: () => {
        for (const key of Object.keys(properties)) previewState.set(doc(), node.key, key, undefined);
      },
      definition: error.shared
        ? safe(() => {
            selectEditingDefinition(node);
            writeNodeNow(node, properties, 'definition');
            options.after?.();
          })
        : undefined,
    });
  }
}
function writeNodeNow(node, properties, requestedMode) {
  const mode =
    requestedMode ||
    (['definition', 'template'].includes(editSelection?.mode) ? editSelection.mode : 'instance');
  if (mode === 'instance' && editingContext?.document === doc() && editingContext.exclusive) {
    const impacts = contextEditImpact(doc().data, rootName, registry, definitionIndex);
    if (impacts.length)
      throw Error(
        'Esta entrada também é referenciada por ' +
          impacts.length +
          ' definições. Consulte os usos antes de editar uma raiz compartilhada.',
      );
    const plan = planContextEdit(doc(), node, properties, registry);
    doc().editMany(plan.patches);
    lastEditedDocument = doc();
    lastEditedContext = doc();
    for (const key of Object.keys(properties)) previewState.set(doc(), node.key, key, undefined);
    changed();
    const next = lastScene.items.find(item => contextPathIdentity(item.path) === plan.identity);
    if (next) selectItem(next);
    return;
  }
  if (mode === 'instance' && generatedControl(node)) {
    inspectorEdit.reject();
    // A pergunta já está na tela: pedir de novo não abre outra por cima.
    if (scopeQuestion?.open) return 'asked';
    const dialog = (scopeQuestion = document.createElement('dialog'));
    dialog.className = 'studio-tool';
    dialog.setAttribute('aria-label', 'Escolher escopo da edição');
    const heading = document.createElement('h2'),
      note = document.createElement('p'),
      changes = document.createElement('pre');
    heading.textContent = 'Editar controle gerado';
    note.textContent =
      'Esta coleção cria as células no runtime. A edição do template atualiza todas as instâncias que o utilizam. Os dados do cenário são temporários. Não há um override local por índice nesta estrutura.';
    changes.textContent = JSON.stringify(properties, null, 2);
    const close = () => {
      dialog.close();
      dialog.remove();
    };
    // Sem escopo o valor digitado não vale: campo e prévia voltam ao que está no documento.
    const giveUp = () => {
      close();
      inspectorEdit.discard();
      for (const key of Object.keys(properties)) previewState.set(doc(), node.key, key, undefined);
      renderInspector();
      draw();
    };
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      giveUp();
    });
    if (projectTemplateScope(node))
      dialog.append(
        button('Criar override no template do projeto e aplicar', () => {
          selectTemplateScope(node);
          close();
          writeNodeProperties(node, properties);
        }),
      );
    dialog.append(
      button('Criar variante somente neste contexto e aplicar', () => {
        selectContextScope(node);
        close();
        writeNodeProperties(node, properties);
      }),
    );
    dialog.append(
      heading,
      note,
      changes,
      button('Editar template e aplicar', () => {
        selectEditingDefinition(node);
        close();
        writeNodeProperties(node, properties);
      }),
      button('Configurar dados da coleção', () => {
        giveUp();
        dynamicScenarios.open();
      }),
      button('Cancelar', giveUp),
    );
    document.body.append(dialog);
    dialog.showModal();
    return 'asked';
  }
  const plan = planNodeWrite(node, properties, mode),
    { source } = plan;
  // D31: override de definição usada em vários lugares muda todos eles; pergunta antes.
  if (mode === 'instance' && plan.scope === 'override' && !sharedConsentGiven()) {
    const uses = declarationUseCount(plan.document, node);
    if (uses > 1) throw sharedEditError({ uses, key: plan.key, document: plan.document, properties });
  }
  plan.document.editMany(plan.patches);
  editedIn(plan.document);
  for (const current of lastScene.items) {
    if (
      current.key === node.key ||
      (mode === 'definition' &&
        sourceTarget(current)?.document === source?.document &&
        keyOf(sourceTarget(current)?.path || []) === keyOf(source?.path || []))
    )
      for (const key of Object.keys(properties)) previewState.set(doc(), current.key, key, undefined);
  }
  changed();
  // Gravar em outra aba não aparece na aba aberta: sem o aviso, a edição parece não ter acontecido.
  if (plan.created || (plan.key && plan.document !== doc())) toast(overrideNotice(plan, node));
}
function previewNodeProperty(node, property, value) {
  previewState.set(doc(), node.key, property, value);
  if (
    [
      'offset',
      'size',
      'alpha',
      'color',
      'layer',
      'texture',
      'uv',
      'uv_size',
      'anchor_from',
      'anchor_to',
    ].includes(property) &&
    value !== undefined
  ) {
    const options = layoutOptions();
    draw(
      relayoutScene(lastScene, Number($('width').value), Number($('height').value), {
        ...options,
        properties: new Map([[node.key, { [property]: value }]]),
      }),
    );
  } else draw();
}
const textureStatePreviews = new WeakMap();
function previewTextureState(row) {
  const owner = lastScene.items.find(node => node.key === row.owner.key),
    values = textureStatePreview(row.field);
  if (!owner || !values) return;
  let snapshots = textureStatePreviews.get(doc());
  if (!snapshots) textureStatePreviews.set(doc(), (snapshots = new Map()));
  if (!snapshots.has(owner.key))
    snapshots.set(owner.key, {
      state: { ...interactions.states.get(owner.key) },
      enabled: previewState.forDocument(doc()).get(owner.key)?.enabled,
    });
  Object.assign(interactions.state(owner.key), values.state);
  previewState.set(doc(), owner.key, 'enabled', values.enabled);
  draw();
}
function resetTextureStatePreview() {
  for (const [key, snapshot] of textureStatePreviews.get(doc()) || []) {
    interactions.states.set(key, snapshot.state);
    previewState.set(doc(), key, 'enabled', snapshot.enabled);
  }
  textureStatePreviews.delete(doc());
  draw();
}
async function writeStateTexture(row, texture, { target, mode }) {
  const selectedNode = lastScene.items.find(node => node.key === row.image.key),
    owner = lastScene.items.find(node => node.key === row.owner.key),
    fresh = [...textureStateGroups(lastScene, owner), ...textureStateGroups(lastScene, selectedNode)]
      .flatMap(group => group.rows)
      .find(item => item.id === row.id);
  if (!fresh) throw Error('O controle mudou. Selecione novamente a textura antes de aplicar.');
  const change = stateTextureChange(fresh, texture, { target, definition: mode === 'definition' });
  if (mode === 'context') selectContextScope(change.node);
  else if (mode === 'template') selectTemplateScope(change.node);
  else if (mode === 'definition') selectEditingDefinition(change.node, change.property);
  else {
    selectItem(change.node);
    editSelection = { ...sourceTarget(change.node), key: change.node.key, mode: 'instance' };
    syncCode();
  }
  writeNodeProperties(change.node, change.properties);
  await assets.load(texture);
}
// Onde o parâmetro é gravado. A declaração só muda quando é da própria instância, ou da
// definição em edição. O resto vira um valor na instância: quem usa o mesmo template
// continua igual, e a referência protegida não é tocada.
function parameterWrite(origin, next) {
  const owner = origin.node,
    source = documents.find(d => d.data === origin.data),
    writable = source && !source.readOnly,
    declared = keyOf(owner.editable ? owner.path : owner.originPath || owner.path),
    own = origin.exact && (keyOf(origin.path) === declared || String(origin.path[0]).includes('/')),
    definition = ['definition', 'template'].includes(editSelection?.mode);
  if (writable && (own || definition)) {
    source.edit([...origin.path, origin.property], next);
    editedIn(source);
    changed();
    return;
  }
  writeNodeProperties(owner, { [origin.property.split('|')[0]]: next }, { mode: 'instance' });
}
function editParameter(node, name) {
  const origin = parameterDefinition(node, name);
  if (!origin)
    throw Error('Parâmetro vem do runtime/global. Use Simular #/$ ou abra seu arquivo de declaração.');
  const file =
      documents.find(d => d.data === origin.data)?.name ||
      assets.documentSources.get(origin.data)?.relative?.split('/').at(-1) ||
      origin.data.namespace,
    dialog = document.createElement('dialog');
  dialog.className = 'studio-tool';
  dialog.setAttribute('aria-label', 'Editar parâmetro de template');
  const heading = document.createElement('h2'),
    note = document.createElement('p'),
    value = document.createElement('textarea');
  heading.textContent = 'Parâmetro ' + name;
  note.textContent =
    'Valor atual em ' +
    file +
    ' · ' +
    [...origin.path, origin.property].join(' / ') +
    '. A alteração vale em ' +
    (origin.node.runtimeName || origin.node.name) +
    ' e nos controles dentro dele.';
  value.value = JSON.stringify(get(origin.data, [...origin.path, origin.property]), null, 2);
  value.setAttribute('aria-label', 'Valor JSON do parâmetro');
  const close = () => {
    dialog.close();
    dialog.remove();
  };
  dialog.append(
    heading,
    note,
    value,
    button('Aplicar parâmetro no JSON', () => {
      const next = JSON.parse(value.value);
      close();
      parameterWrite(origin, next);
    }),
    button('Cancelar', close),
  );
  document.body.append(dialog);
  dialog.showModal();
}

function renderTree() {
  if (animationTools?.active) return;
  const target = $('tree');
  const focusMemory = rememberTreeFocus(target);
  target.replaceChildren();
  const treeSelection = editSelection?.document === doc() ? editSelection.path : selected;
  const query = $('tree-search').value.toLowerCase();
  function visit(n, depth) {
    const match = n.name.toLowerCase().includes(query);
    const kids = children(n);
    if (
      query &&
      !match &&
      !JSON.stringify(n.value.controls || [])
        .toLowerCase()
        .includes(query)
    )
      return;
    const row = document.createElement('div');
    row.className =
      'node-row' +
      (keyOf(n.path) === keyOf(treeSelection) || multiSelection.has(keyOf(n.path)) ? ' active' : '');
    row.style.paddingLeft = depth * 12 + 'px';
    row.dataset.treeKey = keyOf(n.path);
    row.dataset.key = keyOf(n.path);
    row.dataset.depth = depth;
    const fold = button(
      kids.length ? (folded.has(keyOf(n.path)) ? '▸' : '▾') : '·',
      () => {
        const k = keyOf(n.path);
        folded.has(k) ? folded.delete(k) : folded.add(k);
        renderTree();
      },
      'fold',
    );
    if (kids.length) {
      const open = !folded.has(keyOf(n.path));
      fold.setAttribute('aria-expanded', String(open));
      fold.setAttribute('aria-label', (open ? 'Recolher filhos de ' : 'Expandir filhos de ') + n.name);
    } else {
      // Sem filhos o ponto é só desenho: fica fora do Tab e do leitor de tela.
      fold.setAttribute('aria-hidden', 'true');
      fold.tabIndex = -1;
    }
    const label = button(n.name, () => select(n.path), 'select-node');
    label.title = n.name;
    const type = document.createElement('small');
    type.textContent = registry.resolve(n.name, n.value, doc().data).value.type || '@';
    // DES-20: a linha pode ser arrastada para outra posição ou para dentro de um contêiner.
    row.dataset.path = keyOf(n.path);
    row.dataset.container = String(TreeDrag.containerTypes.has(type.textContent));
    row.append(fold, label, type);
    target.append(row);
    if (!folded.has(keyOf(n.path)) || query) kids.forEach(c => visit(c, depth + 1));
  }
  controls(doc().data).forEach(n => visit(n, 0));
  if (selected && !target.querySelector('.node-row.active')) {
    const current = lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected)));
    if (current) {
      const row = document.createElement('div');
      row.className = 'node-row active';
      row.append(button('Instância: ' + (current.runtimeName || current.name), () => selectItem(current)));
      target.prepend(row);
    }
  }
  restoreTreeFocus(target, focusMemory);
}
function selectedImageNodes() {
  const keys = new Set(multiSelection.size ? [...multiSelection] : [editSelection?.key || keyOf(selected)]);
  return lastScene.items.filter(n => {
    if (n.value.type !== 'image' || n.hidden || n.stateHidden) return false;
    for (let p = n; p?.key; p = p.parent) if (keys.has(p.key)) return true;
    return false;
  });
}
function transformImages(key, value) {
  for (const n of selectedImageNodes())
    previewState.set(doc(), n.key, key, typeof value === 'function' ? value(n) : value);
  draw();
}
function selectionContains(n) {
  const keys = new Set([...multiSelection, editSelection?.key || keyOf(selected)]);
  for (let p = n; p?.key; p = p.parent) if (keys.has(p.key)) return true;
  return false;
}
function showResolution(node, mode = 'chain') {
  const chain = [];
  for (let n = node; n?.key; n = n.parent) {
    const source = sourceTarget(n);
    chain.unshift({
      instance: n.runtimeName || n.name,
      reference: n.name,
      file: source?.document.name,
      path: source?.path,
      variables: Object.fromEntries(
        Object.entries(n.vars || {}).filter(([k]) => /platform|win10|pocket|osx|edu/i.test(k)),
      ),
    });
  }
  const identity = node.name.split('@')[1] || (node.context?.namespace || '') + '.' + node.name.split('@')[0];
  const matches = lastScene.items
    .filter(n => n.name === node.name || n.name.split('@')[1] === identity)
    .map(n => ({
      instance: n.runtimeName || n.name,
      key: n.key,
      origin: sourceTarget(n)?.document.name,
      text: n.value.text,
      visible: !n.hidden && !n.stateHidden,
    }));
  const users = [];
  if (mode === 'uses')
    for (const data of registry.documents) {
      const visit = (v, path = []) => {
        if (!v || typeof v !== 'object') return;
        for (const [key, value] of Object.entries(v)) {
          if (key.includes('@' + identity) || value === identity || value === '@' + identity)
            users.push({ namespace: data.namespace, path: [...path, key] });
          if (value && typeof value === 'object') visit(value, [...path, key]);
        }
      };
      visit(data);
    }
  const texture = node.value.texture,
    path = texture && assets.texturePath(texture),
    image = texture && assets.images.get(texture),
    file = assets.files?.find(f => f.path === path);
  const details =
    mode === 'instances'
      ? matches
      : mode === 'uses'
        ? users
        : {
            chain,
            definition: identity,
            texture: {
              reference: texture,
              file: path,
              provider: file,
              original: image ? [image.naturalWidth, image.naturalHeight] : null,
              rendered: [node.w, node.h],
              aspect: node.h ? node.w / node.h : null,
              uv: node.value.uv,
              uv_size: node.value.uv_size,
              nineslice: node.value.nineslice_size ?? assets.textureMetadata(texture || '').nineslice_size,
            },
            sizing: {
              size: node.value.size,
              anchors: [node.value.anchor_from, node.value.anchor_to],
              offset: node.value.offset,
            },
            overrides: node.origins,
            limitations:
              'Fundo 3D, conta, rede e renderizadores nativos dependem do Minecraft; dados simulados não são serviços reais.',
          };
  const dialog = document.createElement('dialog'),
    title = document.createElement('h2'),
    pre = document.createElement('pre');
  title.textContent =
    mode === 'instances'
      ? 'Instâncias da definição na composição'
      : mode === 'uses'
        ? 'Referências nos documentos carregados'
        : 'Cadeia real de resolução';
  pre.style.cssText = 'max-height:65vh;overflow:auto;white-space:pre-wrap';
  const seen = new WeakSet();
  pre.textContent = JSON.stringify(
    details,
    (key, value) => {
      if (key === 'data' || key === 'parent' || key === 'kids') return undefined;
      if (value && typeof value === 'object') {
        if (seen.has(value)) return '[referência compartilhada]';
        seen.add(value);
      }
      return value;
    },
    2,
  );
  dialog.append(
    title,
    pre,
    button('Fechar', () => {
      dialog.close();
      dialog.remove();
    }),
  );
  document.body.append(dialog);
  dialog.showModal();
}
function renderOriginPanel(target, node) {
  const section = document.createElement('details');
  section.className = 'origin-inspector';
  section.dataset.inspectorGroup = 'origin';
  section.open = false;
  const summary = document.createElement('summary');
  summary.textContent = 'Origem e herança';
  section.append(summary);
  const definition = templateDefinition(node, registry),
    source = sourceTarget(node),
    factoryNode = (() => {
      for (let n = node; n?.key; n = n.parent) if (n.value.factory || n.value.type === 'factory') return n;
    })();
  const info = document.createElement('p');
  info.className = 'hint';
  info.textContent =
    (generatedControl(node) ? 'Instância gerada · ' : 'Instância · ') +
    (node.runtimeName || node.name) +
    ' · ' +
    (source?.document.name || 'origem não resolvida') +
    ' · ' +
    (node.collectionName
      ? 'Coleção ' + node.collectionName + ' [' + node.vars['#collection_index'] + ']'
      : 'sem coleção') +
    (factoryNode ? ' · Factory ' + (factoryNode.value.factory?.name || factoryNode.runtimeName) : '');
  section.append(info);
  const contextInfo = document.createElement('section');
  contextInfo.className = 'context-edit-scope';
  contextInfo.setAttribute('aria-label', 'Alcance da edição');
  const current = discoverUIContexts(doc().data, registry).find(row => row.name === rootName),
    affected = definition
      ? definitionIndex.uses({ ...definition, name: definition.name || definition.path[0] }, registry)
      : [],
    entryUses = contextEditImpact(doc().data, rootName, registry, definitionIndex);
  contextInfo.append(
    document.createTextNode(
      'Contexto ativo: ' +
        (editingContext?.label || current?.label || rootName) +
        ' · ' +
        (editingContext?.exclusive
          ? 'edição contextual persistente'
          : 'instância / template conforme o modo'),
    ),
  );
  const impact = document.createElement('p');
  impact.textContent = affected.length + ' usos da definição · ' + entryUses.length + ' usos deste contexto';
  impact.append(button('Ver referências', () => showDefinitionReferences(node)));
  contextInfo.append(
    impact,
    button('Editar apenas ' + (current?.label || rootName), () => selectContextScope(node)),
  );
  section.append(contextInfo);
  const scope = document.createElement('strong');
  scope.className = 'edit-scope';
  scope.textContent =
    editSelection?.mode === 'template'
      ? 'Modo: template do projeto · preserva a base herdada e afeta seus usos'
      : ['definition', 'template'].includes(editSelection?.mode)
        ? 'Modo: definição compartilhada · alterações afetam seus usos'
        : 'Modo: instância deste contexto';
  if (projectTemplateScope(node))
    section.append(button('Criar override no template do projeto', () => selectTemplateScope(node)));
  section.append(
    scope,
    button('Editar definição compartilhada', () => selectEditingDefinition(node)),
    button('Editar somente esta instância', () => {
      if (generatedControl(node)) {
        writeNodeProperties(node, {});
        return;
      }
      editSelection = { ...sourceTarget(node), key: node.key, mode: 'instance' };
      syncCode();
      renderInspector();
    }),
    button('Inspecionar controles internos', () => {
      internalScope = { document: doc(), key: node.key };
      preview.components = false;
      renderInspector();
      draw();
    }),
    button('Dados da coleção / cenário', () => dynamicScenarios.open()),
    button('Encontrar todas as referências', () => showDefinitionReferences(node)),
  );
  if (['definition', 'template'].includes(editSelection?.mode))
    section.append(button('Salvar ' + editDoc().name, () => save(false, editDoc())));
  target.append(controlBreadcrumb(node));
  const params = document.createElement('details'),
    title = document.createElement('summary');
  title.textContent = 'Variáveis e valores resolvidos';
  params.append(title);
  const symbols = new Set(JSON.stringify(node.raw).match(/\$[\w.]+/g) || []);
  for (const name of [...symbols].slice(0, 64)) {
    const row = document.createElement('div');
    row.className = 'tool-row';
    const value = document.createElement('span');
    const origin = parameterDefinition(node, name),
      file = origin && assets.documentSources.get(origin.data),
      resolved = evaluate(name, node.vars);
    value.textContent =
      name +
      ' · ' +
      (Array.isArray(resolved)
        ? resolved.length + ' valores'
        : resolved && typeof resolved === 'object'
          ? 'Valor composto'
          : String(resolved ?? 'Não resolvido'));
    value.title = origin ? file?.relative || origin.data.namespace : 'global, cenário ou runtime';
    row.append(
      value,
      button('Editar ' + name, () => editParameter(node, name)),
      button('Usos de ' + name, () => variableStudio.open(4, name)),
    );
    params.append(row);
  }
  params.append(
    button('+ Adicionar variável', () => {
      variableStudio.open(1);
      variableStudio.addVariable();
    }),
    button('Abrir Variáveis e Definições', () => variableStudio.open(1)),
  );
  section.append(params);
  target.append(section);
}
function controlBreadcrumb(node) {
  const breadcrumb = document.createElement('nav');
  breadcrumb.className = 'control-breadcrumb';
  breadcrumb.setAttribute('aria-label', 'Ancestrais do controle');
  if (internalScope || node.parent?.key) {
    const back = button('', () => {
      const parent = internalScope
        ? lastScene.items.find(item => item.key === internalScope.key)
        : node.parent;
      internalScope = null;
      preview.components = true;
      if (parent) selectItem(parent);
      else clearPreviewSelection();
    });
    back.title = 'Voltar ao contêiner';
    back.setAttribute('aria-label', back.title);
    back.append(commandIcon('previous'));
    breadcrumb.append(back);
  }
  const ancestors = [];
  for (let parent = node; parent?.key; parent = parent.parent) ancestors.unshift(parent);
  for (const parent of ancestors) {
    const link = button(parent.runtimeName || parent.name, () => selectItem(parent));
    link.title = parent.path.join(' / ');
    link.setAttribute('data-user-content', 'true');
    if (parent.key === node.key) link.setAttribute('aria-current', 'true');
    breadcrumb.append(link);
  }
  return breadcrumb;
}
function showDefinitionReferences(node) {
  const definition = templateDefinition(node, registry);
  if (!definition) throw Error('Definição não encontrada.');
  definition.name ??= definition.path[0];
  const records = definitionIndex.uses(definition, registry),
    dialog = document.createElement('dialog');
  dialog.className = 'symbol-browser';
  dialog.setAttribute('aria-label', 'Referências da definição');
  const heading = document.createElement('h2');
  heading.textContent = 'Usos de ' + definition.data.namespace + '.' + definition.name;
  dialog.append(heading);
  let page = 0;
  const list = document.createElement('div'),
    count = document.createElement('p');
  const render = () => {
    count.textContent = records.length + ' referências · página ' + (page + 1);
    list.replaceChildren();
    for (const row of records.slice(page * 50, page * 50 + 50)) {
      const file = assets.documentSources.get(row.data),
        owner = documents.find(d => d.data === row.data),
        offset = owner?.offset(row.path) || 0;
      list.append(
        button(
          (file?.relative || owner?.name || row.data.namespace) +
            ' · ' +
            row.kind +
            ' · ' +
            row.path.join(' / ') +
            (offset ? ' · posição ' + offset : ''),
          () => {
            dialog.close();
            dialog.remove();
            openSourceDefinition(row.data, row.path);
          },
        ),
      );
    }
  };
  dialog.append(
    count,
    list,
    button('Anterior', () => {
      page = Math.max(0, page - 1);
      render();
    }),
    button('Próxima', () => {
      page = Math.min(Math.max(0, Math.ceil(records.length / 50) - 1), page + 1);
      render();
    }),
    button('Fechar', () => {
      dialog.close();
      dialog.remove();
    }),
  );
  document.body.append(dialog);
  render();
  dialog.showModal();
}
function addChildDialog(node) {
  const dialog = document.createElement('dialog');
  dialog.className = 'studio-tool';
  dialog.setAttribute('aria-label', 'Adicionar controle filho');
  const title = document.createElement('h2');
  title.textContent = 'Adicionar filho a ' + (node.runtimeName || node.name);
  dialog.append(title);
  for (const type of ['panel', 'image', 'label', 'button', 'stack_panel', 'grid'])
    dialog.append(
      button(type, () => {
        dialog.close();
        dialog.remove();
        selectItem(node);
        if (generatedControl(node)) selectEditingDefinition(node);
        addControl(type);
      }),
    );
  dialog.append(
    button('Cancelar', () => {
      dialog.close();
      dialog.remove();
    }),
  );
  document.body.append(dialog);
  dialog.showModal();
}
function openNodeAnimations(node) {
  if (
    !(editingContext?.exclusive && editingContext.document === doc()) &&
    (generatedControl(node) ||
      (['definition', 'template'].includes(editSelection?.mode) && editDoc() !== doc()))
  ) {
    const source =
      editSelection?.key === node.key ? { document: editDoc(), path: editPath() } : sourceTarget(node);
    if (!source) throw Error('Definição não encontrada.');
    selectDocument(documents.indexOf(source.document));
    rootName = source.path[0];
    selected = source.path;
    editSelection = null;
    syncCode();
    render();
    node = lastScene.items.find(n => keyOf(n.path) === keyOf(source.path)) || lastScene.items[0];
  }
  animationTools.open(node);
}
// Propriedades que já estão numa entrada do pack: elas aparecem como explícitas.
function overrideValues(node) {
  if (node.editable || ['definition', 'template'].includes(editSelection?.mode)) return undefined;
  const address = overrideAddress(node);
  if (address?.namespace !== doc().data?.namespace) return undefined;
  const key = overrideEntryKey(doc(), node, address);
  return key === undefined ? undefined : doc().data[key];
}
function inheritedScopeLabel(node) {
  if (node.editable || generatedControl(node) || ['definition', 'template'].includes(editSelection?.mode))
    return undefined;
  const address = overrideAddress(node);
  return address?.namespace === doc().data?.namespace && !doc().readOnly
    ? 'Gravação no pack como override · ' + doc().name + ' · ' + address.key
    : 'Controle herdado: a gravação usa o arquivo do pack de namespace ' +
        (address?.namespace || node.context?.namespace) +
        ' ou pede confirmação antes de copiar.';
}
function writeTypographyChanges(changes) {
  if (changes.length === 1) {
    writeNodeProperties(changes[0].node, changes[0].properties);
    return;
  }
  withCopyChoice(() => {
    const plans = changes.map(change => planNodeWrite(change.node, change.properties));
    if (plans.some(plan => plan.document !== plans[0].document))
      throw Error('Os estados deste botão vêm de arquivos diferentes. Edite um de cada vez.');
    plans[0].document.editMany(combineEditPatches(...plans.map(plan => plan.patches)));
    editedIn(plans[0].document);
    changed();
    const created = plans.find(plan => plan.created);
    if (created) toast(overrideNotice(created, changes[0].node));
  });
}
// Label dentro de um estado de botão: o campo muda o texto do botão inteiro, não só aquele estado.
function stateTypographyRow(node, property) {
  if (['definition', 'template'].includes(editSelection?.mode)) return null;
  const target = typographyTarget(node);
  return target && target.labels.length > 1 && target.labels.some(label => label.key === node.key)
    ? typographyRows(target).find(item => item.property === property)
    : null;
}
function writeInspectorProperties(node, properties) {
  const names = Object.keys(properties),
    row = names.length === 1 && stateTypographyRow(node, names[0]);
  if (row) writeTypographyChanges(typographyChanges(row, properties[names[0]]));
  else writeNodeProperties(node, properties);
}
propertyPanel = new ControlPropertiesPanel({
  document: doc,
  source: node =>
    editSelection?.key === node.key ? { document: editDoc(), path: editPath() } : sourceTarget(node),
  mode: () => editSelection?.mode || 'instance',
  error: message => {
    inspectorEdit.reject();
    toast(message);
  },
  write: writeInspectorProperties,
  raw: overrideValues,
  scopeLabel: inheritedScopeLabel,
  dynamicNote: (node, property) => {
    const row = stateTypographyRow(node, property);
    return row && typographyScope(row) + ', valendo em todos os estados.';
  },
  preview: previewNodeProperty,
  parameter: editParameter,
  select: selectItem,
  openOrigin: showPropertyOrigin,
  documentation: property => openDocumentation(property, toast),
  reference: property => openReferenceEntry(property),
  origin: (node, property) => {
    const origin = controlDefinition(node, registry, property),
      file = origin && assets.documentSources.get(origin.data),
      target = origin && documents.find(d => d.data === origin.data);
    return { file: target?.name || file?.relative, namespace: origin?.data.namespace };
  },
  animations: openNodeAnimations,
  animateProperty: (node, property) => animationTools.animateProperty(node, property),
  animatedBy: (node, property) =>
    listedAnimations(node, property, registry).map(ref => String(ref).replace(/^@/, '')),
  addChild: addChildDialog,
  childOperation: (parent, child, operation) =>
    writeNodeProperties(parent, { controls: editChildList(parent, child, operation) }),
  copy: node => {
    selectItem(node);
    copySelection();
  },
  paste: node => {
    selectItem(node);
    pasteSelection();
  },
});
const textureOriginals = new WeakMap();
const inspectorViews = new Map();
// The panels of the Inspector follow their images while they are on screen. Each rebuild ends the
// ones before it, or every panel ever shown would stay in memory until the next image change.
const inspectorFollowers = new Set();
const followImages = listener => {
  const stop = assets.onImageChange(listener);
  inspectorFollowers.add(stop);
  return stop;
};
const inspectorGuard = new InspectorGuard({
  root: () => $('inspector'),
  active: () => document.activeElement,
  rebuild: () => renderInspector(),
});
$('inspector').addEventListener('focusout', () => setTimeout(() => inspectorGuard.flush()));
function openHoverPanel(node) {
  return hoverPanelDialog(node, properties => writeNodeProperties(node, properties), toast);
}
let inspectorRendering = false,
  inspectorRenderAgain = false;
function renderInspector() {
  if (animationTools?.active || inspectorGuard.holds()) return;
  // Gravar um campo redesenha tudo: o pedido que chega no meio da troca do painel
  // espera a vez, senão as duas trocas disputam os mesmos elementos.
  if (inspectorRendering) {
    inspectorRenderAgain = true;
    return;
  }
  inspectorRendering = true;
  try {
    for (let pass = 0; pass < 3; pass++) {
      renderInspectorView();
      if (!inspectorRenderAgain) break;
    }
  } finally {
    inspectorRendering = false;
  }
  // Campo recusado sai da tela junto com o painel antigo: a edição pendente acaba aqui.
  syncUnsavedWork();
}
function focusEditorField(root, key, selection) {
  const field = [...root.querySelectorAll('[data-editor-key]')].find(
    input => input.dataset.editorKey === key,
  );
  field?.focus({ preventScroll: true });
  if (selection && field?.setSelectionRange)
    try {
      field.setSelectionRange(...selection);
    } catch {}
}
function renderInspectorView() {
  const target = $('inspector'),
    focus = target.contains(document.activeElement) ? document.activeElement : null,
    focusedKey = focus?.dataset.editorKey,
    selection =
      focus && ['text', 'search'].includes(focus.type) ? [focus.selectionStart, focus.selectionEnd] : null;
  // Confirma antes de trocar o painel: tirar o campo focado da tela dispararia change
  // no meio da troca. Nunca grava em outro documento.
  if (inspectorEdit.context === doc()) inspectorEdit.commit();
  inspectorRenderAgain = false;
  const identity = (doc()?.path || doc()?.name) + '|' + (editSelection?.key || keyOf(selected)),
    oldKey = target.dataset.identity;
  if (oldKey) {
    inspectorViews.set(oldKey, {
      scroll: target.scrollTop,
      outer: target.parentElement.scrollTop,
      groups: Object.fromEntries(
        [...target.querySelectorAll('details[data-inspector-group]')].map(group => [
          group.dataset.inspectorGroup,
          group.open,
        ]),
      ),
    });
    while (inspectorViews.size > 64) inspectorViews.delete(inspectorViews.keys().next().value);
  }
  target.dataset.identity = identity;
  renderInspectorContent();
  const previous = inspectorViews.get(identity);
  if (previous) {
    for (const group of target.querySelectorAll('details[data-inspector-group]'))
      if (group.dataset.inspectorGroup in previous.groups)
        group.open = previous.groups[group.dataset.inspectorGroup];
    target.scrollTop = oldKey === identity ? previous.scroll : 0;
    target.parentElement.scrollTop = oldKey === identity ? previous.outer : 0;
  } else if (oldKey !== identity) {
    target.scrollTop = 0;
    target.parentElement.scrollTop = 0;
  }
  if (focusedKey && oldKey === identity) focusEditorField(target, focusedKey, selection);
}
// Confirma o valor digitado sem tirar a pessoa do campo. Devolve false se foi recusado.
function commitInspectorEdit(options) {
  const field = inspectorEdit.field;
  if (!field) return true;
  const focused = document.activeElement === field,
    root = field.closest('#inspector,#animation-keyframe-inspector'),
    key = field.dataset.editorKey,
    selection = ['text', 'search'].includes(field.type) ? [field.selectionStart, field.selectionEnd] : null,
    confirmed = inspectorEdit.commit(options);
  if (!focused) return confirmed;
  if (field.isConnected) field.focus({ preventScroll: true });
  else if (root && key) focusEditorField(root, key, selection);
  return confirmed;
}
// O que só existe na tela vira edição do documento antes de qualquer gravação.
function confirmPendingEdits({ explicit = true } = {}) {
  nudgeController?.flush();
  return commitInspectorEdit({ explicit });
}
function renderInspectorContent() {
  const target = $('inspector');
  for (const stop of inspectorFollowers) stop();
  inspectorFollowers.clear();
  target.replaceChildren();
  // O cabeçalho só mostra o tipo de quem está selecionado agora.
  $('selection-type').textContent = '';
  renderMultiInspector(target);
  if (multiSelection.size > 1) {
    $('selection-type').textContent = multiSelection.size + ' elementos';
    return;
  }
  const editing = editDoc(),
    selectionPath = editPath();
  if (!selected && !editSelection?.key) {
    const note = document.createElement('p');
    note.className = 'hint';
    note.textContent = 'Selecione um controle na árvore ou na prévia.';
    target.append(note);
    if (/_(?:global_variables|ui_defs)\.json$/i.test(editing.name))
      target.append(
        button('Abrir Variáveis e Definições', () =>
          variableStudio.open(editing.name.endsWith('_ui_defs.json') ? 3 : 0),
        ),
      );
    return;
  }
  const value =
    (selectionPath && get(editing.data, selectionPath)) ||
    (editSelection?.mode === 'template' && lastScene.items.find(node => node.key === editSelection.key)?.raw);
  if (!value || typeof value !== 'object') {
    const p = document.createElement('p');
    p.className = 'hint';
    p.textContent =
      'Selecione um controle na árvore ou na prévia. Arraste para mover; use o canto inferior direito para redimensionar.';
    target.append(p);
    return;
  }
  $('selection-type').textContent = value.type || 'herança';
  const stateNode = lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected)));
  // Filho de stack ou grid: quem decide a posição fica à vista, sem abrir grupo (INS-013).
  const constraints =
    stateNode &&
    constraintNote(stateNode, { dragsContainer: movementOwner(stateNode) !== stateNode, select: selectItem });
  let hasStateTextures = false;
  if (stateNode) {
    const states = textureStatesInspector(
      {
        scene: () => lastScene,
        assets,
        browser: textureBrowser,
        edit: openStateTextureEditor,
        external: externalImage,
        follow: followImages,
        mode: () =>
          (editingContext?.exclusive && !['template', 'definition'].includes(editSelection?.mode)) ||
          (generatedControl(stateNode) && !['template', 'definition'].includes(editSelection?.mode))
            ? 'context'
            : editSelection?.mode || 'instance',
        apply: writeStateTexture,
        preview: previewTextureState,
        resetPreview: resetTextureStatePreview,
        select: selectItem,
        scenario: () => dynamicScenarios.open(),
      },
      stateNode,
    );
    if (states) {
      hasStateTextures = true;
      target.append(states);
    }
  }
  const textureNode = selectedImageNodes()[0];
  if (textureNode && !hasStateTextures)
    target.append(
      textureControls(
        {
          assets,
          targets: selectedImageNodes,
          error: toast,
          set: (n, k, v) => {
            for (const target of selectedImageNodes()) {
              previewState.set(doc(), target.key, k, v);
              if (v === undefined) delete target.value[k];
              else target.value[k] = v;
            }
            if (v === undefined) delete n.value[k];
            else n.value[k] = v;
            draw();
          },
          apply: async (n, result) => {
            const owner = sourceTarget(n);
            if (!owner) throw Error('Fonte da imagem não disponível.');
            await assets.add(result.folder);
            imported = assets.documents;
            const patches = [
              { path: [...owner.path, 'texture'], value: result.texture },
              { path: [...owner.path, 'uv'], value: undefined },
              { path: [...owner.path, 'uv_size'], value: undefined },
            ];
            if (result.nine)
              patches.push(
                { path: [...owner.path, 'nineslice_size'], value: result.nine.edges },
                { path: [...owner.path, 'base_size'], value: result.nine.base },
              );
            const properties = Object.fromEntries(patches.map(p => [p.path.at(-1), p.value]));
            if (result.bounds) {
              const written = writtenNode(n),
                limited = constrainGesture(n, result.bounds, gestureLocks(written));
              Object.assign(properties, gestureProperties(written, limited.rect, true));
              if (limited.blocked) toast(gestureLockMessage(limited.blocked.property, limited.blocked.value));
            }
            writeNodeProperties(n, properties);
            previewState.forDocument(doc()).delete(n.key);
          },
        },
        textureNode,
      ),
    );
  const graphics = hasStateTextures
    ? []
    : graphicalTargets(lastScene, [editSelection?.key || keyOf(selected)]);
  if (graphics.length) {
    const panel = document.createElement('div'),
      choice = document.createElement('select');
    choice.setAttribute('aria-label', 'Recurso gráfico do controle');
    for (const n of graphics)
      choice.append(new Option((n.runtimeName || n.name) + ' · ' + n.value.texture, n.key));
    const mount = document.createElement('div');
    const show = () => {
      const n = lastScene.items.find(n => n.key === choice.value) || graphics[0];
      let originals = textureOriginals.get(doc());
      if (!originals) {
        originals = new Map();
        textureOriginals.set(doc(), originals);
      }
      if (!originals.has(n.key)) originals.set(n.key, get(doc().data, n.path)?.texture);
      mount.replaceChildren(
        textureInspector(
          {
            assets,
            registry,
            browser: textureBrowser,
            edit: node => openTextureEditorForNode(node),
            importTexture:
              window.studio.platform === 'android' ? node => openTextureEditorForNode(node, true) : undefined,
            external: externalImage,
            follow: followImages,
            scene: () => lastScene,
            apply: async (node, next) => {
              const current = lastScene.items.find(n => n.key === node.key);
              if (!current) throw Error('Controle não está mais disponível.');
              writeNodeProperties(current, { texture: next });
              await assets.load(next);
            },
            restore: node => {
              const current = lastScene.items.find(n => n.key === node.key);
              if (!current) return;
              writeNodeProperties(current, { texture: originals.get(node.key) });
            },
          },
          n,
        ),
      );
    };
    choice.onchange = show;
    if (graphics.length > 1) panel.append(choice);
    panel.append(mount);
    target.append(panel);
    show();
  }

  const bars = progressTargets(lastScene, editSelection?.key || keyOf(selected));
  if (bars.length)
    target.append(
      progressInspector({
        targets: bars,
        set: (node, value) => {
          previewState.set(
            doc(),
            node.key,
            node.value.renderer === 'progress_bar_renderer' ? '_editorProgress' : 'clip_ratio',
            node.value.renderer === 'progress_bar_renderer' ? value : 1 - value,
          );
          draw();
        },
        reset: node => {
          previewState.set(
            doc(),
            node.key,
            node.value.renderer === 'progress_bar_renderer' ? '_editorProgress' : 'clip_ratio',
            undefined,
          );
          draw();
          renderInspector();
        },
      }),
    );
  if (stateNode)
    target.append(
      liveActionsInspector(
        {
          debug: () => actionDebugger.open(),
          guided: node =>
            actionAssistant(
              {
                ...actionEditor.host,
                learn: id => learningCenter.start(id),
                advanced: n => actionEditor.open(n),
              },
              node,
            ),
          advanced: node => actionEditor.open(node),
          connect: openConnection,
          activate: activateControl,
          origin: selectEditingDefinition,
          apply: (node, properties) => {
            const current = lastScene.items.find(n => n.key === node.key);
            if (!current) throw Error('O controle mudou. Selecione novamente.');
            writeNodeProperties(current, properties);
          },
        },
        stateNode,
      ),
    );
  // Clique no filho que selecionou o contêiner: a explicação vai para o topo do painel principal,
  // junto da nota de restrições, e não para o fim do Inspector (INS-013).
  let clickedChild = null;
  if (stateNode && previewClick?.selected.key === stateNode.key && previewClick.hit.key !== stateNode.key) {
    const hit = previewClick.hit,
      note = document.createElement('p');
    note.className = 'hint';
    note.textContent =
      'Elemento clicado: ' +
      (hit.runtimeName || hit.name) +
      ' · Contêiner selecionado: ' +
      (stateNode.runtimeName || stateNode.name);
    clickedChild = document.createElement('div');
    clickedChild.className = 'clicked-child';
    clickedChild.append(
      note,
      button('Inspecionar filho clicado', () => selectItem(hit)),
    );
    target.append(clickedChild);
  }
  if (stateNode) target.append(button('Âncoras · 3×3', () => openAnchors(stateNode)));
  if (stateNode)
    target.append(
      button('Mostrar cadeia de resolução', () => showResolution(stateNode)),
      button('Mostrar todas as instâncias desta definição', () => showResolution(stateNode, 'instances')),
      button('Mostrar quem utiliza este controle', () => showResolution(stateNode, 'uses')),
    );
  if (stateNode) {
    const group = document.createElement('details'),
      summary = document.createElement('summary');
    summary.textContent = 'Estados e interações';
    group.className = 'ins-group';
    group.append(summary);
    const state = document.createElement('select');
    state.setAttribute('aria-label', 'Estado simulado do controle');
    for (const [label, name] of [
      ['Normal', 'normal'],
      ['Hover', 'hover'],
      ['Pressionado', 'pressed'],
      ['Desabilitado', 'disabled'],
      ['Selecionado / ligado', 'checked'],
    ])
      state.append(new Option(label, name));
    state.onchange = () => {
      const v = state.value,
        s = interactions.state(stateNode.key);
      s.hover = v === 'hover';
      s.pressed = v === 'pressed';
      if (v === 'checked') s.checked = true;
      previewState.set(doc(), stateNode.key, 'enabled', v === 'disabled' ? false : undefined);
      draw();
    };
    const info = document.createElement('pre');
    info.textContent = JSON.stringify(
      {
        estados: Object.fromEntries(Object.entries(stateNode.value).filter(([k]) => /_control$/.test(k))),
        bindings: stateNode.raw.bindings || [],
        eventos: stateNode.value.button_mappings || [],
      },
      null,
      2,
    );
    info.style.cssText = 'max-height:180px;overflow:auto;font-size:10px';
    group.append(
      state,
      button('Restaurar estado original', () => {
        interactions.states.delete(stateNode.key);
        previewState.set(doc(), stateNode.key, 'enabled', undefined);
        draw();
      }),
      button('Abrir detalhes dos estados', () => {
        const dialog = document.createElement('dialog');
        dialog.className = 'studio-tool';
        dialog.append(
          info,
          button('Fechar', () => {
            dialog.close();
            dialog.remove();
          }),
        );
        document.body.append(dialog);
        dialog.showModal();
      }),
    );
    target.append(group);
  }
  const sourcePanel = document.createElement('section');
  sourcePanel.className = 'edit-source';
  const sourceName = document.createElement('strong');
  sourceName.textContent = 'Editando ' + editing.name;
  const sourcePath = document.createElement('small');
  sourcePath.textContent = stateNode?.runtimeName || selectionPath.at(-1);
  sourcePath.title = selectionPath.join(' / ');
  sourcePanel.append(
    sourceName,
    sourcePath,
    button('Editar definição original', () => {
      const n = lastScene.items.find(n => n.key === keyOf(selected));
      if (n) selectEditingDefinition(n);
    }),
    button('Editar instância local', () => {
      const n = lastScene.items.find(n => n.key === keyOf(selected));
      if (!n) return;
      if (generatedControl(n)) {
        writeNodeProperties(n, {});
        return;
      }
      editSelection = { ...sourceTarget(n), key: n.key, mode: 'instance' };
      syncCode();
      renderInspector();
    }),
    button('Abrir JSON da seleção', () => {
      selectDocument(documents.indexOf(editing));
      selected = [...selectionPath];
      editSelection = null;
      rootName = selected[0];
      syncCode();
      setMode('split');
      render();
      const offset = editing.offset(selected);
      editor.dispatch({
        selection: { anchor: offset },
        effects: codeScrollIntoView(offset, { y: 'center' }),
      });
    }),
  );
  const selectionBanner = document.createElement('div');
  selectionBanner.className = 'selection-context';
  selectionBanner.textContent = 'Selecionado: ' + selectionPath.at(-1) + ' · ' + editing.name;
  target.prepend(selectionBanner);
  target.append(sourcePanel);
  if (slotComponent(lastScene.items.find(n => n.key === keyOf(selected)) || {})?.key === keyOf(selected)) {
    const info = document.createElement('p');
    info.className = 'hint';
    info.textContent =
      'Slot composto inferido pela estrutura JSON. A seleção não cria grupos. Use Alt+clique ou a árvore para editar os filhos.';
    target.append(info);
  }
  const instance =
    stateNode ||
    lastScene.items.find(n => n.key === keyOf(selected)) ||
    catalog().items.find(n => n.key === keyOf(selected));
  if (instance) {
    const primary = document.createElement('div');
    primary.className = 'primary-inspector';
    renderOriginPanel(primary, instance);
    const typography = typographyInspector(
      { apply: safe((row, value) => writeTypographyChanges(typographyChanges(row, value))) },
      instance,
    );
    if (typography) primary.append(typography);
    propertyPanel?.mount(primary, instance);
    if (nativeHoverTypes.includes(instance.value.type))
      primary.append(button('Adicionar → Tooltip / Painel de hover', () => openHoverPanel(instance)));
    const graphicPanel = target.querySelector('.texture-inspector')?.parentElement?.parentElement;
    if (graphicPanel && graphicPanel.parentElement === target && instance.value.texture) {
      const properties = primary.querySelector('.control-properties');
      primary.insertBefore(graphicPanel, properties);
    }
    const liveActions = target.querySelector(':scope>.live-actions-inspector');
    if (liveActions) primary.insertBefore(liveActions, primary.querySelector('.control-properties'));
    const states = target.querySelector(':scope>.state-textures');
    if (states) primary.insertBefore(states, primary.querySelector('.control-properties'));
    target.prepend(primary);
    // No topo do painel principal, antes dos grupos.
    if (constraints) primary.prepend(constraints);
    if (clickedChild) primary.prepend(clickedChild);
  }
  if (instance?.value.type === 'label')
    target.insertBefore(
      labelEditor(instance, {
        source: editing.name + ' / ' + selectionPath.join('/'),
        apply: safe((text, dynamic) => {
          if (dynamic) {
            previewState.set(doc(), instance.key, 'text', text);
            draw();
          } else {
            const properties = { text };
            const original = String(instance.raw.text ?? '');
            if (
              (Object.hasOwn(assets.languages.get(assets.locale) || {}, original) ||
                Object.hasOwn(assets.languages.get('en_US') || {}, original)) &&
              !confirm(
                'Substituir a chave de tradução ' + original + ' por texto literal somente nesta instância?',
              )
            )
              return;
            if (
              instance.value.bindings?.some(
                b =>
                  b.binding_name_override === '#text' ||
                  b.target_property_name === '#text' ||
                  b.binding_name === '#text',
              )
            ) {
              if (!confirm('Substituir o binding de texto por um texto literal nesta instância?')) return;
              properties.bindings = instance.value.bindings.filter(
                b =>
                  b.binding_name_override !== '#text' &&
                  b.target_property_name !== '#text' &&
                  b.binding_name !== '#text',
              );
            }
            writeInspectorProperties(instance, properties);
            previewState.set(doc(), instance.key, 'text', undefined);
          }
        }),
        restore: () => {
          previewState.set(doc(), instance.key, 'text', undefined);
          draw();
        },
      }),
      target.querySelector('.edit-source'),
    );
  if (instance?.value.type === 'label') {
    const text = identifier(instance.raw.text, instance.vars);
    if (
      typeof text === 'string' &&
      (Object.hasOwn(assets.languages.get(assets.locale) || {}, text) ||
        Object.hasOwn(assets.languages.get('en_US') || {}, text))
    )
      target.insertBefore(
        button('Editar tradução…', () => localization.open(text)),
        sourcePanel,
      );
  }
  if (instance) elementTools?.inspector(target, instance);
  if (instance) {
    const diagnostics = document.createElement('details');
    diagnostics.className = 'ins-group control-diagnostics';
    diagnostics.dataset.inspectorGroup = 'diagnostics';
    diagnostics.setAttribute('aria-label', 'Diagnóstico do controle');
    const heading = document.createElement('summary');
    heading.textContent = 'HIERARQUIA E POSIÇÃO CALCULADA';
    diagnostics.append(heading);
    const automatic = resolvePreviewSelectionTarget(instance)?.layoutContext;
    if (automatic) {
      const message = document.createElement('p');
      message.textContent = automatic.generated
        ? 'Controle gerado por coleção: posição e identidade dependem dos dados.'
        : automatic.kind === 'grid'
          ? 'Posição controlada por Grid: clique simples move a grade; duplo clique permite inspecionar ou desagrupar o filho.'
          : 'Posição controlada por Stack Panel: clique simples move o contêiner; desagrupar remove o filho e fecha o espaço.';
      diagnostics.append(message);
      if (!automatic.generated)
        diagnostics.append(
          button('Desanexar preservando posição', () => {
            applyReparent(doc(), detachFlowPatch(doc(), automatic, automatic.child), automatic.child);
          }),
        );
    } else
      for (const target of reattachTargets(instance))
        diagnostics.append(
          button('Anexar a um grid / stack irmão · ' + (target.runtimeName || target.name), () =>
            reattachControl(instance, target),
          ),
        );
    const report = describeControl(instance, { document: editing, path: selectionPath }),
      info = document.createElement('pre');
    info.style.cssText = 'white-space:pre-wrap;font-size:11px;overflow-wrap:anywhere';
    if (inspectMode !== 'visual')
      report.interação = {
        atingido: previewClick?.hit?.key || null,
        motivoSeleção: previewClick?.selectionReason || 'seleção explícita',
        proprietárioLayout: resolvePreviewSelectionTarget(instance)?.layoutOwnerId || null,
        selecionado: instance.key,
        arrastado: drag?.item?.key || null,
        últimaOperaçãoEstrutural: lastStructuralOperation,
      };
    info.textContent = JSON.stringify(report, null, 2);
    diagnostics.append(
      button('Abrir detalhes técnicos', () => {
        const dialog = document.createElement('dialog');
        dialog.className = 'studio-tool';
        dialog.append(
          info,
          button('Fechar', () => {
            dialog.close();
            dialog.remove();
          }),
        );
        document.body.append(dialog);
        dialog.showModal();
      }),
    );
    for (let ancestor = instance.parent; ancestor?.key; ancestor = ancestor.parent) {
      const owner = ancestor;
      diagnostics.append(
        button('Selecionar pai: ' + (owner.runtimeName || owner.name) + ' · ' + owner.value.type, () =>
          selectItem(owner),
        ),
      );
    }
    // Campo calculado em pixels: digitar ou arrastar mostra o resultado na prévia, e o change
    // grava pelo mesmo caminho do painel, sem diálogo e sem perder a seleção (INS-014).
    const computedField = (caption, value, { min, disabled, title, next, preview, commit }) => {
      const label = document.createElement('label');
      label.className = 'field';
      label.textContent = caption;
      const input = document.createElement('input');
      input.type = 'number';
      input.step = '1';
      if (min !== undefined) input.min = String(min);
      input.value = value;
      input.setAttribute('aria-label', caption);
      input.disabled = !!disabled;
      if (title) input.title = title;
      const read = () => {
        const number = Number(input.value);
        if (!input.value.trim() || !Number.isFinite(number)) throw Error('Informe um número de pixels.');
        return next(min === undefined ? number : Math.max(min, number));
      };
      input.oninput = () => {
        if (!preview) return;
        try {
          preview(read());
        } catch {
          preview(undefined);
        }
      };
      input.onchange = safe(() => {
        try {
          commit(read());
        } catch (error) {
          preview?.(undefined);
          throw error;
        }
      });
      label.append(input);
      return label;
    };
    // Os campos de posição são do próprio controle: em stack ou grid, o offset desloca só ele (INS-012).
    const positionFields = (node, captions) => {
      const source = sourceTarget(node);
      return captions.map(([caption, axis]) => {
        const lock = gestureLocks(writtenNode(node)).offset[axis];
        return computedField(caption, axis ? node.y : node.x, {
          disabled: !source || lock,
          title:
            !source || lock
              ? lock
                ? gestureLockMessage('offset', lock)
                : 'A origem desta posição não está disponível: use JSON: offset para editar.'
              : '',
          next: pixels =>
            positionPatch(writtenNode(node), get(source.document.data, source.path) || node.raw, axis, pixels)
              .offset,
          preview: offset => previewNodeProperty(node, 'offset', offset),
          commit: offset => writeNodeProperties(node, { offset }),
        });
      });
    };
    const moveTarget = movementOwner(instance);
    diagnostics.append(
      ...positionFields(instance, [
        ['Posição X calculada', 0],
        ['Posição Y calculada', 1],
      ]),
    );
    if (moveTarget !== instance) {
      // Mover o contêiner é uma ação à parte, com campos próprios.
      const notice = document.createElement('p');
      notice.className = 'hint';
      notice.textContent =
        'Arrastar no canvas move o contêiner que controla a posição · ' +
        moveTarget.value.type +
        ' ' +
        (moveTarget.runtimeName || moveTarget.name);
      diagnostics.append(
        notice,
        button('Selecionar contêiner que controla a posição', () => selectItem(moveTarget)),
        ...positionFields(moveTarget, [
          ['Posição X do contêiner', 0],
          ['Posição Y do contêiner', 1],
        ]),
      );
    }
    for (const [caption, axis] of [
      ['Largura calculada', 0],
      ['Altura calculada', 1],
    ]) {
      const slot = slotComponent(instance) === instance,
        lock = gestureLocks(writtenNode(instance)).size[axis];
      diagnostics.append(
        computedField(caption, axis ? instance.h : instance.w, {
          min: 1,
          disabled: lock && !slot,
          title: lock && !slot ? gestureLockMessage('size', lock) : '',
          next: pixels => {
            if (!slot) return sizeWithAxis(writtenNode(instance), axis, pixels);
            const size = [instance.w, instance.h];
            size[axis] = pixels;
            return size;
          },
          // O slot de inventário muda o componente inteiro: a prévia ao vivo fica para o gesto.
          preview: slot ? null : size => previewNodeProperty(instance, 'size', size),
          commit: size => {
            if (!slot) {
              writeNodeProperties(instance, { size });
              return;
            }
            if (editing.readOnly) throw protectedTargetError(editing);
            editing.editMany([
              {
                path: selectionPath,
                value: resizedComponent(instance, get(editing.data, selectionPath), size),
              },
            ]);
            editedIn(editing);
            changed();
          },
        }),
      );
    }
    if (['stack_panel', 'grid'].includes(instance.parent?.value?.type)) {
      // Reordenar muda o índice no caminho: a seleção volta ao mesmo filho pelo nome.
      const parentKey = instance.parent.key,
        name = instance.runtimeName || instance.name,
        reselect = () => {
          const next = lastScene.items.find(
            n => n.parent?.key === parentKey && (n.runtimeName || n.name) === name,
          );
          if (next) selectItem(next);
        };
      for (const [label, direction] of [
        ['Anterior no contêiner', 'up'],
        ['Próximo no contêiner', 'down'],
      ])
        diagnostics.append(
          button(label, () =>
            writeNodeProperties(
              instance.parent,
              { controls: editChildList(instance.parent, instance, direction) },
              { after: reselect },
            ),
          ),
        );
    }
    for (const property of ['offset', 'size', 'text', 'bindings'])
      diagnostics.append(
        button('JSON: ' + property, () => {
          const origin = instance.origins?.[property],
            file = origin?.data && assets.documentSources.get(origin.data);
          let destination = origin?.data && documents.find(d => d.data === origin.data);
          if (!destination && file) {
            destination = jumpDocument({
              text: file.text,
              path: file.path,
              name: file.relative.split('/').at(-1),
              readOnly: !editableRole(file.role),
              lossless: file.lossless,
            });
          }
          destination ??= editing;
          editSelection = {
            document: destination,
            path: (origin?.path || [...selectionPath, property]).slice(0, -1),
            key: instance.key,
          };
          syncCode();
          setMode('split');
          const pos = destination.offset(origin?.path || [...selectionPath, property]);
          editor.dispatch({ selection: { anchor: pos }, effects: codeScrollIntoView(pos, { y: 'center' }) });
        }),
      );
    if (problems) diagnostics.append(problems.dependencyView(instance));
    if (instance.value.type === 'label')
      diagnostics.append(
        button('Mostrar label e ancestrais na prévia', () => {
          previewState.reveal(doc(), instance);
          draw();
        }),
      );
    target.append(diagnostics);
  }

  const advanced = document.createElement('div');
  advanced.dataset.inspectorFields = '';
  const inspectorTarget = target;
  const advancedButton = button('', () => {
    const dialog = document.createElement('dialog');
    dialog.className = 'studio-tool';
    dialog.ariaLabel = 'Editor avançado do controle';
    dialog.append(
      advanced,
      button('Fechar', () => {
        dialog.close();
        advanced.remove();
        dialog.remove();
      }),
    );
    document.body.append(dialog);
    dialog.showModal();
  });
  advancedButton.title = advancedButton.ariaLabel = 'Abrir editor avançado em janela separada';
  advancedButton.append(commandIcon('format'));
  inspectorTarget.append(advancedButton);
  const legacyTarget = advanced;
  const note = document.createElement('p');
  note.className = 'hint';
  note.textContent = doc().valid
    ? 'Valores em arrays usam JSON. Campos vazios removem a propriedade. Ctrl+Enter aplica os campos avançados.'
    : 'JSON inválido: edição visual bloqueada.';
  legacyTarget.append(note);
  const groups = [
    ['IDENTIFICAÇÃO', ['@name', 'type']],
    [
      'LAYOUT',
      [
        'size',
        'offset',
        'anchor_from',
        'anchor_to',
        'layer',
        'orientation',
        'grid_dimensions',
        'grid_position',
      ],
    ],
    [
      'APARÊNCIA',
      [
        'visible',
        'enabled',
        'ignored',
        'alpha',
        'color',
        'text',
        'localize',
        'font_size',
        'font_scale_factor',
        'font_type',
        'text_alignment',
        'line_padding',
        'shadow',
        'texture',
        'uv',
        'uv_size',
        'nineslice_size',
        'base_size',
        'tiled',
        'clips_children',
      ],
    ],
    [
      'DADOS E COMPORTAMENTO',
      [
        'bindings',
        'variables',
        'property_bag',
        'modifications',
        'factory',
        'anims',
        'collection_name',
        'collection_index',
      ],
    ],
  ];
  const anchors = [
    'top_left',
    'top_middle',
    'top_right',
    'left_middle',
    'center',
    'right_middle',
    'bottom_left',
    'bottom_middle',
    'bottom_right',
  ];
  for (const [title, props] of groups) {
    const group = document.createElement('section');
    group.className = 'ins-group';
    const h = document.createElement('h3');
    h.textContent = title;
    group.append(h);
    for (const prop of props) {
      if (prop === 'text' && instance?.value.type === 'label') continue;
      if (prop === 'grid_position' && instance?.path.some(p => p === '$preview' || p === '$factory')) {
        const hint = document.createElement('p');
        hint.className = 'hint';
        hint.textContent =
          'Célula gerada: grid_position vem da coleção. Mova a grid inteira ou edite os dados da coleção.';
        group.append(hint);
        continue;
      }
      if (prop === 'grid_position' && instance?.parent?.value?.type !== 'grid') {
        const cell = instance && gridCellOwner(instance);
        if (cell)
          group.append(
            button('Editar célula: grid_position pertence a ' + (cell.runtimeName || cell.name), () =>
              selectItem(cell),
            ),
          );
        continue;
      }
      if (title === 'DADOS E COMPORTAMENTO' && !Object.hasOwn(value, prop)) continue;
      const label = document.createElement('label');
      label.className = 'field';
      const span = document.createElement('span');
      span.textContent = prop === '@name' ? 'Identificador / herança (@namespace.controle)' : prop;
      label.append(span);
      const propertyOwner = instance,
        propertySource = prop === 'offset' && propertyOwner ? sourceTarget(propertyOwner) : null,
        propertyDocument = propertySource?.document || editing,
        propertyPath = propertySource?.path || selectionPath;
      const val =
        prop === '@name'
          ? selectionPath.at(-1)
          : prop === 'offset' && propertyOwner !== instance
            ? propertyOwner.value.offset || [0, 0]
            : value[prop];
      if (prop === 'offset' && propertyOwner !== instance)
        span.textContent =
          'offset do ' + propertyOwner.value.type + ' ' + (propertyOwner.runtimeName || propertyOwner.name);
      let field;
      const options = prop.startsWith('anchor_')
        ? anchors
        : prop === 'orientation'
          ? ['vertical', 'horizontal']
          : controlProperties[prop]?.alsoAccepts
            ? controlProperties[prop].choices
            : ['visible', 'enabled', 'ignored', 'shadow', 'tiled', 'localize', 'clips_children'].includes(
                  prop,
                )
              ? ['true', 'false']
              : null;
      if (options) {
        field = document.createElement('select');
        field.append(new Option('herdado / padrão', ''));
        for (const opt of options) field.append(new Option(opt, opt));
        if (val !== undefined && !options.includes(String(val)))
          field.append(new Option(String(val), String(val)));
        field.value = val === undefined ? '' : String(val);
      } else {
        field = document.createElement(
          (typeof val === 'object' && !Array.isArray(val)) ||
            ['bindings', 'variables', 'anims', 'modifications'].includes(prop)
            ? 'textarea'
            : 'input',
        );
        field.value =
          val === undefined
            ? ''
            : typeof val === 'string'
              ? val
              : JSON.stringify(val, null, field.tagName === 'TEXTAREA' ? 2 : 0);
      }
      field.disabled = !editing.valid;
      const path = [...propertyPath];
      const commit = safe(() => {
        if (prop === '@name') {
          if (editing.readOnly) throw protectedTargetError(editing);
          const renamed = editing.rename(path, field.value.trim());
          if (editSelection) editSelection.path = renamed;
          else selected = renamed;
        } else {
          const text = field.value;
          let next;
          if (text !== '') {
            const needsJSON = [
              'size',
              'offset',
              'color',
              'uv',
              'uv_size',
              'nineslice_size',
              'base_size',
              'grid_dimensions',
              'grid_position',
              'bindings',
              'variables',
              'property_bag',
              'modifications',
              'factory',
              'anims',
            ].includes(prop);
            if (text.startsWith('$') || text.startsWith('#') || text.startsWith('(')) next = text;
            // A mesma conferência do Inspector: medida, faixa e vírgula decimal.
            else if (['vector', 'number'].includes(controlProperties[prop]?.kind))
              next = parseControlProperty(prop, text, val);
            else if (needsJSON) next = parseFieldJSON(text);
            else if (
              ['layer', 'alpha', 'collection_index', 'font_scale_factor', 'line_padding'].includes(prop)
            ) {
              next = Number(text);
              if (!Number.isFinite(next)) throw Error('Informe um número válido.');
            } else if (options?.includes('true') && ['true', 'false'].includes(text)) next = text === 'true';
            else next = text;
          }
          if (instance) {
            writeNodeProperties(instance, { [prop]: next });
            return;
          } else {
            if (propertyDocument.readOnly) throw protectedTargetError(propertyDocument);
            propertyDocument.edit([...path, prop], next);
          }
        }
        changed();
      });
      if (field.tagName === 'TEXTAREA') {
        field.confirmEdit = commit;
        field.onkeydown = e => {
          if (e.ctrlKey && e.key === 'Enter') {
            e.preventDefault();
            inspectorEdit.confirm(field);
          }
        };
      } else field.onchange = commit;
      if (prop === 'text' && instance?.value.type === 'label' && !instance.raw.bindings?.length) {
        let timer;
        field.oninput = () => {
          clearTimeout(timer);
          timer = setTimeout(
            safe(() => {
              doc().editMany(localPropertyPatch(doc(), instance, 'text', field.value));
              syncCode();
              draw();
              renderTabs();
            }),
            120,
          );
        };
      }
      label.append(field);
      group.append(label);
    }
    legacyTarget.append(group);
  }
  const group = document.createElement('section');
  group.className = 'ins-group';
  const title = document.createElement('h3');
  title.textContent = 'CONTROLE COMPLETO · PROPRIEDADES LIVRES';
  const raw = document.createElement('textarea');
  raw.value = JSON.stringify(value, null, 2);
  raw.rows = 14;
  raw.disabled = !editing.valid;
  raw.setAttribute('aria-label', 'Objeto JSON do controle');
  raw.confirmEdit = safe(() => {
    const next = parseFieldJSON(raw.value);
    if (!next || Array.isArray(next) || typeof next !== 'object') throw Error('Informe um objeto.');
    if (instance) writeNodeProperties(instance, next);
    else {
      if (editing.readOnly) throw protectedTargetError(editing);
      editing.edit(selectionPath, next);
      changed();
    }
  });
  group.append(
    title,
    raw,
    button('Aplicar objeto JSON', () => inspectorEdit.confirm(raw)),
  );
  legacyTarget.append(group);
  const extra = document.createElement('section');
  extra.className = 'ins-group';
  const extraTitle = document.createElement('h3');
  extraTitle.textContent = 'PROPRIEDADE LIVRE';
  const name = document.createElement('input');
  name.placeholder = 'Ex.: $minha_variavel, font_type, bindings';
  name.setAttribute('aria-label', 'Nome da propriedade livre');
  const content = document.createElement('textarea');
  content.placeholder = 'Valor JSON: "texto", true, 12, [1, 2], {...}';
  content.setAttribute('aria-label', 'Valor da propriedade livre');
  extra.append(
    extraTitle,
    name,
    content,
    button('Definir propriedade', () => {
      const key = name.value.trim();
      if (!key) throw Error('Informe o nome da propriedade.');
      if (instance) writeNodeProperties(instance, { [key]: JSON.parse(content.value) });
      else {
        if (editing.readOnly) throw protectedTargetError(editing);
        editing.edit([...selectionPath, key], JSON.parse(content.value));
        changed();
      }
    }),
    button('Remover propriedade', () => {
      if (!name.value.trim()) return;
      if (instance) writeNodeProperties(instance, { [name.value.trim()]: undefined });
      else {
        if (editing.readOnly) throw protectedTargetError(editing);
        editing.edit([...selectionPath, name.value.trim()], undefined);
        changed();
      }
    }),
  );
  legacyTarget.append(extra);
}
function openUsageContexts() {
  if (!doc().data) throw Error('Corrija o JSON primeiro.');
  const reference = doc().data.namespace + '.' + rootName.split('@')[0],
    dialog = document.createElement('dialog');
  dialog.className = 'symbol-browser';
  const title = document.createElement('h2');
  title.textContent = 'Usos de ' + reference;
  dialog.append(title);
  let count = 0;
  const seen = new Set();
  for (const data of registry.documents)
    for (const node of walk(data)) {
      const ref = node.name.split('@')[1];
      if (
        ref !== reference &&
        !(data.namespace === doc().data.namespace && ref === rootName.split('@')[0]) &&
        !Object.values(node.value).some(v => v === reference)
      )
        continue;
      const source = assets.documentSources.get(data);
      if (!source || seen.has(source.path + '|' + node.path.join('/'))) continue;
      seen.add(source.path + '|' + node.path.join('/'));
      count++;
      let titlePrefix = '';
      for (let i = node.path.length; i > 0; i--) {
        const owner = get(data, node.path.slice(0, i));
        if (Array.isArray(owner?.bindings)) {
          const match = owner.bindings
            .map(b => String(b.source_property_name || ''))
            .join(' ')
            .match(/=\s*'([^']+)'/);
          if (match) {
            titlePrefix = match[1];
            break;
          }
        }
      }
      const prefix = titlePrefix;
      dialog.append(
        button(source.relative + ' · ' + node.path.join(' / '), async () => {
          dialog.close();
          dialog.remove();
          addDocument(await window.studio.read(source.path));
          if (prefix) simulator.values['#title_text'] = prefix;
          $('width').value = 960;
          $('height').value = 540;
          draw();
          $('fit').click();
        }),
      );
    }
  if (!count) {
    const text = document.createElement('p');
    text.textContent =
      'Nenhum uso encontrado nos arquivos carregados. Abra o pack para resolver as telas que contêm este componente.';
    dialog.append(text);
  }
  dialog.append(
    button('Fechar', () => {
      dialog.close();
      dialog.remove();
    }),
  );
  document.body.append(dialog);
  dialog.showModal();
}
function writeSelected(properties) {
  const node = selectionNode();
  if (!node) throw Error('Selecione um controle primeiro.');
  writeNodeProperties(node, properties);
}
function selectedItems() {
  return lastScene.items.filter(n =>
    multiSelection.size ? multiSelection.has(n.key) : n.key === keyOf(selected),
  );
}
function previewPatches(target, patches, title, after) {
  if (target.readOnly) throw protectedTargetError(target);
  const dialog = document.createElement('dialog');
  dialog.className = 'operation-preview';
  const heading = document.createElement('h2');
  heading.textContent = title;
  const note = document.createElement('p');
  note.textContent =
    'Arquivo: ' +
    target.name +
    '. As coordenadas calculadas substituem âncoras e tamanhos relativos nos controles movidos. Ctrl+Z desfaz a operação inteira.';
  const code = document.createElement('pre');
  code.textContent = JSON.stringify(
    patches.map(p => ({ path: p.path, value: p.value, before: get(target.data, p.path) })),
    null,
    2,
  );
  dialog.append(
    heading,
    note,
    code,
    button('Aplicar', () => {
      target.editMany(patches);
      editedIn(target);
      multiSelection.clear();
      selected = null;
      editSelection = null;
      dialog.close();
      dialog.remove();
      changed();
      after?.();
    }),
    button('Cancelar', () => {
      dialog.close();
      dialog.remove();
      draw();
    }),
  );
  document.body.append(dialog);
  dialog.showModal();
}
function groupSelection(stack = false) {
  const nodes = selectedItems();
  if (nodes.some(n => !n.editable))
    throw Error(
      'Agrupe controles próprios do arquivo. Controles herdados podem ser editados na origem pelo inspector.',
    );
  previewPatches(
    doc(),
    prepareGroup(doc(), nodes, 'grupo', stack),
    stack ? 'Criar stack panel' : 'Agrupar em painel',
  );
}
function copySelection(cut = false) {
  const nodes = selectedItems();
  controlClipboard = captureControls(doc(), nodes, registry, {
    source: data => assets.documentSources.get(data),
  });
  controlClipboard.resources = [...controlClipboard.graph.textures.keys()].flatMap(reference => {
    const file = assets.texturePath(reference),
      row = assets.files.find(f => f.path === file);
    if (!row || row.role === 'vanilla') return [];
    const metadata = assets.files.find(f => f.relative === row.relative.replace(/\.[^.]+$/, '.json'));
    return [row, ...(metadata ? [metadata] : [])].map(f => ({
      path: f.path,
      relative: f.relative,
      role: f.role,
    }));
  });
  if (cut) {
    if (doc().readOnly) throw protectedTargetError(doc());
    // Colar o recorte devolve o controle ao mesmo lugar da tela, sem o deslocamento da cópia.
    controlClipboard.cut = true;
    doc().editMany(cutControls(doc(), nodes));
    editedIn(doc());
    selected = null;
    multiSelection.clear();
    changed();
  }
  toast(
    controlClipboard.entries.length +
      ' controle(s) ' +
      (cut ? 'recortados' : 'copiados') +
      ' com grafo de dependências.',
  );
  return controlClipboard;
}
function pasteSelection() {
  return transferDialog(
    {
      registry,
      prepare: () => {
        // D15: colar dentro de uma imagem ou texto vai para o contêiner dele.
        const current = insertionContainer(
          lastScene.items,
          lastScene.items.find(n => n.key === keyOf(selected)),
          null,
          { accept: insideEditingContext },
        );
        if (!current) throw Error('Selecione um contêiner.');
        const owner = doc(),
          candidate = new Document({ text: owner.text, name: owner.name });
        if (owner.readOnly) throw protectedTargetError(owner);
        let templatePath;
        if (generatedControl(current) && editingContext?.exclusive) {
          if (!Array.isArray(current.raw.controls))
            throw Error(
              'O destino usa dados dinâmicos. Escolha um painel com controls ou o template da coleção.',
            );
          const controls = qualifyControls(
              current.raw.controls,
              current.origins?.controls?.data?.namespace || current.context.namespace,
            ),
            plan = planContextEdit(owner, current, { controls }, registry);
          candidate.editMany(plan.patches);
          templatePath = plan.path;
        } else if (!current.editable)
          // Destino herdado: o plano olha o arquivo real, e a gravação acontece no rascunho.
          return { document: owner, target: candidate, parent: current, owner, revision: owner.revision };
        const scene = persistedScene(owner, candidate.text),
          runtime = scene.items.find(n => contextPathIdentity(n.path) === contextPathIdentity(current.path)),
          parent = templatePath ? { ...runtime, path: templatePath, editable: true } : runtime;
        if (!parent) throw Error('Destino herdado não pôde ser materializado.');
        return { document: candidate, parent, owner, revision: owner.revision };
      },
      commit: async (prepared, result, options) => {
        if (doc() !== prepared.owner || doc().revision !== prepared.revision)
          throw Error('O documento mudou; revise a colagem novamente.');
        const target = prepared.target || prepared.document;
        target.editMany(result.patches);
        if (
          options.resources &&
          controlClipboard.resources?.length &&
          assets.project &&
          window.studio.copyResources
        ) {
          const files = controlClipboard.resources.filter(
            f => !assets.files.some(old => old.relative === f.relative && old.path === f.path),
          );
          if (files.length) {
            const plan = await window.studio.copyResources({ project: assets.project, files, dryRun: true });
            if (plan.conflicts?.length)
              throw Error(
                'Recursos preservados por conflito: ' +
                  plan.conflicts.join(', ') +
                  '. Escolha outros caminhos ou mantenha referências externas.',
              );
            const copied = await window.studio.copyResources({ project: assets.project, files });
            if (copied.folder) await assets.add(copied.folder);
            imported = assets.documents;
          }
        }
        doc().setText(target.text);
        editedIn(doc());
        selected = result.inserted[0] || selected;
        editSelection = null;
        multiSelection.clear();
        changed();
        const inserted = result.inserted
          .map(
            path =>
              lastScene.items.find(
                node => contextPathIdentity(node.originPath || node.path) === contextPathIdentity(path),
              ) || lastScene.items.find(node => node.runtimeName === String(path.at(-1)).split('@')[0]),
          )
          .filter(Boolean);
        if (inserted[0]) selectItem(inserted[0]);
        for (const node of inserted) multiSelection.add(node.key);
        draw();
        renderInspector();
        followSelection();
      },
    },
    controlClipboard,
  );
}
function ungroupSelection() {
  const node = selectedItems()[0];
  if (!node?.editable) throw Error('Selecione um grupo próprio do arquivo.');
  const flow = ['stack_panel', 'grid'].includes(node.parent.value?.type);
  previewPatches(
    doc(),
    prepareUngroup(doc(), node, lastScene, { allowFlow: flow }),
    flow ? 'Desagrupar e reorganizar no fluxo do pai' : 'Desagrupar preservando posições',
  );
}
function detachSelectedFlowChildren() {
  const nodes = selectedItems(),
    resolved = nodes.map(node => ({ node, resolution: resolvePreviewSelectionTarget(node) })),
    contexts = resolved.map(row => row.resolution?.layoutContext).filter(Boolean);
  if (!contexts.length) throw Error('A seleção não contém filhos de Grid ou Stack Panel.');
  const owner = contexts[0].container;
  if (contexts.some(c => c.container !== owner))
    throw Error('Desanexe um único Grid ou Stack Panel por vez.');
  if (contexts.some(c => c.generated))
    throw Error(
      'Esta seleção vem de coleção/factory e não pode virar controles estáticos. Edite a definição ou mova o layout owner.',
    );
  const unique = [...new Map(contexts.map(c => [c.child.key, c])).values()],
    result = detachFlowSelectionPatch(doc(), unique),
    ownerDocument = doc(),
    version = ownerDocument.text,
    candidate = new Document({ text: version, name: ownerDocument.name });
  candidate.editMany(result.patches);
  const projected = persistedScene(ownerDocument, candidate.text),
    normalize = path => JSON.stringify((path || []).map(p => (typeof p === 'string' ? p.split('@')[0] : p))),
    destination = normalize(result.destination.path),
    verified = result.items.map(row => {
      const name = row.name.split('@')[0],
        node = projected.items.find(n => n.runtimeName === name && normalize(n.parent?.path) === destination);
      if (geometryDifference(row.child, node))
        throw Error('O reparenting não preservou a posição visual. A operação foi cancelada.');
      return name;
    });
  const oldIndependent = resolved.filter(row => !row.resolution?.layoutContext).map(row => row.node.key),
    dialog = document.createElement('dialog');
  dialog.className = 'operation-preview';
  dialog.setAttribute('aria-label', 'Mover seleção como elementos independentes');
  const title = document.createElement('h2');
  title.textContent = 'Mover seleção como elementos independentes';
  const note = document.createElement('p');
  note.textContent =
    'Os filhos abaixo sairão do ' +
    (owner.value.type === 'grid' ? 'Grid' : 'Stack Panel') +
    ' e serão adicionados como controles absolutos ao painel ancestral. A prévia validou que a posição visual será preservada. A operação inteira terá um único Undo.';
  const list = document.createElement('pre');
  list.textContent = unique
    .map(
      c =>
        (c.child.runtimeName || c.child.name) +
        ' → ' +
        (c.kind === 'grid' ? 'Grid' : 'Stack Panel') +
        ' → posição independente',
    )
    .join('\n');
  const close = () => {
    dialog.close();
    dialog.remove();
  };
  dialog.append(
    title,
    note,
    list,
    button('Confirmar e desanexar', () => {
      close();
      if (doc() !== ownerDocument || ownerDocument.text !== version) {
        toast('O documento mudou durante a confirmação; a operação foi cancelada.');
        return;
      }
      ownerDocument.editMany(result.patches);
      editedIn(ownerDocument);
      changed();
      multiSelection.clear();
      for (const key of oldIndependent) if (lastScene.items.some(n => n.key === key)) multiSelection.add(key);
      for (const name of verified) {
        const node = lastScene.items.find(n => n.runtimeName === name);
        if (node) multiSelection.add(node.key);
      }
      renderTree();
      renderInspector();
      draw();
      followSelection();
    }),
    button('Cancelar', close),
  );
  document.body.append(dialog);
  dialog.showModal();
}
// Painel da seleção múltipla: só propriedades que valem para todos, com o validador do
// Inspector, e o valor de cada uma quando é o mesmo em todos (INS-016).
function renderMultiInspector(target) {
  if (multiSelection.size < 2) return;
  const group = document.createElement('section');
  group.className = 'ins-group';
  const title = document.createElement('h3');
  title.textContent = multiSelection.size + ' ELEMENTOS SELECIONADOS';
  const nodes = selectedItems(),
    property = document.createElement('select'),
    value = document.createElement('input'),
    status = document.createElement('p');
  property.setAttribute('aria-label', 'Propriedade comum');
  value.setAttribute('aria-label', 'Valor para todos');
  status.setAttribute('role', 'status');
  status.className = 'hint';
  const names = commonProperties(nodes);
  property.append(...names.map(name => new Option(name, name)));
  property.value = names.includes('offset') ? 'offset' : names[0] || '';
  const load = () => {
    const current = commonValue(nodes, property.value);
    value.value = current.text;
    value.placeholder = current.mixed ? 'Valores diferentes · o valor digitado vale para todos' : '';
    status.textContent = '';
  };
  property.onchange = load;
  load();
  const contexts = nodes.map(n => resolvePreviewSelectionTarget(n)?.layoutContext).filter(Boolean),
    owners = new Set(contexts.map(c => c.container)),
    detach = button('Mover seleção como elementos independentes', safe(detachSelectedFlowChildren));
  detach.disabled = !contexts.length || owners.size !== 1 || contexts.some(c => c.generated);
  if (detach.disabled)
    detach.title = contexts.some(c => c.generated)
      ? 'Instâncias dinâmicas precisam ser editadas no template ou movidas como layout.'
      : 'Selecione filhos estáticos de um único Grid ou Stack Panel.';
  const apply = button('Aplicar a todos', () => {
    try {
      const key = property.value,
        next = parseCommonValue(key, value.value),
        plans = nodes.map(node => planNodeWrite(node, { [key]: next }));
      if (plans.some(plan => plan.document !== plans[0].document))
        throw Error('A seleção precisa pertencer a uma única definição de arquivo.');
      status.textContent = '';
      plans[0].document.editMany(combineEditPatches(...plans.map(plan => plan.patches)));
      editedIn(plans[0].document);
      changed();
    } catch (error) {
      if (error.code === 'copy-consent') throw error;
      status.textContent = error.message;
    }
  });
  apply.disabled = !names.length;
  group.append(
    title,
    property,
    value,
    apply,
    status,
    detach,
    button('Agrupar', () => groupSelection()),
    button('Criar stack', () => groupSelection(true)),
    button('Limpar seleção', () => {
      multiSelection.clear();
      renderTree();
      renderInspector();
      draw();
    }),
  );
  target.append(group);
}
let measuredUsage;
function currentUsage() {
  if (!doc()?.data) return null;
  const key = JSON.stringify([registry.revision, doc().data.namespace, rootName, simulator?.values]);
  if (measuredUsage?.key === key) return measuredUsage.value;
  const value = usageFrame(doc().data, rootName, registry, effectiveGlobals(), {
    overrides: simulator?.values,
  });
  measuredUsage = { key, value };
  return value;
}
function layoutOptions() {
  return {
    controlValues: layoutCache?.data === doc().data ? layoutCache.scene.controlSnapshot : undefined,
    retainStates: true,
    rootSize: currentUsage()?.size,
    profiler: performanceStats,
    assets,
    inventory: (collection, index) => inventoryState.get(doc(), collection, index),
    profile: {
      ...(/_pocket\.json$/i.test(doc().name) ? platformProfile('pocket') : {}),
      ...platformProfile(previewPlatform),
    },
    textureSize: texture => {
      const img = assets.images.get(texture);
      return img?.naturalWidth ? [img.naturalWidth, img.naturalHeight] : null;
    },
    translate: (text, parameters) => assets.translate(text, parameters),
    states: scrollStates,
    overrides: simulator?.values,
    topic: simulator?.topic,
    interactions,
    playback:
      animationTools?.canProjectSpatial(lastScene) || canProjectRuntimeAnimations(lastScene, registry)
        ? { ...playback, time: 0 }
        : playback,
    includeHidden: inspectMode === 'invisible',
    nodeOverrides: previewState.forDocument(doc()),
  };
}
function catalog() {
  const key = 'catalog|' + sceneSignature(null);
  let entry = layoutVariants.get(key);
  if (entry && entry.data === doc().data) return entry.scene;
  const scene = layout(
    doc().data,
    rootName,
    registry,
    Number($('width').value),
    Number($('height').value),
    effectiveGlobals(),
    { ...layoutOptions(), includeHidden: true },
  );
  layoutVariants.set(key, { data: doc().data, scene });
  return scene;
}
function effectiveGlobals() {
  const opened = documents.filter(
      d =>
        d.valid &&
        d.name.endsWith('_global_variables.json') &&
        (d.contextProject === undefined ||
          d.contextProject === (doc()?.contextProject ?? assets.project ?? null)),
    ),
    globals = {};
  for (const source of assets.globalFiles || [])
    Object.assign(globals, opened.find(d => d.path === source.path)?.data || source.data);
  if (!assets.globalFiles) Object.assign(globals, assets.globals);
  for (const source of opened)
    if (!assets.globalFiles?.some(file => file.path === source.path)) Object.assign(globals, source.data);
  return globals;
}
function computeLayout() {
  performanceStats.fullResolutions = (performanceStats.fullResolutions || 0) + 1;
  return layout(
    doc().data,
    rootName,
    registry,
    Number($('width').value),
    Number($('height').value),
    effectiveGlobals(),
    {
      ...layoutOptions(),
      controlValues: layoutCache?.data === doc().data ? controlValues(layoutCache.scene) : undefined,
    },
  );
}
const layoutVariants = new SceneCache();
let layoutCache,
  textureRevision = 0,
  resourceFrame = 0;
const performanceStats = { hits: 0, misses: 0, layoutMs: 0, renderMs: 0, frames: 0, samples: [] };
try {
  const observer = new PerformanceObserver(list => {
    performanceStats.longTasks ??= [];
    for (const entry of list.getEntries())
      performanceStats.longTasks.push({ duration: entry.duration, start: entry.startTime });
    performanceStats.longTasks = performanceStats.longTasks.slice(-64);
  });
  observer.observe({ type: 'longtask', buffered: true });
} catch {}
function sceneSignature(scene, values = simulator?.values, animation = playback) {
  return JSON.stringify([
    dependencyStamp(),
    rootName,
    previewPlatform,
    $('width').value,
    $('height').value,
    (scene?.textureNames || []).map(t => {
      const i = assets.images.get(t);
      return [t, i?.naturalWidth || 0, i?.naturalHeight || 0];
    }),
    assets.locale,
    assets.translationRevision,
    Object.fromEntries(
      Object.entries(effectiveGlobals()).filter(
        ([key]) => !scene?.dependencies || scene.dependencies.has(key),
      ),
    ),
    Object.fromEntries(
      Object.entries(values || {}).filter(([k]) => !scene?.dependencies || scene.dependencies.has(k)),
    ),
    simulator?.topic,
    [...scrollStates],
    [...interactions.states]
      .map(([key, { hover, pressed, ...rest }]) => [key, rest])
      .filter(([, state]) => Object.keys(state).length),
    interactions.bindings,
    [
      animation.enabled,
      animation.event,
      animation.eventBatch,
      animationSnapshot(
        scene,
        registry,
        animationTools?.canProjectSpatial(scene) || canProjectRuntimeAnimations(scene, registry)
          ? { ...animation, time: 0 }
          : animation,
      ),
      animation.eventClocks,
    ],
    [...previewState.forDocument(doc())],
    inspectMode,
  ]);
}
function geometrySignature(scene, values, animation) {
  const signature = JSON.parse(sceneSignature(scene, values, animation));
  signature[3] = signature[4] = null;
  return JSON.stringify(signature);
}
function currentLayout() {
  const signature = scene => sceneSignature(scene),
    key = signature(layoutCache?.scene);
  if (!performanceStats.forceLayout && layoutCache?.data === doc().data && layoutCache.key === key) {
    layoutVariants.touch(layoutCache.key);
    performanceStats.hits++;
    performanceStats.layoutMs = 0;
    return layoutCache.scene;
  }
  if (!performanceStats.forceLayout)
    for (const [id, entry] of layoutVariants)
      if (entry.key && entry.data === doc().data && entry.key === signature(entry.scene)) {
        layoutVariants.delete(id);
        layoutVariants.set(id, entry);
        layoutCache = entry;
        performanceStats.hits++;
        performanceStats.layoutMs = 0;
        return entry.scene;
      }
  performanceStats.bindingsMs = 0;
  const start = performance.now(),
    options = layoutOptions(),
    sameDocument = layoutCache?.data === doc().data,
    usageSize = currentUsage()?.size;
  const delta =
    !performanceStats.forceLayout && sameDocument && !usageSize ? textInputDelta(layoutCache.key, key) : null;
  performanceStats.textAttempt = {
    candidate: !!delta,
    usageSize: !!usageSize,
    sameDocument,
    animationTracks: layoutCache?.scene.animationTracks?.length || 0,
    passes: layoutCache?.scene.passes || 0,
  };
  performanceStats.textFallback = null;
  const incremental = delta
    ? refreshTextScene(layoutCache.scene, delta, {
        ...options,
        registry,
        onReject: reason => {
          performanceStats.textFallback = reason;
        },
      })
    : null;
  const canReuse =
    !incremental &&
    !performanceStats.forceLayout &&
    sameDocument &&
    layoutCache.geometryKey === geometrySignature(layoutCache.scene) &&
    !usageSize;
  const scene =
    incremental ||
    (canReuse
      ? relayoutScene(layoutCache.scene, Number($('width').value), Number($('height').value), options)
      : computeLayout());
  if (incremental) {
    performanceStats.textRefreshes = (performanceStats.textRefreshes || 0) + 1;
    performanceStats.textConsumers = (performanceStats.textConsumers || 0) + scene.incrementalText.consumers;
  }
  if (canReuse) performanceStats.geometryHits = (performanceStats.geometryHits || 0) + 1;
  scene.textureNames = [...new Set(scene.items.map(n => n.value.texture).filter(t => typeof t === 'string'))];
  performanceStats.layoutMs = performance.now() - start;
  performanceStats.pendingLayoutMs = (performanceStats.pendingLayoutMs || 0) + performanceStats.layoutMs;
  performanceStats.misses++;
  layoutCache = { data: doc().data, key: signature(scene), geometryKey: geometrySignature(scene), scene };
  layoutVariants.set(layoutCache.key, layoutCache);
  performanceStats.layoutVariants = layoutVariants.size;
  return scene;
}

const scenarioDiscovery = new WeakMap();
const dependencyIndex = new DependencyIndex(),
  preparedGraphs = new WeakMap(),
  preparationWorker = new PreparationWorker();
// O worker vale para uma revisão do índice, das fontes de recursos e do idioma do jogo. Trocar de aba
// não muda nenhuma delas; editar troca a revisão do índice e passa por stopPreparation() (BLD-15).
let workerRevision,
  workerAssets,
  workerFull = false;
const preparation = {
  generation: 0,
  pending: 0,
  states: [],
  phase: 'idle',
  timings: {},
  external: [],
  graph: null,
};
const preparationIndicator = document.createElement('output');
preparationIndicator.id = 'preparation-status';
preparationIndicator.style.cssText =
  'flex:0 0 250px;width:250px;height:14px;overflow:hidden;white-space:nowrap;font-size:11px';
preparationIndicator.setAttribute('aria-live', 'polite');
document.querySelector('.viewbar').append(preparationIndicator);
function preparationProgress() {
  preparationIndicator.textContent = preparation.pending
    ? 'Preparação: ' + preparation.phase + ' · ' + preparation.pending + ' pendentes'
    : preparation.phase === 'ready'
      ? 'Prévia pronta · ' +
        preparation.states.filter(s => s.status === 'ready').length +
        ' estados preparados'
      : '';
}
function dependencyStamp() {
  const graph = preparedGraphs.get(doc()?.data);
  if (!graph) return 'registry:' + registry.revision;
  if (graph.checkedRevision !== registry.revision) {
    graph.checkedRevision = registry.revision;
    graph.current = dependencyIndex.valid(graph, registry);
  }
  return graph.current === false ? 'registry:' + registry.revision : 'graph:' + graph.serial;
}
function stopPreparation(keepWorker = false) {
  if (!keepWorker) {
    preparationWorker.cancel();
    workerRevision = null;
  }
  preparation.generation++;
  preparation.controller?.abort();
  if (preparation.pending > 0) {
    preparation.phase = 'cancelled';
    for (const row of preparation.states)
      if (['pending', 'preparing'].includes(row.status)) row.status = 'cancelled';
  }
  preparation.pending = 0;
  preparationProgress();
}
async function prepareDependencies() {
  const owner = doc(),
    controller = new AbortController();
  // A file that does not parse has nothing to prepare, but fixing it elsewhere has to show up here.
  if (!owner.data) {
    preparation.watching = await watchOpenDocuments();
    return null;
  }
  preparation.controller?.abort();
  preparation.controller = controller;
  preparation.phase = 'dependencies';
  preparationProgress();
  const start = performance.now();
  const graph = await dependencyIndex.prepare(owner.data, rootName, registry, {
    globals: effectiveGlobals(),
    source: data => assets.documentSources.get(data) || documents.find(d => d.data === data),
    signal: controller.signal,
  });
  if (doc() !== owner || controller.signal.aborted) return null;
  preparedGraphs.set(owner.data, graph);
  preparation.graph = graph;
  preparation.timings.dependenciesMs = performance.now() - start;
  preparation.watching = await watchOpenDocuments();
  return graph;
}
async function workerLayout(values, transient) {
  const owner = doc(),
    data = owner.data,
    root = rootName,
    revision = registry.revision;
  const assetsKey = assets.revision + '|' + assets.locale;
  if (
    workerRevision !== registry.revision ||
    workerAssets !== assetsKey ||
    !preparationWorker.worker ||
    !preparationWorker.documents.includes(data)
  ) {
    const graph = preparedGraphs.get(data),
      namespaces = graph && new Set(graph.definitions.map(d => d.context.namespace));
    const selected = namespaces
      ? registry.documents.filter(
          d => d === data || namespaces.has(d.namespace) || Object.keys(d).some(k => k.includes('/')),
        )
      : registry.documents;
    // O worker vivo guarda o que já recebeu do índice e só recebe o documento novo: trocar de aba muda
    // a ordem do índice, não os documentos (BLD-15).
    await preparationWorker.init(selected, assets, registry.documents);
    workerFull = selected.length === registry.documents.length;
    workerRevision = registry.revision;
    workerAssets = assetsKey;
  }
  if (owner !== doc() || data !== doc().data || root !== rootName || revision !== registry.revision)
    throw new DOMException('Documento mudou', 'AbortError');
  const opts = layoutOptions(),
    options = {
      rootSize: opts.rootSize,
      retainStates: true,
      profile: opts.profile,
      states: new Map(scrollStates),
      overrides: values,
      topic: simulator.topic,
      interactions: { states: new Map(interactions.states), bindings: { ...interactions.bindings } },
      playback: { ...playback },
      includeHidden: opts.includeHidden,
      nodeOverrides: new Map(previewState.forDocument(doc())),
    };
  if (transient?.playback) options.playback = transient.playback;
  if (transient?.properties)
    options.nodeOverrides.set(transient.key, {
      ...options.nodeOverrides.get(transient.key),
      ...transient.properties,
    });
  const result = await preparationWorker.layout({
    document: preparationWorker.documents.indexOf(doc().data),
    root: rootName,
    width: Number($('width').value),
    height: Number($('height').value),
    globals: effectiveGlobals(),
    options,
    inventory: new Map(inventoryState.state(doc())),
    patches: transient?.patches,
    text: transient?.patches ? doc().text : undefined,
    dimensions: Object.fromEntries(
      [...assets.images]
        .filter(([, i]) => i?.naturalWidth)
        .map(([t, i]) => [t, [i.naturalWidth, i.naturalHeight]]),
    ),
  });
  if (owner !== doc() || data !== doc().data || root !== rootName || revision !== registry.revision)
    throw new DOMException('Documento mudou', 'AbortError');
  if (
    !workerFull &&
    result.scene.warnings.some(w =>
      ['Referência não resolvida: ', 'Animação não encontrada: '].some(
        prefix => w.startsWith(prefix) && registry.lookup(w.slice(prefix.length), owner.data),
      ),
    )
  ) {
    await preparationWorker.init(registry.documents, assets);
    workerFull = true;
    return workerLayout(values, transient);
  }
  performanceStats.workerLayouts = (performanceStats.workerLayouts || 0) + 1;
  preparation.timings.lastWorkerLayoutMs = result.elapsedMs;
  result.scene.interactionStates = interactions.states;
  return result.scene;
}
async function prepareCurrentScene() {
  for (const entry of layoutVariants.values())
    if (entry.data === doc().data && entry.key === sceneSignature(entry.scene)) {
      performanceStats.hits++;
      return entry.scene;
    }
  try {
    const scene = await workerLayout(structuredClone(simulator.values));
    scene.textureNames = [
      ...new Set(scene.items.map(n => n.value.texture).filter(t => typeof t === 'string')),
    ];
    const entry = {
      data: doc().data,
      key: sceneSignature(scene),
      geometryKey: geometrySignature(scene),
      scene,
    };
    layoutCache = entry;
    layoutVariants.set(entry.key, entry);
    preparation.worker = true;
    return scene;
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    preparation.worker = false;
    preparation.error = e.message;
    return currentLayout();
  }
}
function knownBranches(data, root, features) {
  let entries = scenarioDiscovery.get(data);
  if (!entries) {
    entries = new Map();
    scenarioDiscovery.set(data, entries);
  }
  const key = root + '|' + dependencyStamp();
  let result = entries.get(key);
  if (!result) {
    const symbols = new Set();
    result = { branches: detectScenarioBranches(data, root, registry, symbols), symbols };
    entries.set(key, result);
    while (entries.size > 12) entries.delete(entries.keys().next().value);
  }
  if (features) for (const symbol of result.symbols) features.add(symbol);
  return result.branches;
}
async function warmPreparation() {
  if (!settings.values.preload) return;
  const owner = doc(),
    data = owner.data,
    root = rootName,
    generation = ++preparation.generation,
    revision = registry.revision;
  preparation.phase = 'states';
  const current = () =>
    doc() === owner &&
    owner.data === data &&
    rootName === root &&
    preparation.generation === generation &&
    registry.revision === revision;
  const graph = preparedGraphs.get(data);
  if (!graph) return;
  const start = performance.now(),
    features = new Set(),
    branches = knownBranches(data, root, features),
    initial = structuredClone(simulator.values),
    extra = [];
  if (features.has('#needs_crafting_table'))
    for (const [mode, table] of [
      ['survival', false],
      ['survival', true],
      ['recipe', true],
      ['creative', false],
    ])
      extra.push({
        label: mode + (table ? ' 3×3' : ' 2×2'),
        values: { ...initial, ...inventoryBindings(mode, inventoryWorkbench.state().category, table, 0) },
      });
  if (features.has('#needs_crafting_table'))
    for (const category of ['construct', 'equipment', 'items', 'nature', 'search'])
      extra.push({
        label: 'Categoria ' + category,
        values: { ...initial, ...inventoryBindings('recipe', category, true, 0) },
      });
  extra.unshift({
    label: 'In Game · inicial',
    values: initial,
    playback: { ...playback, enabled: true, event: 'screen.enter', time: 0 },
  });
  const states = preparationStates(branches, initial, extra);
  preparation.states = states.map(row => ({ label: row.label, status: 'pending' }));
  preparation.pending = states.length + graph.textures.size;
  preparation.unpreparedStates = Math.max(0, 1 + extra.length + branches.length - states.length);
  preparationProgress();
  // Texture decoding is shared with normal rendering and bounded by Resources.trimImages.
  for (const texture of graph.textures) {
    if (!current()) return;
    await assets.load(texture);
    preparation.pending--;
    preparationProgress();
    if (preparation.pending % 8 === 0) await new Promise(r => setTimeout(r, 0));
  }
  for (let i = 0; i < states.length; i++) {
    await new Promise(r => setTimeout(r, 0));
    if (!current()) return;
    const state = states[i],
      row = preparation.states[i],
      key = sceneSignature(null, state.values);
    row.status = 'preparing';
    const before = performance.now();
    try {
      const scene = await workerLayout(state.values, { playback: state.playback });
      scene.textureNames = [
        ...new Set(scene.items.map(n => n.value.texture).filter(t => typeof t === 'string')),
      ];
      if (!current()) return;
      const key = sceneSignature(scene, state.values, state.playback || playback),
        total =
          [...layoutVariants.values()].reduce((sum, e) => sum + e.scene.items.length, 0) -
          (layoutVariants.get(key)?.scene.items.length || 0);
      if (total + scene.items.length > layoutVariants.maxNodes) {
        row.status = 'budget';
        row.controls = scene.items.length;
        row.elapsedMs = performance.now() - before;
        preparation.pending--;
        preparationProgress();
        continue;
      }
      layoutVariants.set(key, {
        data,
        key,
        geometryKey: geometrySignature(scene, state.values, state.playback || playback),
        scene,
      });
      Object.defineProperty(row, 'cacheKey', { value: key, configurable: true });
      row.status = scene.warnings.some(w => w.includes('Referência não resolvida')) ? 'partial' : 'ready';
      row.controls = scene.items.length;
      row.elapsedMs = performance.now() - before;
    } catch (e) {
      if (!current()) return;
      row.status = 'invalid';
      row.error = e.message;
    }
    preparation.pending--;
    preparationProgress();
  }
  if (current()) {
    preparation.pending = 0;
    preparation.phase = 'ready';
    for (const row of preparation.states)
      if (row.cacheKey && !layoutVariants.has(row.cacheKey)) row.status = 'evicted';
    preparationProgress();
    preparation.timings.warmMs = performance.now() - start;
    performanceStats.layoutVariants = layoutVariants.size;
  }
}
const resourceSync = new ResourceSync(assets, {
  document: path => documents.find(d => d.path === path),
  external: (path, reason, visible) => {
    preparation.external.push({ path, reason });
    preparation.external = preparation.external.slice(-40);
    if (visible) toast(reason);
  },
  stop: stopPreparation,
  changed: async ({ texts, structure }) => {
    imported = assets.documents;
    if (structure) {
      renderFiles();
      if ($('resource-dialog').open) refreshResources();
    }
    if (!texts) {
      // A new or deleted image changes what resolves, not the documents.
      renderDiagnostics(lastScene);
      return;
    }
    layoutCache = null;
    measuredUsage = null;
    inspectorGuard.external(() => {
      syncCode();
      render();
    });
    try {
      await prepareDependencies();
      void warmPreparation();
    } catch (e) {
      toast(e.message);
    }
  },
});
window.studio.onResourcesChanged?.(changes => {
  preparation.externalEvents = (preparation.externalEvents || 0) + changes.length;
  return (
    resourceSync
      .receive(changes)
      .catch(e => toast(readableError(e)))
      // Aba com alterações ou em conflito: o aviso do disco não espera a volta para a janela.
      .then(() => reviewDisk(changes.map(change => change.path)))
  );
});
async function reloadResources() {
  toast('Recarregando recursos…');
  // Images in use come first: going through every file of a large source takes seconds.
  assets.reloadImages();
  const { created, changed, deleted } = await window.studio.reloadResources();
  await resourceSync.rereadTexts();
  renderFiles();
  draw();
  toast(
    'Recursos recarregados. Novos: ' +
      created +
      ' · Alterados: ' +
      changed +
      ' · Removidos: ' +
      deleted +
      '.',
  );
}
function resourceRefresh() {
  if (preparingOpen) return;
  textureRevision++;
  if (!resourceFrame)
    resourceFrame = requestAnimationFrame(() => {
      resourceFrame = 0;
      draw();
      // A texture that fails or comes back changes the panel without any edit.
      if (doc().valid && textureIssueKey(textureIssues(doc(), lastScene, assets)) !== shownTextureIssues)
        renderDiagnostics(lastScene);
    });
}
assets.onImageChange(resourceRefresh);
// UX-23: ao abrir um arquivo e ao redimensionar a área da prévia, o desenho que não cabe é reduzido
// até caber, enquanto a pessoa não escolheu zoom, não moveu a prévia nem usou Ajustar. Quando volta
// a caber, o zoom volta ao de antes, sem nunca passar dele (D107). In Game e o modo Animação têm o
// próprio enquadramento (D100).
function framePreview() {
  const viewport = $('viewport'),
    width = Number($('width').value),
    height = Number($('height').value);
  if (zoomChosen || inGame || animationTools?.active || !doc() || !previewCamera.current) return;
  if (!(viewport.clientWidth > 48 && viewport.clientHeight > 48 && width > 0 && height > 0)) return;
  const room = Math.min((viewport.clientWidth - 48) / width, (viewport.clientHeight - 48) / height),
    current = Number($('zoom').value);
  // Zoom trocado por outro código depois do último enquadramento: o valor guardado já não vale, e o
  // zoom atual passa a ser o de antes (REV3-interface-2).
  if (zoomBeforeFrame !== null && !(Math.abs(current - framedZoom) < 0.001)) zoomBeforeFrame = null;
  const base = zoomBeforeFrame ?? current,
    target = Math.min(base, room);
  if (!(target > 0) || Math.abs(target - current) < 0.001) return;
  // A câmera precisa saber o tamanho atual da área antes de enquadrar. Sem isso, um enquadramento
  // feito antes do ResizeObserver (abrir e trocar para Dividido no mesmo quadro) era deslocado depois
  // pela diferença de largura, e o desenho ficava para fora da prévia (REV3-interface-2).
  previewCamera.sync(doc(), width, height, current, false);
  if (target >= base) {
    zoomBeforeFrame = null;
    const listed = [...$('zoom').options].some(o => o.value === String(base) && !o.dataset.cameraZoom);
    if (listed) $('zoom').value = String(base);
    else setCameraZoomOption(base);
    previewCamera.sync(doc(), width, height, base, false);
  } else {
    zoomBeforeFrame ??= current;
    setCameraZoomOption(previewCamera.fit(width, height, 24));
  }
  framedZoom = Number($('zoom').value);
  draw(lastScene);
}
function draw(result) {
  alignmentDialog?.refreshSelection?.();
  learningCenter?.notify();
  actionDebugger?.notify();
  if (preparingOpen) {
    preparedScene = result || currentLayout();
    return;
  }
  const drawStarted = performance.now(),
    externalLayoutMs = performanceStats.pendingLayoutMs || 0;
  inventoryTools?.updateRecipe();
  result ??= currentLayout();
  performanceStats.layoutMs = performanceStats.pendingLayoutMs || 0;
  performanceStats.pendingLayoutMs = 0;
  const paintStarted = performance.now();
  lastScene = result;
  reconcileSelection(result);
  updatePaintAnimations(result, registry, playback);
  const depthItems = sceneIndex(result).depth;
  for (const n of depthItems) {
    n.stateHidden =
      !!n.parent?.stateHidden ||
      !!(
        n.stateBranch &&
        n.stateBranch.name !==
          activeControl(n.stateBranch.owner.value, interactions.states.get(n.stateBranch.owner.key))
      );
    if (n.value.property_bag?.is_durability) {
      const item = inventoryState.get(
        doc(),
        n.collectionName || evaluate('$item_collection_name', n.vars),
        n.vars['#collection_index'] || 0,
      );
      n.progressDefaults ??= Object.fromEntries(
        Object.keys(durabilityBindings(null)).map(k => [k, n.vars[k]]),
      );
      Object.assign(n.vars, item ? durabilityBindings(item) : n.progressDefaults);
    }
    if (
      n.value.type === 'image' &&
      Array.isArray(n.raw.bindings) &&
      n.raw.bindings.some(b =>
        ['#empty_armor_image_visible', '#empty_offhand_image_visible'].includes(
          identifier(b.binding_name, n.vars),
        ),
      )
    ) {
      const item = inventoryState.get(
        doc(),
        n.collectionName || evaluate('$item_collection_name', n.vars),
        n.vars['#collection_index'] || 0,
      );
      n.stateHidden = n.stateHidden || !!item;
    }
    if (n.value.renderer === 'inventory_item_renderer')
      n.previewItem =
        inventoryState.get(
          doc(),
          n.collectionName || evaluate('$item_collection_name', n.vars),
          n.vars['#collection_index'] || 0,
        ) || auxItem(n.vars, assets);
  }
  assets.pinned = new Set(
    result.items
      .filter(n => !n.hidden && !n.stateHidden && n.alpha > 0)
      .flatMap(n =>
        [n.value.texture, ...(n.value.type === 'custom' ? preview.customTextures(n) : [])].filter(Boolean),
      ),
  );
  for (const n of depthItems)
    n.editorHidden = !!previewState.forDocument(doc()).get(n.key)?._editorHidden || !!n.parent?.editorHidden;
  const peeled = peeledLayerKeys(result.items, peeledLayers.get(doc()) || 0);
  for (const n of result.items) if (peeled.keys.has(n.key)) n.editorHidden = true;
  const projected = animationTools?.active
    ? animationTools.previewScene(result)
    : projectRuntimeAnimations(result, registry, playback, layoutOptions());
  if (projected !== result)
    performanceStats.animationProjections = (performanceStats.animationProjections || 0) + 1;
  lastScene = projected;
  preview.draw(projected, {
    width: Math.min(4096, Math.max(64, Number($('width').value) || 480)),
    height: Math.min(4096, Math.max(64, Number($('height').value) || 270)),
    zoom: Number($('zoom').value),
    grid: $('grid').checked,
    structureGuides: settings.values.structureGuides && !inGame,
    debug: $('debug').checked,
    clean: $('clean').checked,
    selected: selected ? keyOf(selected) : null,
    inspectMode,
    interactionStates: interactions.states,
    quality: $('preview-quality')?.value || 'auto',
    maxBackingPixels: 8388608,
    maxBackingSide: 8192,
  });
  previewCamera.sync(
    doc(),
    Number($('width').value),
    Number($('height').value),
    Number($('zoom').value),
    inGame,
  );
  if (doc() && !framedDocuments.has(doc())) {
    framedDocuments.add(doc());
    queueMicrotask(framePreview);
  }
  positionViewportResizeHandle();
  for (const texture of assets.pinned)
    if (
      !assets.images.has(texture) &&
      !['missing', 'error', 'unresolved'].includes(assets.imageStatus.get(texture)?.state)
    )
      assets.load(texture).catch(e => toast(e.message));
  if (traceKey) {
    const ctx = preview.canvas.getContext('2d');
    ctx.save();
    const scale = Number($('zoom').value) * devicePixelRatio;
    ctx.setTransform(...preview.coordinates().drawing);
    ctx.strokeStyle = '#ffcf55';
    ctx.lineWidth = 2 / Number($('zoom').value);
    for (const hit of traceParameter(result, traceKey))
      ctx.strokeRect(hit.item.x, hit.item.y, hit.item.w, hit.item.h);
    ctx.restore();
  }
  if (multiSelection.size > 1) {
    const ctx = preview.canvas.getContext('2d');
    ctx.save();
    ctx.setTransform(...preview.coordinates().drawing);
    ctx.strokeStyle = '#ffe46b';
    ctx.lineWidth = 2 / Number($('zoom').value);
    for (const n of result.items)
      if (multiSelection.has(n.key) && !n.editorHidden) ctx.strokeRect(n.x, n.y, n.w, n.h);
    ctx.restore();
  }
  inventoryTools?.draw();
  referenceTools?.draw();
  if ($('payload-context'))
    $('payload-context').textContent = payloadOrigins.get(doc())
      ? 'SIMULAÇÃO · ' + payloadOrigins.get(doc())
      : '';
  performanceStats.renderMs = performance.now() - paintStarted;
  performanceStats.frames++;
  performanceStats.controls = result.items.length;
  performanceStats.drawn = preview.drawn || 0;
  performanceStats.samples.push({
    layoutMs: performanceStats.layoutMs,
    frameMs: performance.now() - drawStarted + externalLayoutMs,
    controls: result.items.length,
    time: performance.now(),
  });
  if (performanceStats.samples.length > 120) performanceStats.samples.shift();
  const usage = currentUsage();
  document.querySelector('.canvas-label').textContent = usage
    ? 'PRÉVIA NO TAMANHO DE USO · ' + usage.size.join(' × ') + ' · ' + usage.namespace
    : 'PRÉVIA APROXIMADA · JSON UI';
  $('stats').textContent =
    result.items.filter(n => !n.hidden && !n.stateHidden && !n.editorHidden && n.alpha > 0).length +
    ' visíveis / ' +
    result.items.length +
    ' instanciados · ' +
    (doc().valid
      ? 'JSON válido'
      : documentProblem(doc()).limit
        ? 'Prévia pausada'
        : doc().data
          ? 'JSON inválido — última prévia válida'
          : 'JSON inválido — sem prévia');
  refreshPreviewMessage(result);
  inputPreview?.update(projected);
  workspaceChrome?.refreshContext(result);
}
function refreshPreviewMessage(scene) {
  const invalid = !doc().valid,
    message = invalid
      ? previewNotice(doc(), translated)
      : previewMessage(scene, Number($('width').value), Number($('height').value));
  $('preview-message').textContent = message;
  $('preview-message').hidden = !message;
  $('preview-message').classList.toggle('preview-stale', invalid);
}
// O que a aba ativa enxerga: ela mesma, as abas do mesmo pack, as sem pack e o que está indexado.
function refreshRegistry() {
  registry.set(registryDocuments());
}
// O índice guarda o arquivo como estava no disco. Quando a aba dele entra no registro, vale a
// aba: uma chave tirada ali, ou desfeita, não pode continuar valendo pela cópia antiga. Aba que
// fica de fora, como a referência aberta por outro projeto, não tira nada do índice.
function registryDocuments() {
  const effectivePaths = new Set(assets.files.map(f => f.path)),
    project = doc().contextProject ?? assets.project ?? null,
    tabs = [
      doc(),
      ...documents
        .filter(
          d =>
            d !== doc() &&
            ((!d.path && !d.contextProject) ||
              effectivePaths.has(d.path) ||
              (d.contextProject !== undefined && d.contextProject === project)),
        )
        .sort(
          (a, b) =>
            Number(!!doc().formBundle && b.formBundle === doc().formBundle) -
            Number(!!doc().formBundle && a.formBundle === doc().formBundle),
        ),
    ].filter(d => d?.data && !/_(?:global_variables|ui_defs)\.json$/i.test(d.name)),
    open = new Set(tabs.filter(d => d.path && d.valid).map(d => d.path));
  return tabs
    .map(d => d.data)
    .concat(imported.filter(data => !open.has(assets.documentSources.get(data)?.path)));
}
function refreshTypedPreview() {
  if (editor.composing) {
    clearTimeout(codeRenderTimer);
    codeRenderTimer = setTimeout(refreshTypedPreview, 100);
    return;
  }
  for (const d of documents) attachNamespace(d.data, assets.contextNamespaces?.get(d.path));
  refreshRegistry();
  nudgeController?.invalidate({ redraw: false });
  appState.referenceBook?.invalidateSources();
  if (doc()?.data) {
    refreshRootChoices();
    initializePayload();
    draw();
  }
  renderTree();
  renderInspector();
  renderDiagnostics(lastScene);
  if (simulator && !$('simulation').hidden) {
    const nodes = lastScene.items.filter(n =>
      multiSelection.size ? multiSelection.has(n.key) : n.key === (editSelection?.key || keyOf(selected)),
    );
    if (nodes.length) simulator.selectedSymbols = selectedSimulationSymbols(nodes, lastScene.items);
    simulator.refreshComputed(true);
  }
  refreshStatus({ typed: true });
}
// O rascunho chegou ao disco: a barra acompanha, sem tomar o lugar de outra mensagem.
function refreshWorkStatus() {
  const shown = $('status').textContent;
  if (shown === workStatus || shown === interfaceLanguage?.t(workStatus)) refreshStatus();
}
function refreshStatus({ typed = false } = {}) {
  if (!doc()) return;
  const source = editDoc(),
    draftFailed = recoveryWriter.state.phase === 'failed',
    invalid = source.valid ? '' : statusNotice(source, translated);
  // A file outside UTF-8 and UTF-16 often does not parse either: the status says both, lock first.
  const conflict = doc().dirty && doc().externalConflict && !draftFailed,
    unsaved = currentUnsavedWork().any;
  statusLine.show(
    !doc().lossless
      ? [translated(textLock.status), invalid].filter(Boolean).join(' · ')
      : invalid ||
          (doc().readOnly && !draftFailed
            ? 'Referência protegida · salvar cria uma cópia'
            : conflict
              ? diskConflictText.status
              : unsaved
                ? (workStatus = unsavedStatus(recoveryWriter.state, typed))
                : 'Pronto · arquivos locais'),
    invalid
      ? 'error'
      : !doc().lossless || conflict || (unsaved && draftFailed)
        ? 'warning'
        : unsaved || doc().readOnly
          ? 'info'
          : 'ok',
  );
}
const payloadInitialized = new WeakSet(),
  payloadOrigins = new WeakMap();
function contextualPayloads() {
  if (!doc().data) return [];
  return componentPayloads(doc().data, rootName, registry, addonScenarios(assets.documents), data =>
    assets.documentSources.get(data),
  );
}
function initializePayload() {
  if (!simulator || !doc().valid) return;
  if (payloadInitialized.has(doc())) return;
  payloadInitialized.add(doc());
  if (Object.keys(simulator.values).length) return;
  const choices = contextualPayloads();
  if (choices.length === 1) {
    simulator.applyValues(choices[0].values, { scenario: true });
    payloadOrigins.set(doc(), choices[0].name);
  }
}
// Um arquivo pode ter centenas de milhares de definições: espalhar a lista em argumentos estoura a pilha.
function refreshRootChoices() {
  const roots = rootCandidates(doc().data, registry),
    select = $('root');
  if (!roots.some(n => n.name === rootName)) rootName = chooseRoot(doc().data, doc().name, registry);
  $('namespace').textContent = doc().data?.namespace || 'sem namespace';
  if (select.options.length !== roots.length || roots.some((n, i) => select.options[i].value !== n.name)) {
    const options = document.createDocumentFragment();
    for (const n of roots) options.append(new Option(n.name, n.name));
    select.replaceChildren(options);
  }
  select.value = rootName;
}
function render() {
  const specialDocument = /_(?:global_variables|ui_defs)\.json$/i.test(doc().name),
    documentChanged = render.workspaceDocument !== doc();
  if (documentChanged) {
    variableStudio?.close();
    if (animationTools?.active) animationTools.close();
    playbackDocuments.setDocument(doc());
    if (inGame && !playback.eventClocks) beginAnimationEventSession(playback);
    syncPlaybackControls();
    render.workspaceDocument = doc();
  }
  $('viewport').hidden = specialDocument;
  for (const id of ['animation-editor', 'animations-tab']) if ($(id)) $(id).disabled = specialDocument;
  if (specialDocument && documentChanged) variableStudio?.open(doc().name.endsWith('_ui_defs.json') ? 3 : 0);

  clearTimeout(codeRenderTimer);
  simulator?.setDocument(doc());
  interactions.setDocument(doc());
  syncUnsavedWork();
  for (const d of documents) attachNamespace(d.data, assets.contextNamespaces?.get(d.path));
  refreshRegistry();
  nudgeController?.invalidate({ redraw: false });
  appState.referenceBook?.invalidateSources();
  renderTabs();
  drawControls?.sync();
  refreshRootChoices();
  initializePayload();
  if (selected && !editSelection && !get(doc().data, selected)) selected = null;
  if (preparingOpen) {
    renderTree();
    return;
  }
  const result = currentLayout();
  draw(result);
  if ($('payload-context'))
    $('payload-context').textContent = payloadOrigins.get(doc())
      ? 'SIMULAÇÃO · ' + payloadOrigins.get(doc())
      : '';
  renderTree();
  renderInspector();
  if (selected) followSelection(false);
  else editor.dispatch({ effects: selectionEffect.of([]) });
  renderDiagnostics(result);
  refreshStatus();
  revealOpenedProblem();
  if (simulator && !$('simulation').hidden) simulator.refresh();
}
function positionViewportResizeHandle() {
  if (!viewportResizeHandle || inGame) return;
  const canvas = $('canvas').getBoundingClientRect(),
    view = $('viewport').getBoundingClientRect();
  // Os botões ficam do lado de fora da borda, além do alcance das alças de seleção (7 px), para
  // não cobrir as alças de um controle que encosta na borda da tela.
  const gap = 8;
  for (const handle of viewportHandles) {
    const axis = handle.dataset.axis;
    handle.style.left =
      canvas.left - view.left + (axis === 'height' ? canvas.width / 2 - 9 : canvas.width + gap) + 'px';
    handle.style.top =
      canvas.top - view.top + (axis === 'width' ? canvas.height / 2 - 9 : canvas.height + gap) + 'px';
  }
}

// O que há de errado no pack aberto fora das abas: vale para qualquer aba ativa. Aba corrigida e ainda
// não salva já não conta, porque a exportação sai pelo texto dela.
function packIssues() {
  const inner = assets.sources.get(assets.project)?.warnings || [];
  return [
    ...assets.invalidFiles
      .filter(row => !documents.some(d => d.path === row.path && d.valid))
      .map(({ path, relative, offset, message }) => ({
        message,
        severity: 'error',
        path: [],
        offset,
        file: path,
        relative,
      })),
    ...(inner.length
      ? [
          {
            message:
              'Arquivos internos que não abriram ficaram no pack como arquivos comuns: ' + inner.join(', '),
            severity: 'warning',
            path: [],
            offset: 0,
          },
        ]
      : []),
  ];
}
async function openPackIssue(issue) {
  await prepareOpen(async () => addDocument(await window.studio.read(issue.file)));
  navigateProblem(doc(), issue);
}
// Lista curta para o aviso rápido. A lista inteira fica nos Diagnósticos.
function invalidFilesNotice() {
  // manifest.json quebrado já é citado no aviso do pack.
  const names = assets.invalidFiles
      .map(row => row.relative)
      .filter(relative => relative.toLowerCase() !== 'manifest.json'),
    extra = names.length - 3;
  return names.length
    ? ' Arquivos com JSON inválido ficaram de fora: ' +
        names.slice(0, 3).join(', ') +
        (extra > 0 ? ' e mais ' + extra : '') +
        '.'
    : '';
}
const textureIssueKey = issues => issues.map(issue => issue.message).join('\n');
let shownTextureIssues = '';
function renderDiagnostics(result) {
  const issues = diagnosticCache.get(doc(), registry, assets),
    reported = new Set(issues.map(issue => issue.message)),
    loadIssues = doc().valid ? textureIssues(doc(), result, assets) : [];
  shownTextureIssues = textureIssueKey(loadIssues);
  const runtimeIssues = result.warnings.map(message => ({
    message,
    severity: 'warning',
    path: [],
    offset: 0,
  }));
  if (doc().valid)
    runtimeIssues.unshift({
      message:
        'Prévia estática com LANG, herança, variáveis, nine-slice e recortes. Fontes, animações e bindings do jogo podem diferir.',
      severity: 'info',
      path: [],
      offset: 0,
    });
  if (!doc().lossless)
    runtimeIssues.unshift({ message: textLock.detail, severity: 'warning', path: [], offset: 0 });
  const audit = exportAudits.get(doc()),
    all = [
      ...(audit?.text === doc().text ? audit.issues : []),
      // Before the text analysis: the list stops at 150 rows, and these are few and matter more.
      ...loadIssues.filter(issue => !reported.has(issue.message)),
      ...issues,
      ...packIssues(),
      ...runtimeIssues,
    ];
  const counts = { error: 0, warning: 0, info: 0 };
  for (const issue of all) counts[issue.severity]++;
  if ($('problem-count'))
    $('problem-count').textContent = '● ' + counts.error + '  △ ' + counts.warning + '  · ' + counts.info;
  $('diagnostic-title').textContent =
    'DIAGNÓSTICOS · ' + all.length + (all.length > 150 ? ' (primeiros 150)' : '');
  $('issues').replaceChildren(
    ...all.slice(0, 150).map(issue =>
      button(
        (issue.severity === 'error' ? '● ' : issue.severity === 'warning' ? '△ ' : '· ') +
          (issue.line ? `${issue.line}:${issue.column}  ` : '') +
          issue.message,
        () => {
          if (issue.file) return openPackIssue(issue);
          if (issue.path?.length) selected = issue.path;
          setMode('split');
          const pos = Math.min(issue.offset || 0, editor.state.doc.length);
          editor.dispatch({ selection: { anchor: pos }, effects: codeScrollIntoView(pos, { y: 'center' }) });
          editor.focus();
          renderTree();
          renderInspector();
          draw();
        },
        'issue ' + issue.severity,
      ),
    ),
  );
  if (!doc().valid) refreshPreviewMessage(result);
}
function setMode(next) {
  mode = next;
  editor.setVisible(next !== 'visual');
  $('views').className = 'views ' + next;
  for (const id of ['visual', 'split', 'code']) $(id).classList.toggle('active', id === next);
  editor.requestMeasure();
  drawControls?.sync();
  if (workspace) {
    if (!workspace.state.maximized && workspace.state.view !== next) {
      workspace.state.view = next;
      workspace.persist();
    }
    workspace.position();
  }
}
function undo() {
  nudgeController?.flush();
  if (variableHistory.enabled && lastEditedContext === doc() && variableHistory.undo()) {
    variableHistory.applying = true;
    try {
      changed();
    } finally {
      variableHistory.applying = false;
    }
    variableStudio?.refresh();
    return;
  }
  historyDocument('undoStack').undo();
  changed();
}
// O alvo do desfazer é o documento da última edição, que pode não ser a aba ativa nem o
// arquivo mostrado no código: uma edição herdada grava no pack com a referência aberta.
function historyDocument(stack) {
  const edited = lastEditedContext === doc() && lastEditedDocument;
  if (editor.hasFocus && editDoc()[stack].length) return editDoc();
  if (edited) return edited;
  return ['definition', 'template'].includes(editSelection?.mode) || editor.hasFocus ? editDoc() : doc();
}
function redo() {
  nudgeController?.flush();
  if (variableHistory.enabled && lastEditedContext === doc() && variableHistory.redo()) {
    variableHistory.applying = true;
    try {
      changed();
    } finally {
      variableHistory.applying = false;
    }
    variableStudio?.refresh();
    return;
  }
  historyDocument('redoStack').redo();
  changed();
}
// A definition being edited is saved in its own file, not in the tab that shows it.
function saveTarget() {
  return ['definition', 'template'].includes(editSelection?.mode) ? editDoc() : doc();
}
function refreshSaveCommands() {
  const command = $('save-original'),
    target = saveTarget();
  if (!command || !target) return;
  const reason = !target.readOnly ? '' : target.lossless ? protectedOriginal : textLock.edit;
  command.disabled = !!target.readOnly;
  if (command.title !== reason) command.title = reason;
}
async function save(copy = false, target, original = false) {
  if (!confirmPendingEdits()) return false;
  target ??= saveTarget();
  // A browser page has no file of its own: saving there is the download, changes or not.
  if (
    window.studio.platform !== 'browser' &&
    !copy &&
    !original &&
    target.path &&
    !target.readOnly &&
    !target.dirty &&
    !(await diskDisagrees(target))
  ) {
    forgetRecovered(target);
    renderTabs();
    toast('Nada para salvar: este arquivo não tem alterações.');
    return true;
  }
  return saves
    .run(target, { text: target.text, copy, original }, () => writeDocument(copy, target, original))
    .catch(error => {
      holdSaveFailure(target, error, () => save(copy, target, original));
      throw error;
    });
}
// A tab with no changes has nothing to save only while the file holds its text. If the file was
// deleted, the tab may be the last copy left, and the person has to hear about it.
async function diskDisagrees(target) {
  const [disk] = await window.studio.diskState([target.path]);
  return !!disk && !disk.error && diskChanged(target, disk);
}
// The person answered for this draft: from here on the tab is a file like any other.
function forgetRecovered(target) {
  target.recovered = false;
  target.recoveredPath = null;
}
// The tab moves to the new file. A browser page can only download, so there it is a copy.
async function saveDocumentAs(target) {
  if (!confirmPendingEdits()) return false;
  target ??= saveTarget();
  if (window.studio.platform === 'browser') return save(true, target);
  return saves
    .run(target, { text: target.text, mode: 'as' }, () => writeDocument(false, target, false, true))
    .catch(error => {
      holdSaveFailure(target, error, () => saveDocumentAs(target));
      throw error;
    });
}
// A save that failed stays on screen until this file is saved, with what can be done next.
function holdSaveFailure(target, error, retry) {
  heldFailures.add(error);
  logBug(error);
  toastArea.hold({
    key: target,
    message: plainFailure(error),
    actions: [
      { label: 'Tentar de novo', run: retry },
      { label: 'Salvar como…', run: () => saveDocumentAs(target) },
    ],
  });
}
async function writeDocument(copy, target, original, saveAs = false) {
  const newFile = !target.path,
    audit = auditExport(target) || [];
  if (
    copy &&
    !(await compatibilitySummary(
      [...(!target.valid ? diagnosticCache.get(target, registry, assets) : []), ...audit].map(issue => ({
        ...issue,
        file: target.name,
      })),
    ))
  )
    return false;
  let result = await window.studio.save({
    file: target.path,
    text: target.text,
    copy,
    saveAs,
    original,
    expected: target.saved,
    hint: target.recoveredPath ?? target.name,
    project: target.contextProject,
    openElsewhere: documents.filter(d => d !== target && d.path).map(d => d.path),
  });
  if (result?.conflict) result = await resolveDiskConflict(diskConflictHost(target), result);
  return finishWrite(target, result, { copy, newFile, audit });
}
async function finishWrite(target, result, { copy = false, newFile = false, audit = [] } = {}) {
  const moved = !copy && !!result && result.path !== target.path;
  // A copy over the document's own file wrote what the tab has: the tab is saved.
  if (result && (!copy || result.path === target.path)) {
    target.path = result.path;
    target.name = result.name;
    target.saved = result.text;
    target.readOnly = false;
    target.lossless = true;
    target.training = false;
    forgetRecovered(target);
    clearDiskChange(target);
    toastArea.release(target);
    await documentHistory.flush(target);
    void watchOpenDocuments();
  }
  if (result) await indexSavedFile(result.path, target.valid, copy ? null : target);
  if (result && !copy && newFile && target.data?.namespace && assets.project) {
    variableStudio?.open(3);
    variableStudio?.message('Arquivo UI novo: confira o registro no catálogo do projeto antes de exportar.');
  }
  if (result && !copy && target === editDoc()) syncCode();
  if (result && target === doc()) void recentSnapshots.capture(result.path).catch(() => {});
  if (result) {
    const invalid = copy ? '' : savedInvalidNotice(target, translated);
    toast(
      (result.exported
        ? 'Download gerado: ' + result.name + ' · o arquivo original foi preservado'
        : result.backupFailed
          ? backupWarning + ' · ' + result.path
          : 'Salvo em ' + result.path) +
        (audit.length ? ' · ' + audit.length + ' avisos de consistência nos diagnósticos.' : '') +
        (invalid ? ' · ' + invalid : ''),
    );
    render();
    await recoveryWriter.flush();
    // A copy may have landed on the file of another tab.
    if (copy) void reviewDisk([result.path]);
    // The watcher still knows the old path, and this is the file to follow from now on. A tab
    // being opened gets there by itself, and starting over here would cancel that preparation.
    if (moved && target === doc() && !preparingOpen)
      void prepareDependencies()
        .then(() => warmPreparation())
        .catch(error => console.error(error));
  }
  return !!result;
}
// The tab keeps its text and what it is based on: only the person decides what happens next.
function flagDiskChange(target, disk) {
  if (noteDiskChange(target, disk) && target !== doc()) toast(diskConflictText.title + ' · ' + target.name);
  if (target === doc() && target.dirty) statusLine.show(diskConflictText.status, 'warning');
  renderTabs();
}
// What the disk has now against what each tab with something to lose is based on.
async function reviewDisk(paths) {
  const targets = documents.filter(
    d => d.path && (d.dirty || d.externalConflict) && !saves.saving(d) && (!paths || paths.includes(d.path)),
  );
  if (!targets.length) return;
  const known = new Map(targets.map(target => [target, target.saved]));
  let rows;
  try {
    rows = await window.studio.diskState(targets.map(target => target.path));
  } catch (error) {
    console.error(error);
    return;
  }
  for (const target of targets) {
    const disk = rows.find(row => row.path === target.path);
    // A save that answered meanwhile knows more than this read does.
    if (!disk || disk.error || saves.saving(target) || target.saved !== known.get(target)) continue;
    if (diskChanged(target, disk)) flagDiskChange(target, disk);
    else if (target.externalConflict) {
      clearDiskChange(target);
      render();
    }
  }
}
// What the warning bar does: same choices and same line as a save.
function settleDiskChange(target, options) {
  return saves.run(target, { text: target.text, mode: options.choice || 'compare' }, async () => {
    const disk = await readDisk(target);
    if (!diskChanged(target, disk)) {
      clearDiskChange(target);
      render();
      return false;
    }
    const host = diskConflictHost(target, { compare: options.compare });
    return finishWrite(target, await resolveDiskConflict(host, { conflict: true, ...disk }, options));
  });
}
async function readDisk(target) {
  const [disk] = await window.studio.diskState([target.path]);
  if (!disk || disk.error) throw Error(disk?.error || 'Arquivo não autorizado.');
  return disk;
}
function reloadFromDisk(target, disk) {
  target.fileChanged(disk);
  target.prepared = assets.preparedFile(disk.path, disk.text);
  target.setText(disk.text, { fromDisk: true });
  target.saved = disk.text;
  forgetRecovered(target);
  clearDiskChange(target);
  toastArea.release(target);
  // The control being edited may not exist in the version that came back.
  if (editSelection?.document === target) editSelection = null;
  const { path, text, lossless, readOnly } = disk;
  assets.updateTexts([{ path, text, lossless, readOnly }]);
  imported = assets.documents;
  layoutCache = null;
  measuredUsage = null;
  syncCode();
  render();
  recover();
  toast(diskConflictText.reloaded);
}
function diskConflictHost(target, { compare = false, ...overrides } = {}) {
  return {
    ask: state => {
      if (documents.includes(target)) flagDiskChange(target, state);
      return diskConflictDialog({
        ...state,
        name: target.name,
        path: target.path,
        local: target.text,
        compare,
      });
    },
    read: () => readDisk(target),
    reload: disk => reloadFromDisk(target, disk),
    exportCopy: () => writeDocument(true, target, false),
    overwrite: expected => window.studio.save({ file: target.path, text: target.text, expected }),
    ...overrides,
  };
}
// Salvar todos e Salvar e fechar: cada item do trabalho não salvo, na mesma ordem.
async function saveUnsavedWork({ stopOnCancel = false } = {}) {
  if (!confirmPendingEdits()) return false;
  textureEditor.finishGesture();
  const work = currentUnsavedWork();
  let complete = true;
  for (const step of [
    ...work.documents.map(target => () => save(false, target)),
    ...work.languages.map(language => () => localization.save(language)),
    ...work.textures.map(draft => () => textureEditor.saveProject(draft)),
  ]) {
    if (await step()) continue;
    complete = false;
    if (stopOnCancel) break;
  }
  // A spritesheet pendente não tem como ser salva: Salvar e fechar não fecha sem ela (ANIM-37).
  if (work.animation) {
    complete = false;
    toast(
      'A configuração da spritesheet ainda não foi aplicada. Corrija os campos no modo Animação ou saia dele para descartá-la.',
    );
  }
  const broken = work.documents.filter(target => savedInvalidNotice(target));
  if (complete && broken.length > 1)
    toast('Salvo, mas com JSON inválido: ' + broken.map(target => target.name).join(', '));
  return complete;
}
// O índice pode estar atrás do disco: arquivo novo, corrigido e fechado, ou criado fora do aplicativo.
async function refreshProjectIndex() {
  const refreshed = await inIndexOrder(async () => {
    const folder = await window.studio.reindexProject?.(assets.project);
    if (folder) await indexNow(folder);
    return !!folder;
  });
  if (refreshed && doc()?.valid) render();
}
// Troca o que está indexado e o que depende disso. Quem chama decide como desenhar.
const indexFolder = folder => inIndexOrder(() => indexNow(folder));
async function indexNow(folder) {
  await assets.open(folder);
  if (editableRole(folder.role || 'project')) projectLabels.set(folder.id || folder.root, folder.label);
  imported = assets.documents;
  layoutCache = null;
  measuredUsage = null;
  renderFiles();
  refreshResources();
}
function clearAssetPreview() {
  assetPreviewGeneration++;
  assetPreview = null;
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.textContent = 'Clique em uma textura no explorador.';
  $('asset-preview').replaceChildren(hint);
}
// Arquivo novo dentro do pack precisa aparecer no Explorador e na auditoria de exportação, e o que entra
// ou sai da lista de JSON inválido muda o aviso. Se a leitura falhar, o arquivo já foi salvo: a exportação
// tenta de novo e mostra o erro.
async function indexSavedFile(file, valid, target) {
  const project = assets.sources.get(assets.project),
    root = project?.root?.replaceAll('\\', '/').toLowerCase(),
    unchanged =
      project?.files.some(row => row.path === file) &&
      valid &&
      !assets.invalidFiles.some(row => row.path === file);
  if (
    !root ||
    !file
      .replaceAll('\\', '/')
      .toLowerCase()
      .startsWith(root + '/')
  )
    return;
  // Documento salvo dentro do pack passa a ser dele, mesmo que tenha nascido sem pack.
  if (target) target.contextProject = assets.project;
  if (!unchanged) await refreshProjectIndex().catch(error => console.error(error));
}
// A aba em foco não fica com o projeto de outra. Vai para uma aba do projeto aberto, depois para a
// primeira UI dele e, sem nada disso, para uma aba sem pack ou um documento novo.
async function followOpenedProject() {
  if (!projectPending(doc())) return;
  const own = documents.findIndex(d => d.contextProject === assets.project),
    free = documents.findIndex(d => !d.contextProject),
    first = firstUiFile(assets.sources.get(assets.project));
  if (own >= 0) await activateDocument(own);
  else if (first) addDocument(await window.studio.read(first.path));
  else if (free >= 0) await activateDocument(free);
  else addDocument({ text: JSON.stringify({ namespace: 'minha_ui', main: templates.panel }, null, 2) });
}
// Só o que é da pasta aberta conta: somar a base vanilla diria que uma pasta vazia tem 200 documentos.
function openedFolderNotice(folder) {
  const source = assets.sources.get(folder.id || folder.root) ?? folder;
  return (
    (editableRole(folder.role || 'project')
      ? packStatus(source, assets.invalidFiles).message
      : (folder.openAsProject ? 'Base vanilla aberta só para consulta: ' : 'Recursos adicionados: ') +
        (source.label || source.root) +
        ' · ' +
        fileCount(source.files.length) +
        '.') + invalidFilesNotice()
  );
}
async function openFolder(folder, { follow = true } = {}) {
  if (!folder) return;
  // Sem nenhum arquivo de pack não há projeto para abrir, e o que estava aberto continua.
  if (editableRole(folder.role || 'project') && !folder.files.length) {
    toast(packStatus(folder).message);
    return;
  }
  $('status').textContent = 'Indexando UI, texturas e idiomas…';
  await indexFolder(folder);
  clearAssetPreview();
  workspaceHome?.close();
  if (follow) await followOpenedProject();
  render();
  toast(openedFolderNotice(folder));
}
// Outside #files, whose names are not translated, and it stays visible with the folders closed.
const linkNotice = document.createElement('button');
linkNotice.id = 'explorer-links';
linkNotice.hidden = true;
$('files').before(linkNotice);
function renderFiles() {
  if (!addonExplorer) addonExplorer = new AddonExplorer();
  addonExplorer.render();
  const links = unreadLinks(assets.sources.values());
  linkNotice.hidden = !links.length;
  linkNotice.textContent =
    'Links não lidos: ' +
    links
      .slice(0, 3)
      .map(link => link.relative)
      .join(', ') +
    (links.length > 3 ? ' e mais ' + (links.length - 3) : '') +
    '. Veja em Recursos.';
  return;
}
class AddonExplorer {
  constructor() {
    this.root = $('files');
    this.openFolders = new Set(['', 'ui', 'animations']);
    this.filter = $('file-search');
  }
  render() {
    const project = assets.sources.get(assets.project),
      sources = project
        ? [project]
        : [...assets.sources.values()].filter(source => source.role !== 'vanilla');
    const files = sources
      .flatMap(source => (source.files || []).map(file => ({ ...file, explorerSource: source })))
      .filter(file => file.relative);
    $('filecount').textContent = project
      ? files.length + ' arquivos'
      : files.length
        ? files.length + ' arquivos'
        : 'Sem addon aberto';
    const query = this.filter.value.trim().toLocaleLowerCase(),
      root = document.createDocumentFragment();
    if (!files.length) {
      const hint = document.createElement('p');
      hint.className = 'hint';
      // #files fica fora da tradução automática (nomes de arquivo): a frase é traduzida aqui (UX-26).
      hint.textContent = translated('Abra a pasta de um addon ou Resource Pack para navegar pelos arquivos.');
      root.append(hint);
      this.root.replaceChildren(root);
      return;
    }
    const groups = new Map();
    for (const file of files) {
      const parts = file.relative.replaceAll('\\', '/').split('/').filter(Boolean);
      let children = groups,
        path = '';
      for (let i = 0; i < parts.length; i++) {
        const name = parts[i],
          isFile = i === parts.length - 1,
          key = path ? path + '/' + name : name;
        let entry = children.get(name);
        if (!entry) {
          entry = { name, path: key, children: new Map(), file: null };
          children.set(name, entry);
        }
        if (isFile) entry.file = file;
        else children = entry.children;
        path = key;
      }
    }
    const matches = entry => {
      if (!query) return true;
      if (entry.file && entry.file.relative.toLocaleLowerCase().includes(query)) return true;
      return [...entry.children.values()].some(matches);
    };
    const icon = file => {
      if (!file) return '▸';
      if (file.image) return '▧';
      const ext = file.relative.split('.').at(-1)?.toLowerCase();
      return ext === 'json' || ext === 'jsonc' ? '{}' : ext === 'lang' ? '文' : ext === 'mcmeta' ? '◈' : '·';
    };
    const invalid = new Map(assets.invalidFiles.map(row => [row.path, row])),
      broken = entry =>
        entry.file ? invalid.has(entry.file.path) : [...entry.children.values()].some(broken);
    const draw = (entries, parent, depth = 0) => {
      for (const entry of [...entries.values()].sort(
        (a, b) =>
          Number(!!a.file) - Number(!!b.file) ||
          a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
      )) {
        if (!matches(entry)) continue;
        const isFile = !!entry.file,
          row = document.createElement('button');
        row.type = 'button';
        row.className =
          'addon-file-row' + (isFile ? ' is-file' : ' is-folder') + (broken(entry) ? ' has-error' : '');
        row.style.setProperty('--tree-depth', depth);
        row.title = invalid.get(entry.file?.path)?.message || entry.file?.relative || entry.path;
        row.setAttribute('aria-label', isFile ? entry.file.relative : entry.name);
        if (!isFile) {
          const expanded = query ? true : this.openFolders.has(entry.path);
          row.setAttribute('aria-expanded', String(expanded));
          row.append(document.createTextNode((expanded ? '▾' : '▸') + ' '));
          const glyph = document.createElement('span');
          glyph.className = 'addon-file-glyph folder';
          glyph.textContent = '▰';
          row.append(glyph, document.createTextNode(' ' + entry.name));
          row.onclick = () => {
            if (this.openFolders.has(entry.path)) this.openFolders.delete(entry.path);
            else this.openFolders.add(entry.path);
            this.render();
          };
          parent.append(row);
          if (expanded) draw(entry.children, parent, depth + 1);
          continue;
        }
        row.dataset.editorPath = entry.file.path;
        row.append(document.createTextNode('  '));
        const glyph = document.createElement('span');
        glyph.className = 'addon-file-glyph' + (entry.file.image ? ' image' : '');
        glyph.textContent = icon(entry.file);
        row.append(glyph, document.createTextNode(' ' + entry.name));
        row.onclick = safe(async () => {
          const file = entry.file;
          if (file.image) await showAsset(file);
          else if (/\.lang$/i.test(file.path))
            await localization.openFile({
              ...file,
              locale: file.relative
                .split('/')
                .at(-1)
                .replace(/\.lang$/i, ''),
            });
          else await prepareOpen(async () => addDocument(await window.studio.read(file.path)));
        });
        if (entry.file.image)
          row.ondblclick = safe(() => textureEditor.open({ reference: assets.fileReference(entry.file) }));
        parent.append(row);
      }
    };
    const heading = document.createElement('div');
    heading.className = 'addon-source-heading';
    heading.textContent = project
      ? project.label || project.root?.split(/[\\/]/).filter(Boolean).at(-1) || 'Addon aberto'
      : sources.length === 1
        ? sources[0].label || 'Resource Pack'
        : 'Recursos disponíveis';
    root.append(heading);
    // O aviso rápido some. Pasta que não é pack continua dizendo isso enquanto estiver aberta.
    const status = project && packStatus(project, assets.invalidFiles);
    if (status?.kind === 'warning') {
      const note = document.createElement('p');
      note.className = 'hint addon-source-note';
      note.textContent = interfaceLanguage?.t(status.message) ?? status.message;
      root.append(note);
    }
    draw(groups, root);
    this.root.replaceChildren(root);
  }
}
function openSourceControl() {
  const changed = documents.map((document, index) => ({ document, index })).filter(row => row.document.dirty);
  const dialog = document.createElement('dialog');
  dialog.className = 'symbol-browser';
  dialog.setAttribute('aria-label', 'Arquivos abertos e alterações');
  const title = document.createElement('h2');
  title.textContent = 'Arquivos abertos e alterações';
  const note = document.createElement('p');
  note.textContent = changed.length
    ? changed.length + ' arquivo(s) com alterações não salvas.'
    : 'Nenhum arquivo aberto tem alterações pendentes.';
  dialog.append(title, note);
  for (const row of changed)
    dialog.append(
      button((row.document.name || 'Sem nome') + ' · Abrir', () => {
        dialog.close();
        dialog.remove();
        return prepareOpen(() => activateDocument(documents.indexOf(row.document)));
      }),
    );
  dialog.append(
    button('Fechar', () => {
      dialog.close();
      dialog.remove();
    }),
  );
  document.body.append(dialog);
  dialog.showModal();
}
document.addEventListener('studio-activity', event => {
  switch (event.detail) {
    case 'home':
      workspaceHome?.open();
      break;
    case 'run':
      learningCenter?.open();
      break;
    case 'changes':
      openSourceControl();
      break;
    case 'extensions':
      vanillaLibraryPanel?.open();
      break;
  }
});
let assetPreviewGeneration = 0,
  assetPreview = null;
const assetNote = file => {
  const texture = file.relative.replace(/\.[^.]+$/, ''),
    meta = assets.textureMetadata(texture);
  return (
    file.relative +
    ' · arraste na imagem para definir UV' +
    (meta.nineslice_size !== undefined
      ? ' · Nine-slice: ' +
        JSON.stringify(meta.nineslice_size) +
        ' · base: ' +
        JSON.stringify(meta.base_size || 'imagem')
      : '') +
    (assets.brokenSidecars.has(texture) ? ' · Metadados com erro de JSON, ignorados' : '')
  );
};
// The panel keeps following the file, so it recovers by itself when the file is fixed.
function showAssetFailure(file, error) {
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.textContent = imageFailure(error, { name: file.relative, file: file.path });
  $('asset-preview').replaceChildren(hint);
  assetPreview = { file, failed: true };
}
// The preview is a read of one file, so it follows that file by itself.
assets.onFileChange(changes => {
  const shown = assetPreview,
    file = shown?.file.path.toLowerCase(),
    change = shown && changes.findLast(row => row.path.toLowerCase() === file);
  if (!change) return;
  if (change.type === 'deleted') {
    assetPreview = { file: shown.file, failed: true };
    assetPreviewGeneration++;
    const hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = 'Este arquivo não existe mais no disco.';
    $('asset-preview').replaceChildren(hint);
    return;
  }
  if (shown.failed) {
    safe(() => showAsset(shown.file))();
    return;
  }
  (async () => {
    try {
      const src = await patientRead(() => window.studio.image(shown.file.path));
      if (assetPreview === shown && src) {
        shown.image.src = src;
        shown.note.textContent = assetNote(shown.file);
      }
    } catch (error) {
      if (assetPreview === shown) showAssetFailure(shown.file, error);
    }
  })();
});
async function showAsset(file) {
  const generation = ++assetPreviewGeneration,
    target = $('asset-preview');
  assetPreview = null;
  target.replaceChildren();
  let src;
  try {
    src = await patientRead(() => window.studio.image(file.path));
  } catch (error) {
    if (generation === assetPreviewGeneration) showAssetFailure(file, error);
    return;
  }
  if (generation !== assetPreviewGeneration) return;
  if (!src) {
    showAssetFailure(file, Error('Arquivo indisponível.'));
    return;
  }
  const img = new Image();
  // A file replaced with garbage fails here too, long after the first load.
  img.onerror = () => {
    if (assetPreview?.image === img) showAssetFailure(file, undecodedImage);
  };
  img.src = src;
  const p = document.createElement('p');
  p.textContent = assetNote(file);
  target.append(img, p);
  assetPreview = { file, image: img, note: p };
  const texture = assets.fileReference(file);
  const editImage = button(
    'Editar imagem',
    () => textureEditor.open({ reference: texture }),
    'asset-edit-image',
  );
  editImage.title = editImage.ariaLabel = 'Editar imagem';
  editImage.replaceChildren(commandIcon('brush'));
  target.prepend(editImage);
  img.title = 'Duplo clique para editar a imagem';
  img.ondblclick = safe(() => textureEditor.open({ reference: texture }));
  target.scrollIntoView({ block: 'nearest' });
  const useImage = button('Usar no controle selecionado', () => {
    if (!selected) throw Error('Selecione um controle primeiro.');
    writeSelected({ texture });
  });
  useImage.title = useImage.ariaLabel = 'Usar no controle selecionado';
  useImage.replaceChildren(commandIcon('apply'));
  const imageActions = document.createElement('div');
  imageActions.className = 'asset-image-actions';
  imageActions.setAttribute('role', 'toolbar');
  imageActions.ariaLabel = 'Ações da imagem';
  imageActions.append(editImage, useImage);
  if (externalImage) {
    const external = button('Abrir no editor externo', async () => {
      const opened = await externalImage(texture);
      if (opened) toast(opened.message);
    });
    external.title = external.ariaLabel = 'Abrir no editor externo';
    external.replaceChildren(commandIcon('external'));
    imageActions.append(external);
  }
  target.prepend(imageActions);
  let start;
  img.onpointerdown = e => {
    if (e.button !== 0) return;
    const r = img.getBoundingClientRect();
    start = {
      screenX: e.clientX,
      screenY: e.clientY,
      x: Math.floor(((e.clientX - r.left) / r.width) * img.naturalWidth),
      y: Math.floor(((e.clientY - r.top) / r.height) * img.naturalHeight),
    };
    img.setPointerCapture(e.pointerId);
  };
  img.onpointercancel = () => {
    start = null;
  };
  img.onpointerup = safe(e => {
    if (!start) return;
    if (Math.hypot(e.clientX - start.screenX, e.clientY - start.screenY) < 4) {
      start = null;
      return;
    }
    if (!selected) {
      start = null;
      toast('Selecione um controle para definir sua região UV.');
      return;
    }
    const r = img.getBoundingClientRect(),
      x = Math.max(
        0,
        Math.min(img.naturalWidth, Math.ceil(((e.clientX - r.left) / r.width) * img.naturalWidth)),
      ),
      y = Math.max(
        0,
        Math.min(img.naturalHeight, Math.ceil(((e.clientY - r.top) / r.height) * img.naturalHeight)),
      );
    writeSelected({
      texture,
      uv: [Math.min(start.x, x), Math.min(start.y, y)],
      uv_size: [Math.max(1, Math.abs(x - start.x)), Math.max(1, Math.abs(y - start.y))],
    });
    start = null;
  });
}
// D15: o pai é o contêiner da seleção; com `point`, o contêiner sob o ponto inicial do desenho.
function insertionTarget(point) {
  const current = lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected))),
    n = insertionContainer(lastScene.items, current, point, { accept: insideEditingContext });
  if (n && current && n !== current && editSelection?.mode === 'definition') {
    // Subir dentro da definição aberta enquanto a cadeia segue declarada nela.
    let path = editPath();
    for (let step = current; path && step?.key && step.key !== n.key; step = step.parent)
      path = path.length > 3 && path.at(-3) === 'controls' ? path.slice(0, -3) : null;
    if (path)
      return {
        document: editDoc(),
        path,
        node: { ...n, path, editable: !!get(editDoc().data, path), parent: null },
        runtimeNode: n,
      };
  }
  if (n && n === current) {
    if (['definition', 'template'].includes(editSelection?.mode)) {
      const scope = editSelection.mode === 'template' && projectTemplateScope(n),
        node = scope
          ? templateScopedNode(scope, n, editDoc())
          : { ...n, path: editPath(), editable: !!get(editDoc().data, editPath()), parent: null };
      return { document: editDoc(), path: editPath(), node, runtimeNode: n };
    }
    return { document: doc(), path: n.path, node: n };
  }
  if (n) return { document: doc(), path: n.path, node: n };
  const root = lastScene.items.find(n => n.depth === 0);
  return { document: doc(), path: root?.path || [rootName], node: root };
}
function insertElement(selection, payload, title, preview = true) {
  if (selection.document.readOnly) throw protectedTargetError(selection.document);
  const node = selection.runtimeNode || selection.node,
    context = editingContext?.document === doc() && editingContext.exclusive;
  if (generatedControl(selection.node) && !context) {
    const dialog = document.createElement('dialog');
    dialog.className = 'studio-tool';
    dialog.setAttribute('aria-label', 'Escolher escopo da inserção');
    const heading = document.createElement('h2'),
      note = document.createElement('p');
    heading.textContent = 'Inserir em controle gerado';
    note.textContent =
      'Este controle vem de uma factory ou coleção. Escolha onde salvar: no template compartilhado ou em uma variante desta composição. Nenhum índice da simulação será gravado.';
    const close = () => {
        dialog.close();
        dialog.remove();
      },
      apply = choose => () => {
        const current = lastScene.items.find(n => n.key === node.key);
        if (!current) throw Error('A composição mudou. Selecione o contêiner novamente.');
        choose(current);
        close();
        insertElement(insertionTarget(), payload, title, preview);
      };
    dialog.append(heading, note);
    if (projectTemplateScope(node))
      dialog.append(button('Inserir no template do projeto', apply(selectTemplateScope)));
    dialog.append(
      button('Criar variante neste contexto e inserir', apply(selectContextScope)),
      button('Inserir na definição compartilhada', apply(selectEditingDefinition)),
      button('Cancelar', close),
    );
    document.body.append(dialog);
    dialog.showModal();
    return;
  }
  if (generatedControl(selection.node) && context) {
    const impacts = contextEditImpact(doc().data, rootName, registry, definitionIndex);
    if (impacts.length)
      throw Error('Esta entrada possui usos compartilhados. Escolha um template editável antes de inserir.');
  }
  const result = insertionPatch(
      selection.document,
      selection.path,
      selection.node,
      payload.name,
      payload.value,
      lastScene.items,
      context ? registry : undefined,
    ),
    key = keyOf([...(node?.path || selection.path), 'controls', result.index, result.name]);
  const finish = () => {
    previewState.set(doc(), key, 'visible', true);
    previewState.set(doc(), key, 'alpha', 1);
    draw();
    const n =
      lastScene.items.find(n => n.key === key) ||
      lastScene.items.find(n => n.runtimeName === result.name.split('@')[0]);
    if (n) {
      previewState.reveal(doc(), n);
      draw();
      selectItem(n);
    }
    toast(
      'Elemento inserido na camada superior. Visibilidade de prévia ativada; bindings originais preservados.',
    );
  };
  if (preview) previewPatches(selection.document, result.patches, title, finish);
  else {
    selection.document.editMany(result.patches);
    editedIn(selection.document);
    changed();
    finish();
  }
}

function addControl(type) {
  const selection = insertionTarget();
  if (!selection.document.valid) throw Error('Corrija o JSON primeiro.');
  if (!selection.path[0]) {
    if (selection.document.readOnly) throw protectedTargetError(selection.document);
    selection.document.edit([type], structuredClone(templates[type]));
    editedIn(selection.document);
    rootName = type;
    selected = [type];
    changed();
    return;
  }
  insertElement(selection, { name: type, value: templates[type] }, 'Adicionar ' + type, false);
}

const clearSelection = () => {
  editSelection = null;
  selected = null;
};
// Instância herdada, ou aba protegida: quem muda é a lista do pai, pelo mesmo caminho
// de qualquer outra edição. A definição em arquivo editável é escrita no próprio lugar,
// e célula gerada não tem lista própria: o que existe dela é a definição de origem.
function inheritedSelection(target, node) {
  if (!node || (node.editable && !target.readOnly)) return false;
  if (target.readOnly) return true;
  return !['definition', 'template'].includes(editSelection?.mode) && !generatedControl(node);
}
function inheritedParent(node, action) {
  if (!node.parent?.key)
    throw Error(
      'Este controle é a raiz da composição e vem de outro arquivo. Para ' +
        action +
        ', abra o arquivo que o declara.',
    );
  return node.parent;
}
// DES-09: Delete, Duplicar e camada com vários selecionados agem em todos, num passo só.
function groupMembers() {
  if (multiSelection.size < 2) return null;
  const members = selectionRoots(lastScene.items.filter(n => multiSelection.has(n.key)));
  return members.length > 1 ? members : null;
}
function declaredGroupPaths(members, action) {
  const target = doc();
  if (target.readOnly) throw protectedTargetError(target);
  if (
    ['definition', 'template'].includes(editSelection?.mode) ||
    members.some(n => !n.editable || generatedControl(n) || get(target.data, n.path) === undefined)
  )
    throw Error(
      action === 'excluir'
        ? 'Para excluir vários controles de uma vez, todos precisam estar declarados neste arquivo. Selecione os herdados um por vez.'
        : 'Para duplicar vários controles de uma vez, todos precisam estar declarados neste arquivo. Selecione os herdados um por vez.',
    );
  return members.map(n => n.path);
}
function selectGroup(nodes) {
  if (!nodes.length) return;
  selectItem(nodes[0]);
  multiSelection.clear();
  for (const n of nodes) multiSelection.add(n.key);
  renderTree();
  renderInspector();
  draw();
  followSelection();
}
function removeGroup(members) {
  const target = doc(),
    paths = declaredGroupPaths(members, 'excluir');
  if (paths.some(path => path.length === 1 && definitionDependents(target, path[0]).length))
    throw Error(
      'Uma das definições selecionadas é usada por outros controles. Exclua essa definição sozinha para ver quem depende dela.',
    );
  target.editMany(removalPatches(target.data, paths));
  editedIn(target);
  multiSelection.clear();
  clearSelection();
  changed();
}
function duplicateGroup(members) {
  const target = doc(),
    plan = duplicationPlan(target.data, declaredGroupPaths(members, 'duplicar'));
  target.editMany(plan.patches);
  editedIn(target);
  changed();
  draw();
  const keys = new Set(plan.copies.map(keyOf));
  selectGroup(lastScene.items.filter(n => keys.has(n.key)));
}
function reorderGroup(members, delta) {
  withCopyChoice(() => {
    const entries = members.map(node => {
      const declared = node.value.layer ?? 0;
      if (typeof declared !== 'number' || !Number.isFinite(declared))
        throw Error('Um dos controles tem camada dinâmica: edite a expressão no Inspector.');
      return { node, properties: { layer: declared - delta } };
    });
    assertGroupSharedConsent(entries);
    const patches = entries.map(({ node, properties }) => localPropertiesPatch(doc(), node, properties));
    doc().editMany(combineEditPatches(...patches));
    editedIn(doc());
    changed();
    renderTree();
    renderInspector();
    draw();
  });
}
function remove() {
  nudgeController?.flush();
  const members = groupMembers();
  if (members) return removeGroup(members);
  const target = editDoc(),
    path = editPath(),
    node = selectionNode();
  if (!path) return;
  if (inheritedSelection(target, node)) {
    const parent = inheritedParent(node, 'excluir');
    writeNodeProperties(
      parent,
      { controls: editChildList(parent, node, 'remove') },
      { mode: 'instance', after: clearSelection },
    );
    return;
  }
  if (target.readOnly) throw protectedTargetError(target);
  const dependents = path.length === 1 ? definitionDependents(target, path[0]) : [];
  if (dependents.length) confirmDefinitionRemoval(target, path, dependents);
  else removeDeclared(target, path);
}
function removeDeclared(target, path) {
  if (path.length === 1) target.edit(path, undefined);
  else {
    const parent = path.slice(0, -2),
      arr = get(target.data, parent),
      index = path.at(-2);
    const entry = { ...arr[index] };
    delete entry[path.at(-1)];
    if (Object.keys(entry).length) target.edit([...parent, index], entry);
    else target.edit([...parent, index], undefined);
  }
  editedIn(target);
  clearSelection();
  changed();
}
// Quem ainda aponta para a definição. Com outra camada do mesmo nome, como o vanilla
// por baixo de um override, as referências continuam resolvidas e ninguém é afetado.
function definitionDependents(target, name) {
  const local = name.split('@')[0],
    layers = registry.layers?.get(target.data.namespace + '.' + local) || [];
  if (layers.some(layer => layer.data !== target.data)) return [];
  const seen = new Set();
  return definitionIndex.uses({ data: target.data, name }, registry).filter(row => {
    const id = row.data.namespace + '|' + keyOf(row.path);
    if (seen.has(id) || (row.data === target.data && String(row.path[0]).split('@')[0] === local))
      return false;
    seen.add(id);
    return true;
  });
}
function confirmDefinitionRemoval(target, path, dependents) {
  const rows = dependents.map(row => {
    const file =
      documents.find(d => d.data === row.data)?.name ||
      assets.documentSources.get(row.data)?.relative ||
      row.data.namespace;
    return (
      file + ' · ' + row.path.filter(part => typeof part === 'string' && part !== 'controls').join(' / ')
    );
  });
  definitionRemovalDialog(button, path[0].split('@')[0], rows, () => removeDeclared(target, path));
}
function duplicateInherited(node) {
  const parent = inheritedParent(node, 'duplicar'),
    controls = editChildList(parent, node, 'duplicate'),
    entry = controls[node.path.at(-2) + 1],
    name = Object.keys(entry)[0].split('@')[0],
    write = () =>
      writeNodeProperties(
        parent,
        { controls },
        {
          mode: 'instance',
          after: () => {
            const copy = lastScene.items.find(
              item => item.parent?.key === parent.key && item.name.split('@')[0] === name,
            );
            if (copy) selectItem(copy);
          },
        },
      );
  // Duplicar o que está dentro de uma árvore herdada leva essa árvore junto para o arquivo.
  if (hasSubtree(entry))
    confirmCopy(
      copyConsentError(
        doc(),
        node,
        'O controle ' +
          (node.runtimeName || node.name) +
          ' tem ' +
          controlNames(Object.values(entry)[0]).length +
          ' controles dentro dele e todos entram no arquivo.',
      ),
      { apply: safe(write) },
    );
  else write();
}
function duplicate() {
  nudgeController?.flush();
  const members = groupMembers();
  if (members) return duplicateGroup(members);
  const target = editDoc();
  let path = editPath();
  const originalPath = path && [...path],
    runtime = selectionNode();
  if (!path) return;
  if (inheritedSelection(target, runtime)) {
    duplicateInherited(runtime);
    return;
  }
  if (target.readOnly) throw protectedTargetError(target);
  const original = path.at(-1),
    suffix = original.includes('@') ? '@' + original.split('@')[1] : '',
    base = original.split('@')[0];
  const parentPath = path.slice(0, -1),
    parent = get(target.data, parentPath);
  let name = base + '_copy' + suffix;
  for (let i = 2; Object.hasOwn(parent, name); i++) name = base + '_copy' + i + suffix;
  if (path.length === 1) {
    target.edit([name], structuredClone(get(target.data, path)));
    path = [name];
  } else {
    const arrayPath = path.slice(0, -2),
      arr = structuredClone(get(target.data, arrayPath));
    const names = new Set(arr.flatMap(Object.keys));
    for (let i = 2; names.has(name); i++) name = base + '_copy' + i + suffix;
    const index = path.at(-2) + 1;
    target.edit(
      [...arrayPath, index],
      { [name]: structuredClone(get(target.data, path)) },
      { isArrayInsertion: true },
    );
    path = [...arrayPath, index, name];
  }
  editedIn(target);
  if (path === null) {
    clearSelection();
  } else {
    const runtimePath =
      runtime &&
      originalPath.length > 1 &&
      typeof originalPath.at(-2) === 'number' &&
      runtime.path.at(-1) === originalPath.at(-1)
        ? [...runtime.path.slice(0, -2), path.at(-2), path.at(-1)]
        : path;
    selected = runtimePath;
    if (editSelection) editSelection = { ...editSelection, path, key: keyOf(runtimePath) };
  }
  changed();
  followSelection();
}
function reorderControls(delta) {
  const target = editDoc(),
    path = editPath(),
    node = selectionNode();
  if (!path || path.length === 1) {
    toast('Selecione um controle filho para mudar a ordem no contêiner.');
    return;
  }
  if (inheritedSelection(target, node)) {
    const holder = inheritedParent(node, 'reordenar');
    writeNodeProperties(
      holder,
      { controls: editChildList(holder, node, delta < 0 ? 'up' : 'down') },
      { mode: 'instance' },
    );
    return;
  }
  if (target.readOnly) throw protectedTargetError(target);
  const parent = path.slice(0, -2),
    value = get(target.data, parent);
  if (!Array.isArray(value)) throw Error('Esta estrutura não contém uma lista de controles.');
  const arr = [...value],
    from = path.at(-2),
    to = from + delta;
  if (to < 0 || to >= arr.length) return;
  [arr[from], arr[to]] = [arr[to], arr[from]];
  target.edit(parent, arr);
  editedIn(target);
  const next = [...parent, to, path.at(-1)];
  if (editSelection) editSelection.path = next;
  selected = next;
  changed();
  const moved = lastScene.items.find(n => keyOf(n.path) === keyOf(next));
  if (moved) selectItem(moved);
}
// DES-20: soltar uma linha da Hierarquia muda a ordem ou o pai num único passo de desfazer.
// Com outro pai, a posição na tela é mantida pela conversão do offset (relocatedValue).
function moveTreeControl(from, to, zone) {
  const target = doc();
  if (target.readOnly) throw protectedTargetError(target);
  if (!target.valid) throw Error('Corrija o JSON antes de mover controles.');
  const destination = moveDestination(from, to, zone),
    find = path => lastScene.items.find(n => n.editable && keyOf(n.path) === keyOf(path)),
    parent = find(destination.parent),
    holder = get(target.data, destination.parent);
  // D12: gravar controls num pai que herda a lista apagaria os filhos herdados.
  if (holder && holder.controls === undefined && parent?.value?.controls?.length)
    throw Error(
      'O destino herda a lista de filhos de outra definição. Edite essa definição para mudar os filhos.',
    );
  let value;
  if (keyOf(destination.parent) !== keyOf(from.slice(0, -3))) {
    const node = find(from);
    if (!node || !parent)
      throw Error(
        'Abra a composição em que os dois controles aparecem para mover mantendo a posição na tela.',
      );
    value = relocatedValue(node, parent);
  }
  const plan = planControlMove(target.data, from, destination, value);
  if (!plan.changed) return;
  target.editMany(plan.patches);
  editedIn(target);
  selected = plan.path;
  editSelection = null;
  multiSelection.clear();
  changed();
  const moved = lastScene.items.find(n => n.editable && keyOf(n.path) === keyOf(plan.path));
  if (moved) selectItem(moved);
}
function reorder(delta) {
  const members = groupMembers();
  if (members) return reorderGroup(members, delta);
  const node = lastScene.items.find(item => item.key === (editSelection?.key || keyOf(selected)));
  if (!node) {
    toast('Selecione um controle para alterar sua camada.');
    return;
  }
  const declared = node.value.layer ?? 0;
  if (typeof declared !== 'number' || !Number.isFinite(declared))
    throw Error('Camada dinâmica: edite a expressão no Inspector.');
  writeNodeProperties(node, { layer: declared - delta });
}
bind('new', () => {
  addDocument({
    text: JSON.stringify(
      { namespace: 'custom', main: { type: 'panel', size: [320, 200], controls: [] } },
      null,
      2,
    ),
  });
  doc().saved = '';
  changed();
});
// Arquivo de um pack traz o projeto dele, com aviso. Sem pack, o arquivo abre sozinho e nada muda.
async function adoptFileProject(file) {
  const context = await window.studio.context(file),
    id = context?.id || context?.root;
  if (!context || assets.sources.has(id)) return false;
  const previous = assets.project;
  await indexFolder((await window.studio.reindexProject?.(id)) ?? context);
  clearAssetPreview();
  workspaceHome?.close();
  const status = packStatus(assets.sources.get(id), assets.invalidFiles);
  toast(
    'Projeto ativo agora: ' +
      projectLabel(id) +
      '.' +
      (previous ? ' As abas do outro pack continuam abertas.' : '') +
      (status.kind === 'warning' ? ' ' + status.message : '') +
      invalidFilesNotice(),
  );
  return true;
}
async function resolveOpenedUI(value) {
  await adoptFileProject(value.path);
  if (/\.lang$/i.test(value.path || value.name)) {
    await followOpenedProject();
    await localization.openFile({ ...value, locale: value.name.replace(/\.lang$/i, '') });
    return false;
  }
  return true;
}
async function openUIValue(value, fileName) {
  if (typeof value === 'function')
    return prepareOpen(async status => {
      const opened = await value();
      status.textContent = 'Carregando os recursos do projeto…';
      if (!(await resolveOpenedUI(opened))) return false;
      status.textContent = 'Resolvendo controles, bindings e recursos…';
      addDocument(opened);
    }, fileName);
  if (!(await resolveOpenedUI(value))) return;
  await prepareOpen(() => addDocument(value)).catch(error => {
    // Only here it is known which file could not be read.
    if (isBug(error)) {
      heldFailures.add(error);
      logBug(error);
      toastArea.hold({
        message: plainFailure(error, { lead: 'Não foi possível abrir', file: value.name }),
      });
    }
    throw error;
  });
}
async function openJSON() {
  for (const value of await window.studio.open()) await openUIValue(value);
}
// Files asked for from outside the app. One that fails does not hold back the others.
async function openRequested(files) {
  workspaceHome?.close();
  for (const file of files)
    try {
      await openUIValue(await window.studio.openRequested(file));
    } catch (error) {
      console.error(error);
      if (heldFailures.has(error)) continue;
      logBug(error);
      toastArea.hold({
        key: file,
        message: plainFailure(error, { lead: 'Não foi possível abrir', file: file.split(/[\\/]/).at(-1) }),
      });
    }
}
bind('open', openJSON);
bind('folder', async () => openFolder(await window.studio.folder()));
bind('samples', async () => {
  const source = await window.studio.samples();
  if (source) return openFolder(source);
  if (window.studio.vanillaBase)
    vanillaBaseNotice.show(await window.studio.vanillaBase({ action: 'status' }));
});
bind('save', () => save());
bind('export', () => save(true));
// Sem nada a salvar, o comando responde em vez de não fazer nada (UX-22).
bind('saveall', () =>
  currentUnsavedWork().any
    ? saveUnsavedWork()
    : toast('Nada para salvar: todos os arquivos já estão salvos.'),
);
bind('undo', undo);
bind('redo', redo);
bind('format', formatCode);
for (const id of ['visual', 'split', 'code']) bind(id, () => setMode(id));
const parentButton = button('↰', () => navigateAncestor(-1));
parentButton.id = 'select-parent';
parentButton.title = 'Selecionar pai · Alt+↑';
parentButton.setAttribute('aria-label', 'Selecionar pai');
const childButton = button('↳', () => navigateAncestor(1));
childButton.id = 'select-child';
childButton.title = 'Selecionar filho anterior · Alt+↓';
childButton.setAttribute('aria-label', 'Selecionar filho');
document.querySelector('.tree-tools').append(parentButton, childButton);
// DES-19 e UX-12: Duplicar e Excluir viram ícones como os vizinhos, porque o texto estourava a barra;
// o nome fica no aria-label e no title.
for (const [id, icon] of [
  ['duplicate', 'duplicate'],
  ['delete', 'trash'],
]) {
  const action = $(id);
  action.setAttribute('aria-label', action.title);
  action.replaceChildren(commandIcon(icon));
}
bind('delete', remove);
bind('duplicate', duplicate);
// UX-11: os comandos de controle também ficam no menu Editar, com os mesmos atalhos do teclado.
bind('edit-copy', () => copySelection());
bind('edit-cut', () => copySelection(true));
bind('edit-paste', () => pasteSelection());
bind('edit-duplicate', duplicate);
bind('edit-delete', remove);
new TreeDrag($('tree'), { move: moveTreeControl, error: message => toast(message) });
// UX-17: o botão direito numa linha da Hierarquia seleciona o controle, se ainda não estiver
// selecionado, e abre os mesmos comandos do menu Editar.
$('tree').addEventListener('contextmenu', event => {
  const row = event.target.closest('.node-row[data-path]');
  if (!row) return;
  if (!row.classList.contains('active')) row.querySelector('.select-node')?.click();
  contextMenu?.remove();
  contextMenu = tabContextMenu(
    event,
    [
      { label: translated('Copiar'), run: safe(() => copySelection()) },
      { label: translated('Recortar'), run: safe(() => copySelection(true)) },
      { label: translated('Colar'), run: safe(() => pasteSelection()) },
      { label: translated('Duplicar'), run: safe(duplicate) },
      { label: translated('Excluir'), run: safe(remove) },
    ],
    {
      label: translated('Menu do controle'),
      // A seleção redesenha a Hierarquia: o Esc volta à linha ativa da hora, não à clicada.
      returnFocus: () => $('tree').querySelector('.node-row.active .select-node'),
    },
  );
});
bind('up', () => reorder(-1));
bind('down', () => reorder(1));
bind('theme', () => settings.set('theme', settings.values.theme === 'light' ? 'dark' : 'light'));
function setCameraZoomOption(value) {
  let option = $('zoom').querySelector('option[data-camera-zoom]');
  if (!option) {
    option = new Option();
    option.dataset.cameraZoom = 'true';
    $('zoom').append(option);
  }
  option.value = String(value);
  option.textContent = Math.round(value * 10000) / 100 + '%';
  $('zoom').value = String(value);
}
bind('fit', e => {
  // Ajustar pela pessoa é uma escolha de enquadramento; o clique feito pelo próprio app não é.
  if (e?.isTrusted) zoomChosen = true;
  if (inGame) {
    fitGame();
    return;
  }
  const z = previewCamera.fit(Number($('width').value), Number($('height').value), 24, true);
  if (z) {
    setCameraZoomOption(z);
    draw(lastScene);
  }
});
$('root').onchange = () => {
  rootName = $('root').value;
  select([rootName]);
  render();
};
for (const id of ['width', 'height', 'zoom', 'grid', 'debug', 'clean']) $(id).onchange = () => render();
$('zoom').addEventListener('change', () => (zoomChosen = true));
$('tree-search').oninput = renderTree;
$('file-search').oninput = renderFiles;
for (const type of Object.keys(templates)) $('templates').append(button(type, () => addControl(type)));
let dragFrame = 0,
  selectionCycle = -1,
  previewClick = null,
  lastStructuralOperation = null,
  lastStructuralDocument = null,
  internalScope = null;
function activateControl(item, { input = 'button.menu_select' } = {}) {
  if (!item || item.value.enabled === false) return;
  const activationStarted = performance.now();
  setTimeout(() => {
    learningCenter?.notify();
    actionDebugger?.notify();
  }, 0);
  if (['edit_box', 'text_edit'].includes(item.value.type)) {
    inputPreview.open(item);
    return;
  }
  const events = interactions.activate(item, lastScene.items, { input });
  learningCenter?.recordActivation(item);
  for (const key of interactions.lastBindingUpdates || []) {
    const value = interactions.bindings[key];
    if (
      typeof value === 'boolean' &&
      Object.hasOwn(simulator.values, key) &&
      typeof simulator.values[key] === 'boolean'
    )
      simulator.values[key] = value;
  }
  npcTransition(events, simulator.values, item);
  if (item.value.type === 'toggle' && item.vars.$radio_label_text) {
    const labelKey = identifier('$options_dropdown_toggle_label_binding', item.vars);
    if (typeof labelKey === 'string' && labelKey.startsWith('#'))
      interactions.bindings[labelKey] = evaluate('$radio_label_text', item.vars);
    const name = evaluate('$dropdown_name', item.vars);
    for (const n of lastScene.items)
      if (n.value.type === 'dropdown' && n.value.dropdown_name === name) {
        interactions.state(n.key).checked = false;
        interactions.bindings['#' + n.runtimeName + '.toggle_state'] = false;
        const binding = identifier(n.raw.$toggle_state_binding_name, n.vars);
        if (typeof binding === 'string' && binding.startsWith('#')) interactions.bindings[binding] = false;
      }
  }
  const topic = item.runtimeName?.match(/^(.+)_button_toggle$/)?.[1];
  if (topic && doc().data.namespace === 'how_to_play') {
    simulator.topic = topic;
    simulator.values['#section_title'] = 'howtoplay.' + topic;
    scrollStates.clear();
  }
  inventoryWorkbench?.activate(item, false);
  playback.enabled = true;
  playback.running = true;
  tickAt = performance.now();
  scheduleTick();
  dispatchAnimationEvents(playback, events);
  playClick(item.value);
  $('status').textContent = events.join(' · ');
  draw();
  const routes = {
    'button.menu_play': 'play_screen',
    'button.menu_start': 'play_screen',
    'button.menu_settings': 'settings_screen',
    'button.menu_how_to_play': 'how_to_play_screen',
    'button.menu_quit': 'start_screen',
    'button.menu_return': 'hud_screen',
    'button.menu_continue': 'hud_screen',
  };
  const destination = events.map(event => routes[event]).find(Boolean);
  if (
    inGame &&
    events.some(event =>
      ['button.menu_exit', 'button.menu_cancel', 'button.menu_inventory_cancel'].includes(event),
    )
  )
    void setInGame(false);
  if (destination) safe(openPreviewMenu)(destination);
  performanceStats.activationMs = performance.now() - activationStarted;
}
function selectWithModifiers(hit, event) {
  const active = lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected))),
    result = modifiedSelection(multiSelection, active, hit, event);
  if (!result.keys.size) {
    clearPreviewSelection();
    return;
  }
  const next = result.active || lastScene.items.find(n => result.keys.has(n.key));
  if (!next) return;
  selectItem(next);
  multiSelection.clear();
  for (const key of result.keys) multiSelection.add(key);
  renderTree();
  renderInspector();
  draw();
  followSelection();
}
let modifierPress = null;
$('canvas').addEventListener(
  'pointerdown',
  event => {
    modifierPress =
      event.button === 0 && event.shiftKey && !event.ctrlKey && !event.metaKey && !$('interact').checked
        ? { key: pickPreviewHit(event)?.key, x: event.clientX, y: event.clientY }
        : null;
  },
  true,
);
$('canvas').addEventListener('pointerup', event => {
  const press = modifierPress;
  modifierPress = null;
  if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) < 4) {
    const hit = lastScene.items.find(node => node.key === press.key);
    if (hit) queueMicrotask(() => selectWithModifiers(hit, event));
  }
});
function clearPreviewSelection() {
  nudgeController?.flush();
  multiSelection.clear();
  selected = null;
  editSelection = null;
  syncCode();
  previewClick = null;
  internalScope = null;
  preview.components = true;
  traceKey = '';
  simulator.selectedSymbols = new Set();
  simulator.selectionLabel = '';
  simulator.renderList();
  editor.dispatch({ effects: selectionEffect.of([]) });
  renderTree();
  renderInspector();
  draw(lastScene);
}
$('viewport').addEventListener('pointerdown', e => {
  if (
    e.button === 0 &&
    !inGame &&
    !$('interact').checked &&
    (e.target === $('viewport') ||
      e.target.classList?.contains('canvas-label') ||
      e.target === $('preview-message'))
  )
    clearPreviewSelection();
});
$('canvas').tabIndex = 0;
$('tree').addEventListener('keydown', event => treeKeyDown(event, $('tree')));
$('canvas').onpointerdown = safe(e => {
  if (!inGame && !$('interact').checked) $('canvas').focus({ preventScroll: true });
  if (e.button !== 0 || marqueeTool?.start) return;
  stopPreparation(preparation.pending === 0);
  const point = preview.point(e);
  preview.pointer = point;
  if ($('interact').checked) {
    const hit = interactions.hit(lastScene.items, point);
    interactions.down(hit);
    if (hit?.value.type === 'slider') interactions.slider(hit, point);
    $('canvas').setPointerCapture(e.pointerId);
    draw();
    return;
  }
  if ($('clean').checked || !doc().valid) return;
  if (internalScope?.document !== doc()) {
    internalScope = null;
    preview.components = true;
  }
  const candidates = previewCandidates(point);
  let hit = e.altKey
    ? candidates[(selectionCycle = (selectionCycle + 1) % Math.max(1, candidates.length))]
    : candidates[0];
  const previous = lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected)));
  // Enter a different composite through its caption in one click. Once selected,
  // ordinary child selection and explicit internal/modifier selection remain available.
  if (
    hit?.value.type === 'label' &&
    preview.components !== false &&
    !internalScope &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey
  ) {
    let owner;
    for (let n = hit.parent; n?.key; n = n.parent)
      if (['button', 'toggle', 'dropdown'].includes(n.value.type)) {
        owner = n;
        break;
      }
    if (owner) {
      let inside = false;
      for (let n = previous; n?.key; n = n.parent)
        if (n.key === owner.key) {
          inside = true;
          break;
        }
      if (!inside) hit = owner;
    }
  }
  let handle = handleAt(previous, point, Number($('zoom').value));
  const selectedBounds =
    previous &&
    previewCandidates(point, { bounds: true, components: false }).some(n => n.key === previous.key);
  // Transparent pixels of the active control remain a drag surface. A painted
  // sibling above it still wins; an ancestor background does not steal it.
  let ancestorHit = false;
  for (let n = previous?.parent; n?.key; n = n.parent) if (n.key === hit?.key) ancestorHit = true;
  let item = handle ? previous : selectedBounds && (!hit || ancestorHit) ? previous : hit;
  let compositeDragTarget = null;
  if (
    !internalScope &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    ['button', 'toggle', 'dropdown'].includes(previous?.value.type) &&
    selectedBounds
  ) {
    for (let n = hit; n?.key; n = n.parent)
      if (n.key === previous.key) {
        compositeDragTarget = previous;
        break;
      }
  }
  // item já conta os limites do selecionado: controle com alpha 0 na agulha também grava keyframe.
  if (animationTools?.beginPreviewGesture(e, point, item, handle, compositeDragTarget)) {
    // DES-32: no modo Keyframe o filho de Stack/Grid é animado sozinho, e o status diz isso.
    const notice =
      !handle && flowDragNotice(resolvePreviewSelectionTarget(item)?.layoutContext, item, { keyframe: true });
    if (notice) $('status').textContent = notice;
    return;
  }
  // D16: sem alvo visual, o menor contêiner sob o ponteiro responde, exceto a raiz.
  // Área vazia da raiz continua limpando a seleção.
  if (!item) item = containerAtPoint(point);
  if (!item) {
    clearPreviewSelection();
    return;
  }
  // A click inside a selected member starts a group move without collapsing
  // the area selection. The marquee's visual members stay distinct from the
  // effective JSON/layout targets resolved below.
  const selectedMember =
    multiSelection.size > 1 &&
    (() => {
      for (let n = item; n?.key; n = n.parent) if (multiSelection.has(n.key)) return true;
      return false;
    })();
  if (selectedMember && !handle) {
    const members = lastScene.items.filter(n => multiSelection.has(n.key));
    const resolved = resolveMultiDragTargets(members, resolvePreviewSelectionTarget);
    if (resolved.blocked.length) {
      toast(
        'Parte da seleção pertence a Grid/Stack. Selecione todos os filhos para mover o contêiner; para mover apenas alguns, use o menu do controle e desagrupe explicitamente.',
      );
      return;
    }
    const targets = resolved.targets
      .map(node => {
        const source = sourceTarget(node);
        if (!source) return null;
        return { item: node, source };
      })
      .filter(Boolean);
    if (!targets.length || targets.length !== resolved.targets.length) {
      toast('Não foi possível resolver a origem de todos os controles selecionados.');
      return;
    }
    const bounds = selectionBounds(targets.map(t => t.item)),
      guides = targets.flatMap(t => guideCandidates(lastScene, t.item));
    drag = {
      multi: true,
      point,
      bounds,
      targets,
      scene: lastScene,
      lastDelta: null,
      guidesCandidates: guides,
      locks: selectionLocks(targets.map(t => t.item)),
    };
    $('canvas').setPointerCapture(e.pointerId);
    return;
  }
  const resolution = resolvePreviewSelectionTarget(item);
  if (internalScope?.layout && resolution?.layoutContext?.container.key === internalScope.key) {
    const context = resolution.layoutContext;
    selectItem(context.child);
    if (context.generated) {
      toast('Coleção dinâmica: inspecione ou edite o template. A ordem vem dos dados da coleção.');
      return;
    }
    drag = { reorder: true, context, point, scene: lastScene, source: sourceTarget(context.container) };
    $('canvas').setPointerCapture(e.pointerId);
    return;
  }

  const picked = item;
  if (!handle) {
    let inside = false;
    for (let p = item; p?.key; p = p.parent) if (internalScope?.key === p.key) inside = true;
    if (!inside && internalScope) {
      internalScope = null;
      preview.components = true;
    }
    item = inside
      ? item
      : insideEditingContext(resolution.selectionTarget)
        ? resolution.selectionTarget
        : item;
  }
  previewClick = { ...resolution, hit: hit || item, selected: item };
  selectItem(item);
  item = lastScene.items.find(n => n.key === item.key) || item;
  const source = sourceTarget(item);
  if (!source) return;
  // Selection and movement share the freshly resolved direct layout relationship.
  // A cópia de inventário grava o tamanho nos parâmetros dela, então `size` dinâmico não trava.
  const slot = !!handle && slotComponent(item) === item,
    locks = gestureLocks(writtenNode(item));
  drag = {
    point,
    item,
    source,
    handle,
    raw: get(source.document.data, source.path),
    // DES-32: o filho de Stack/Grid pego pelo ponteiro move o contêiner, e o status explica.
    notice: item.key !== picked.key ? flowDragNotice(resolution?.layoutContext, picked) : '',
    locks: slot ? { ...locks, size: [null, null] } : locks,
    scene: lastScene,
    last: null,
    flow: null,
    moveContainer: false,
    guideCandidates: guideCandidates(lastScene, item),
  };
  $('canvas').setPointerCapture(e.pointerId);
});

$('canvas').onpointermove = e => {
  if (animationTools?.movePreviewGesture(preview.point(e), e)) return;
  if (marqueeTool?.start) return;
  const point = preview.point(e);
  preview.pointer = point;
  if ($('interact').checked) {
    const pressed = lastScene.items.find(n => n.key === interactions.pressed);
    if (pressed?.value.type === 'slider') {
      interactions.slider(pressed, point);
      draw();
    } else if (
      interactions.move(interactions.hit(lastScene.items, point, { includeDisabled: true })) ||
      preview.nativeHoverActive
    )
      draw(lastScene);
    return;
  }
  if (!drag) {
    if (
      interactions.move(interactions.hit(lastScene.items, point, { includeDisabled: true })) ||
      preview.nativeHoverActive
    )
      draw(lastScene);
    const item = lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected)));
    const h = handleAt(item, point, Number($('zoom').value));
    $('canvas').style.cursor = h ? h + '-resize' : 'default';
    return;
  }
  if (drag.reorder) {
    drag.lastDrop = flowDrop(drag.context, point);
    drag.dropPoint = point;
    if (!dragFrame)
      dragFrame = requestAnimationFrame(() => {
        dragFrame = 0;
        if (!drag?.reorder) return;
        const projected = projectFlowReorder(drag.scene, drag.context, drag.dropPoint, layoutOptions());
        preview.draw(projected.scene, { ...preview.options, selected: drag.context.child.key });
        if (projected.drop) {
          const rect = projected.drop.rect,
            ctx = preview.canvas.getContext('2d');
          ctx.save();
          ctx.setTransform(...preview.coordinates().drawing);
          ctx.strokeStyle = '#7ecb48';
          ctx.fillStyle = '#7ecb4828';
          ctx.lineWidth = 2 / Number($('zoom').value);
          ctx.fillRect(rect.x, rect.y, Math.max(rect.w, 1), Math.max(rect.h, 1));
          ctx.strokeRect(rect.x, rect.y, Math.max(rect.w, 1), Math.max(rect.h, 1));
          ctx.restore();
        }
        $('status').textContent = projected.drop?.occupied
          ? 'Célula ocupada: a confirmação trocará as posições.'
          : 'Reorganizar dentro de ' + drag.context.container.runtimeName;
      });
    return;
  }
  const dx = point.x - drag.point.x,
    dy = point.y - drag.point.y;
  if (!drag.last && Math.abs(dx) + Math.abs(dy) < 2) return;
  if (drag.multi) {
    const snapped = snapRect(
      { ...drag.bounds, x: drag.bounds.x + dx, y: drag.bounds.y + dy },
      drag.guidesCandidates,
      {
        zoom: Number($('zoom').value),
        threshold: guideSettings.sensitivity,
        disabled: e.ctrlKey || !guideSettings.enabled,
      },
    );
    const limited = constrainGesture(drag.bounds, snapped.rect, drag.locks);
    drag.lastDelta = { x: limited.rect.x - drag.bounds.x, y: limited.rect.y - drag.bounds.y };
    drag.guides = snapped.guides;
    explainGestureLock(limited.blocked);
    if (!dragFrame)
      dragFrame = requestAnimationFrame(() => {
        dragFrame = 0;
        if (!drag?.lastDelta) return;
        const moves = drag.targets.map(t => ({ item: t.item, dx: drag.lastDelta.x, dy: drag.lastDelta.y }));
        const scene = transformSceneMany(drag.scene, moves);
        preview.draw(scene, { ...preview.options });
        const ctx = preview.canvas.getContext('2d');
        ctx.save();
        ctx.setTransform(...preview.coordinates().drawing);
        ctx.strokeStyle = '#ffe46b';
        ctx.lineWidth = 2 / Number($('zoom').value);
        const moved = drag.targets.map(t => ({
            ...t.item,
            x: t.item.x + drag.lastDelta.x,
            y: t.item.y + drag.lastDelta.y,
          })),
          box = selectionBounds(moved);
        for (const n of moved) ctx.strokeRect(n.x, n.y, n.w, n.h);
        if (box) {
          ctx.setLineDash([5 / Number($('zoom').value), 4 / Number($('zoom').value)]);
          ctx.strokeRect(box.x, box.y, box.w, box.h);
        }
        ctx.restore();
        if (guideSettings.show) paintGuides(preview, drag.guides);
        $('status').textContent =
          drag.targets.length +
          ' alvos · Δ ' +
          Math.round(drag.lastDelta.x) +
          ', ' +
          Math.round(drag.lastDelta.y);
      });
    return;
  }
  // D14: Shift mantém a proporção do retângulo atual, em qualquer tipo; nenhuma trava sozinha.
  // A proporção muda os dois eixos, então só vale com os dois em pixels fixos.
  const ratio = resizeRatio(drag, e);
  drag.last = dragRect(drag.item, dx, dy, drag.handle, ratio, e.altKey);
  const snapped = snapRect(drag.last, drag.guideCandidates, {
    zoom: Number($('zoom').value),
    threshold: guideSettings.sensitivity,
    handle: drag.handle,
    disabled: e.ctrlKey || !guideSettings.enabled,
    preserveRatio: !!ratio,
  });
  const limited = constrainGesture(drag.item, snapped.rect, drag.locks);
  drag.last = limited.rect;
  drag.guides = snapped.guides;
  explainGestureLock(limited.blocked);
  if (!dragFrame)
    dragFrame = requestAnimationFrame(() => {
      dragFrame = 0;
      if (!drag?.last) return;
      const scene = transformScene(drag.scene, drag.item, drag.last);
      preview.draw(scene, { ...preview.options, selected: drag.item.key });
      if (guideSettings.show) paintGuides(preview, drag.guides);
      $('status').textContent =
        (drag.notice ? drag.notice + ' · ' : '') +
        drag.source.document.name +
        ' · x ' +
        Math.round(drag.last.x) +
        ' · y ' +
        Math.round(drag.last.y) +
        ' · ' +
        Math.round(drag.last.w) +
        ' × ' +
        Math.round(drag.last.h) +
        (drag.handle && e.altKey ? ' · Alt: redimensionando pelo centro' : '') +
        (drag.handle && e.shiftKey
          ? ratio
            ? ' · Shift: proporção mantida'
            : ' · Shift: a proporção só vale com largura e altura em pixels'
          : '');
    });
};
$('canvas').onpointerup = safe(e => {
  if (animationTools?.endPreviewGesture()) return;
  if (e.button !== 0) return;
  if ($('interact').checked) {
    const hit = interactions.hit(lastScene.items, preview.point(e));
    if (hit?.key === interactions.pressed) activateControl(hit);
    interactions.cancel();
    draw();
    return;
  }
  if (!drag) return;
  cancelAnimationFrame(dragFrame);
  dragFrame = 0;
  const value = drag;
  drag = null;
  if (value.reorder) {
    if (
      value.lastDrop &&
      Math.hypot(value.dropPoint.x - value.point.x, value.dropPoint.y - value.point.y) > 2
    ) {
      const context = value.context,
        name = context.child.runtimeName,
        parentName = context.container.runtimeName;
      // D31: a ordem nova vai para a lista do contêiner; em definição usada em vários
      // lugares, a pergunta vem antes da prévia da operação (DES-26).
      withCopyChoice(() => {
        const properties = reorderFlowProperties(context, value.dropPoint);
        assertGroupSharedConsent([{ node: context.container, properties }]);
        previewPatches(
          doc(),
          localPropertiesPatch(doc(), context.container, properties),
          'Reorganizar filhos do ' + context.kind,
          () => {
            const child = lastScene.items.find(
              node => node.runtimeName === name && node.parent?.runtimeName === parentName,
            );
            if (child) selectItem(child);
          },
        );
      });
    } else draw();
    return;
  }
  if (value.multi) {
    if (value.lastDelta && (value.lastDelta.x || value.lastDelta.y)) {
      try {
        commitGroupMove(
          value.targets.map(target => target.item),
          value.lastDelta,
          { wholePixels: guideSettings.wholePixels !== false },
        );
      } catch (error) {
        draw();
        throw error;
      }
    } else draw();
    return;
  }
  if (value.last) {
    const n = value.item,
      r = value.last;
    try {
      const properties = gestureProperties(
        writtenNode(n),
        r,
        value.handle && !slotResize(value) ? value.handle : null,
        { wholePixels: guideSettings.wholePixels !== false },
      );
      if (slotResize(value))
        Object.assign(
          properties,
          slotResizeProperties(value, { wholePixels: guideSettings.wholePixels !== false }),
        );
      if (!Object.keys(properties).length) {
        draw();
        return;
      }
      const allocation = value.handle && flowResizeAllocation(n);
      if (
        generatedControl(n) ||
        ['definition', 'template'].includes(editSelection?.mode) ||
        !(allocation && allocation.node !== n)
      ) {
        writeNodeProperties(n, properties, { after: () => explainAnimatedBase(n, properties) });
        return;
      }
      // D31 também quando o tamanho reservado no stack muda junto (DES-26).
      withCopyChoice(() => {
        assertGroupSharedConsent([
          { node: n, properties },
          { node: allocation.node, properties: { size: allocation.size } },
        ]);
        confirmMove(
          value,
          combineEditPatches(
            localPropertiesPatch(doc(), n, properties),
            allocation.node.editable
              ? [{ path: [...allocation.node.path, 'size'], value: allocation.size }]
              : localPropertiesPatch(doc(), allocation.node, { size: allocation.size }),
          ),
        );
      });
    } catch (error) {
      draw();
      throw error;
    }
  } else draw();
});
function resizeRatio(gesture, event) {
  if (!gesture.handle || !event.shiftKey || !(gesture.item.w > 0 && gesture.item.h > 0)) return false;
  if (!allowsAutomaticRatio(writtenNode(gesture.item), gesture.locks)) return false;
  return gesture.item.w / gesture.item.h;
}
// D31 na edição em grupo: a mesma pergunta, uma vez, se algum controle grava em override
// de definição usada em vários lugares. Erro de cópia fica para a gravação de verdade.
function assertGroupSharedConsent(entries) {
  if (sharedConsentGiven() || ['definition', 'template'].includes(editSelection?.mode)) return;
  const shared = entries
    .filter(({ properties }) => Object.keys(properties).length)
    .map(({ node, properties }) => {
      try {
        const plan = provedPropertiesPatch(doc(), node, properties);
        return { node, plan, uses: plan?.scope === 'override' ? declarationUseCount(doc(), node) : 0 };
      } catch {
        return { node, uses: 0 };
      }
    })
    .filter(row => row.uses > 1);
  if (!shared.length) return;
  throw sharedEditError({
    uses: Math.max(...shared.map(row => row.uses)),
    key: shared.map(row => row.plan.key).join(', '),
    document: doc(),
    names: shared.map(row => (row.node.runtimeName || row.node.name) + ' · ' + row.uses + ' usos'),
  });
}
// Mover vários controles de uma vez, pelo mouse ou pelas setas: um único passo de desfazer.
// Só o mouse pede pixels inteiros: a seta já anda em pixels inteiros e não arredonda o que está escrito.
function commitGroupMove(items, delta, { wholePixels = false } = {}) {
  withCopyChoice(() => {
    const entries = items.map(node => ({
      node,
      properties: gestureProperties(node, { ...node, x: node.x + delta.x, y: node.y + delta.y }, null, {
        wholePixels,
      }),
    }));
    assertGroupSharedConsent(entries);
    const patches = entries.map(({ node, properties }) =>
      Object.keys(properties).length ? localPropertiesPatch(doc(), node, properties) : [],
    );
    doc().editMany(combineEditPatches(...patches));
    editedIn(doc());
    changed();
    renderTree();
    renderInspector();
    draw();
    followSelection();
  });
}
const groupBlockedMessage =
  'Parte da seleção pertence a Grid/Stack. Selecione todos os filhos para mover o contêiner; para mover apenas alguns, use o menu do controle e desagrupe explicitamente.';
// Setas com vários selecionados: a sessão acumula um deslocamento em pixels e grava uma vez.
function groupNudgeState() {
  const members = lastScene.items.filter(n => multiSelection.has(n.key)),
    resolved = resolveMultiDragTargets(members, resolvePreviewSelectionTarget);
  if (resolved.blocked.length) throw Error(groupBlockedMessage);
  const items = resolved.targets;
  if (!items.length) return null;
  const owner = doc(),
    revision = owner.revision,
    keys = [...multiSelection].join('|'),
    scene = lastScene,
    bounds = selectionBounds(items),
    locks = selectionLocks(items),
    limited = value => {
      const result = constrainGesture(
        bounds,
        { ...bounds, x: bounds.x + value[0], y: bounds.y + value[1] },
        locks,
      );
      if (result.blocked) throw Error(gestureLockMessage(result.blocked.property, result.blocked.value));
      return { x: result.rect.x - bounds.x, y: result.rect.y - bounds.y };
    };
  return {
    target: { key: 'group:' + keys },
    offset: [0, 0],
    valid: () => doc() === owner && owner.revision === revision && [...multiSelection].join('|') === keys,
    start: () => stopPreparation(),
    preview: value => {
      const delta = limited(value);
      preview.draw(
        transformSceneMany(
          scene,
          items.map(item => ({ item, dx: delta.x, dy: delta.y })),
        ),
        { ...preview.options },
      );
    },
    restore: () => {},
    redraw: () => draw(),
    commit: value => commitGroupMove(items, limited(value)),
  };
}
function explainAnimatedBase(node, properties) {
  for (const property of ['offset', 'size']) {
    const reference = properties[property] && listedAnimations(node, property, registry)[0];
    if (reference) return toast(animatedBaseMessage(property, reference));
  }
}
// A explicação sai uma vez por gesto, na primeira tentativa de mudar o eixo travado.
function explainGestureLock(blocked) {
  if (!blocked || !drag || drag.lockExplained) return;
  drag.lockExplained = true;
  toast(gestureLockMessage(blocked.property, blocked.value));
}
const slotResize = gesture =>
  !!gesture.handle &&
  slotComponent(gesture.item) === gesture.item &&
  (gesture.last.w !== gesture.item.w || gesture.last.h !== gesture.item.h);
// Com pixels inteiros (D77), o slot grava o tamanho arredondado, como gestureProperties faz no
// resto do canvas: fora do zoom de 100% o ponteiro anda em frações de pixel (DES-27).
function slotResizeProperties({ item, raw, last }, { wholePixels = false } = {}) {
  const size = wholePixels ? [Math.round(last.w), Math.round(last.h)] : [last.w, last.h];
  // Arredondado de volta ao tamanho de antes, o gesto não grava nada nem cria passo de desfazer.
  if (size[0] === item.w && size[1] === item.h) return {};
  const component = resizedComponent(item, raw, size),
    properties = { size };
  for (const key of ['$cell_image_size', '$item_renderer_panel_size', '$item_renderer_size'])
    properties[key] = component[key];
  if (item.editable && component.controls) properties.controls = component.controls;
  // `size` dinâmico continua apontando para o parâmetro que acabou de mudar.
  if (gestureLocks(writtenNode(item)).size.some(Boolean)) delete properties.size;
  return properties;
}
function persistedScene(target = doc(), text = target.text) {
  const fresh = new Document({ text, name: target.name }),
    freshRegistry = new Registry();
  attachNamespace(fresh.data, assets.contextNamespaces?.get(target.path));
  const dependencies = registry.documents
    .filter(d => d !== target.data)
    .map(data => {
      const source = documents.find(d => d.data === data) || assets.documentSources.get(data);
      const fallback = () => {
        const value = structuredClone(data);
        attachNamespace(value, data.namespace);
        return value;
      };
      if (!source?.text) return fallback();
      const copy = new Document({ text: source.text, name: source.name });
      if (!copy.valid) return fallback();
      attachNamespace(copy.data, data.namespace);
      return copy.data;
    });
  freshRegistry.set([fresh.data, ...dependencies]);
  const root =
    target === doc() && rootCandidates(fresh.data, freshRegistry).some(n => n.name === rootName)
      ? rootName
      : chooseRoot(fresh.data, target.name, freshRegistry);
  return layout(
    fresh.data,
    root,
    freshRegistry,
    Number($('width').value),
    Number($('height').value),
    effectiveGlobals(),
    { ...layoutOptions(), nodeOverrides: new Map() },
  );
}
function applyReparent(owner, result, original) {
  const candidate = new Document({ text: owner.text, name: owner.name });
  candidate.editMany(result.patches);
  const scene = persistedScene(owner, candidate.text),
    normalize = path => JSON.stringify((path || []).map(p => (typeof p === 'string' ? p.split('@')[0] : p))),
    destination = normalize(result.destination.path);
  const detached = scene.items.find(
    n => n.runtimeName === result.name.split('@')[0] && normalize(n.parent?.path) === destination,
  );
  if (geometryDifference(original, detached))
    throw Error(
      'O JSON reconstruído não preservou a posição/tamanho. Operação cancelada; o documento original foi mantido.',
    );
  owner.editMany(result.patches);
  editedIn(owner);
  lastStructuralDocument = owner;
  lastStructuralOperation = {
    tipo: 'desagrupar',
    controle: result.name,
    paiAnterior: original.parent.key,
    paiNovo: result.destination.key,
    validadoDoJSON: true,
    antes: traceNode(original),
    depois: traceNode(detached),
  };
  selected = null;
  editSelection = null;
  previewClick = null;
  changed();
  const current = lastScene.items.find(
    n => n.runtimeName === result.name.split('@')[0] && normalize(n.parent?.path) === destination,
  );
  if (current) selectItem(current);
}
// O layout passa a decidir a posição; a seleção segue o controle dentro dele.
function reattachControl(node, container) {
  const owner = doc(),
    name = node.runtimeName || node.name,
    destination = container.runtimeName || container.name;
  owner.editMany(reattachToContainerPatch(owner, node, container));
  editedIn(owner);
  lastStructuralDocument = owner;
  lastStructuralOperation = {
    tipo: 'anexar',
    controle: name,
    paiNovo: container.key,
    antes: traceNode(node),
  };
  selected = null;
  editSelection = null;
  previewClick = null;
  changed();
  const current = lastScene.items.find(
    n => (n.runtimeName || n.name) === name && (n.parent?.runtimeName || n.parent?.name) === destination,
  );
  if (current) selectItem(current);
}
const exportAudits = new WeakMap();
const vanillaRelatives = () =>
  new Set(
    [...assets.sources.values()].filter(s => s.role === 'vanilla').flatMap(s => s.files.map(f => f.relative)),
  );
// O que falta no catálogo do pack aberto, já considerando o texto das abas.
function registrationIssues() {
  const project = openPack(assets);
  if (!project) return [];
  const warning = message => ({ message, severity: 'warning', path: [], offset: 0 });
  try {
    const registration = uiRegistration(
        project.files,
        project.texts.map(row => ({
          ...row,
          text: documents.find(d => d.path === row.path)?.text ?? row.text,
        })),
        vanillaRelatives(),
      ),
      inUi = registration.missing.filter(f => isUiDefinitionFile(f.relative)),
      outside = registration.missing.filter(f => !inUi.includes(f));
    return [
      ...(inUi.length
        ? [
            warning(
              'UI nova fora de ui/_ui_defs.json. Exportar o pack registra na cópia exportada: ' +
                inUi.map(f => f.relative).join(', '),
            ),
          ]
        : []),
      ...(outside.length
        ? [
            warning(
              'Arquivos fora de ui/ ainda não registrados em ui/_ui_defs.json: ' +
                outside.map(f => f.relative).join(', '),
            ),
          ]
        : []),
    ];
  } catch (error) {
    return [warning(error.message)];
  }
}
function auditExport(target) {
  if (!target.valid) return;
  const fresh = persistedScene(target),
    issues = auditSceneGeometry(fresh).map(({ node, message }) => ({
      message,
      severity: 'warning',
      path: [],
      offset: 0,
    }));
  for (const data of registry.documents) {
    const source = documents.find(row => row.data === data);
    if (source && source !== target && !source.valid)
      issues.push({
        message:
          'Arquivo aberto ' +
          source.name +
          ' contém JSON inválido; a auditoria usa sua última estrutura válida carregada.',
        severity: 'warning',
        path: [],
        offset: 0,
      });
  }
  const native = auditNativeDocument(target, registry, assets);
  for (const issue of native.issues) issues.push(issue);
  issues.push(...registrationIssues());
  let baseline = [];
  try {
    baseline = persistedScene(target, target.saved).items;
  } catch {}
  for (const { item, name, introduced } of templateRequirementChanges(fresh.items, baseline))
    issues.push({
      message:
        (item.runtimeName || item.name) +
        ': parâmetro de template ' +
        name +
        ' não existe no escopo dos ancestrais. ' +
        (introduced
          ? 'Introduzido nesta edição; configure-o antes de exportar.'
          : 'Já presente no arquivo de origem; pode exigir contexto externo.'),
      severity: introduced ? 'error' : 'warning',
      path: item.path || [],
      offset: target.offset(item.path || []),
    });
  if (target === doc()) {
    const freshByKey = new Map(fresh.items.map(n => [n.key, n]));
    for (const n of lastScene.items) {
      const other = freshByKey.get(n.key);
      if (other && geometryDifference(n, other))
        issues.push({
          message:
            (n.runtimeName || n.name) +
            ': a geometria exibida difere do JSON reconstruído sem overrides de prévia.',
          severity: 'warning',
          path: [],
          offset: 0,
        });
    }
    if (
      lastScene.items.some(n =>
        Object.keys(n.value).some(k => k.startsWith('_editor') && n.value[k] !== undefined),
      )
    )
      issues.push({
        message:
          'Há transformações somente de prévia. Aplique-as à textura/JSON para exportar o mesmo resultado visual.',
        severity: 'warning',
        path: [],
        offset: 0,
      });
  }
  exportAudits.set(target, { text: target.text, issues });
  return issues;
}
function mergePatchValue(a, b) {
  if (Array.isArray(a) && Array.isArray(b))
    return Array.from({ length: Math.max(a.length, b.length) }, (_, i) =>
      a[i] && b[i] && typeof a[i] === 'object' && typeof b[i] === 'object'
        ? mergePatchValue(a[i], b[i])
        : i in b
          ? b[i]
          : a[i],
    );
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const out = { ...a };
    for (const [key, value] of Object.entries(b))
      out[key] = key in out ? mergePatchValue(out[key], value) : value;
    return out;
  }
  return b;
}
function combineEditPatches(...groups) {
  const merged = [];
  for (const patch of groups.flat()) {
    const prior = merged.find(p => keyOf(p.path) === keyOf(patch.path));
    if (prior) prior.value = mergePatchValue(prior.value, patch.value);
    else merged.push(patch);
  }
  return merged.sort((a, b) => a.path.length - b.path.length);
}
function confirmMove(value, patches) {
  doc().editMany(patches);
  lastEditedDocument = doc();
  lastEditedContext = doc();
  changed();
}
function childLayoutMenu(e) {
  const hit = pickPreviewHit(e),
    context = resolvePreviewSelectionTarget(hit)?.layoutContext;
  if (!context) return false;
  const child = context.child,
    container = context.container,
    owner = doc(),
    version = owner.text;
  const dialog = document.createElement('dialog');
  dialog.className = 'operation-preview';
  dialog.setAttribute('aria-label', 'Editar filho do layout');
  const title = document.createElement('h2');
  title.textContent = 'Este elemento pertence a um ' + (context.kind === 'grid' ? 'Grid' : 'Stack Panel');
  const close = () => {
    dialog.close();
    dialog.remove();
  };
  const action = (label, run) =>
    button(label, () => {
      close();
      if (doc() !== owner || owner.text !== version) {
        draw();
        return;
      }
      run();
    });
  const ambiguous = hit !== child,
    explain = document.createElement('p');
  explain.textContent = [
    hit.runtimeName || hit.name,
    child.runtimeName || child.name,
    container.runtimeName || container.name,
  ]
    .filter((name, i, list) => i === 0 || name !== list[i - 1])
    .join(' → ');
  const detach = action(ambiguous ? 'Desagrupar a célula inteira' : 'Desagrupar este elemento', () =>
    applyReparent(owner, detachFlowPatch(owner, context, child), child),
  );
  detach.disabled = context.generated;
  detach.title = context.generated
    ? 'Instância gerada por coleção/factory: edite a coleção ou o template.'
    : '';
  dialog.append(
    title,
    explain,
    action('Selecionar este elemento individualmente', () => selectItem(hit)),
  );
  if (ambiguous) {
    const imageOnly = action(
      hit.value.type === 'image' ? 'Desagrupar somente a imagem' : 'Desagrupar somente este controle',
      () => applyReparent(owner, detachNestedControlPatch(owner, hit), hit),
    );
    imageOnly.disabled = context.generated;
    dialog.append(imageOnly);
  }
  dialog.append(
    detach,
    action('Selecionar contêiner inteiro', () => selectItem(container)),
    action('Cancelar', () => draw()),
  );
  dialog.addEventListener('cancel', () =>
    queueMicrotask(() => {
      dialog.remove();
      draw();
    }),
  );
  document.body.append(dialog);
  dialog.showModal();
  return true;
}
$('canvas').ondblclick = safe(e => {
  if ($('interact').checked) return;
  const hit = previewCandidates(preview.point(e), { bounds: true, components: false })[0] || null,
    context = resolvePreviewSelectionTarget(hit)?.layoutContext,
    unit = hit && componentFor(hit);
  if (context) {
    internalScope = { document: doc(), key: context.container.key, layout: true };
    preview.components = false;
    selectItem(context.child);
    toast(
      'Editando filhos de ' +
        (context.container.runtimeName || context.container.name) +
        ' · arraste para reorganizar; Esc sai.',
    );
    return;
  }
  if (unit && ['button', 'toggle', 'dropdown'].includes(unit.value.type)) {
    internalScope = { document: doc(), key: unit.key };
    preview.components = false;
    selectItem(unit);
    toast(
      'Edição interna de ' +
        unit.runtimeName +
        ' · clique no texto ou imagem; Esc sai. Alterações herdadas usam override local.',
    );
    return;
  }
  if (unit) selectItem(unit);
});
$('canvas').onpointercancel = () => {
  animationTools?.endPreviewGesture(true);
  cancelAnimationFrame(dragFrame);
  dragFrame = 0;
  drag = null;
  interactions.cancel();
  draw();
};
installPreviewPan($('viewport'), {
  camera: () => previewCamera.current?.camera,
  move(x, y) {
    zoomChosen = true;
    previewCamera.pan(x, y);
    positionViewportResizeHandle();
  },
  context: safe(showContextMenu),
});
const dependencyTools = new DependencyTools({
  selection: () => ({
    document: editDoc(),
    path: editPath(),
    node: lastScene.items.find(n => n.key === keyOf(selected)),
  }),
  write: writeNodeProperties,
  changed,
  trace: key => {
    traceKey = key;
    draw();
  },
});
let guideSettings = { enabled: true, show: true, sensitivity: 5, wholePixels: true };
try {
  const stored = JSON.parse(localStorage.getItem('bedrock-smart-guides'));
  if (stored && typeof stored.enabled === 'boolean')
    guideSettings = {
      ...guideSettings,
      ...stored,
      sensitivity: Math.max(1, Math.min(12, Number(stored.sensitivity) || 5)),
    };
} catch {}
function openGuideSettings() {
  const d = document.createElement('dialog');
  d.className = 'symbol-browser';
  const title = document.createElement('h2');
  title.textContent = 'Guias e encaixe';
  d.append(title);
  for (const [key, text] of [
    ['enabled', 'Ativar alinhamento inteligente'],
    ['show', 'Mostrar guias'],
    ['wholePixels', 'Desenhar, mover e redimensionar em pixels inteiros'],
  ]) {
    const label = document.createElement('label'),
      input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = guideSettings[key];
    input.onchange = () => {
      guideSettings[key] = input.checked;
      localStorage.setItem('bedrock-smart-guides', JSON.stringify(guideSettings));
    };
    label.append(input, document.createTextNode(text));
    d.append(label, document.createElement('br'));
  }
  const label = document.createElement('label');
  label.textContent = 'Sensibilidade em pixels da tela';
  const input = document.createElement('input');
  input.type = 'number';
  input.min = '1';
  input.max = '12';
  input.value = guideSettings.sensitivity;
  input.onchange = () => {
    guideSettings.sensitivity = Math.max(1, Math.min(12, Number(input.value) || 5));
    localStorage.setItem('bedrock-smart-guides', JSON.stringify(guideSettings));
  };
  label.append(input);
  const note = document.createElement('p');
  note.textContent =
    'Depois de começar o arraste, segure Ctrl para mover livremente, sem encaixe nem guias. Com a ferramenta de desenho, Ctrl vale desde o clique. Shift na alça mantém a proporção.';
  d.append(
    label,
    note,
    button('Fechar', () => {
      d.close();
      d.remove();
    }),
  );
  document.body.append(d);
  d.showModal();
}
var alignmentDialog;
function alignmentMembers() {
  const keys = multiSelection.size ? multiSelection : new Set([editSelection?.key || keyOf(selected)]);
  return selectionRoots(lastScene.items.filter(node => keys.has(node.key)));
}
function alignmentRows(action, options = {}) {
  return alignedOffsets(alignmentMembers(), {
    ...options,
    action,
    viewport: { x: 0, y: 0, w: Number($('width').value), h: Number($('height').value) },
    values: node =>
      animationTools?.active && animationTools.mode.value === 'keyframe'
        ? animationTools.propertyValues(node).offset
        : (writtenNode(node).raw?.offset ?? node.value.offset),
  });
}
function alignmentPreview(action, options) {
  if (!action) {
    draw();
    return;
  }
  const rows = alignmentRows(action, options);
  draw(
    relayoutScene(lastScene, Number($('width').value), Number($('height').value), {
      ...layoutOptions(),
      properties: new Map(rows.map(row => [row.node.key, row.values])),
    }),
  );
}
function applyAlignment(action, options) {
  nudgeController?.flush();
  const rows = alignmentRows(action, options);
  if (!rows.length) return;
  if (animationTools?.active && animationTools.mode.value === 'keyframe') {
    animationTools.writeInspectorBatch(rows);
    return;
  }
  assertAlignmentKeepsValues(rows);
  if (['definition', 'template'].includes(editSelection?.mode)) {
    if (rows.length !== 1) throw Error('Escolha instâncias para posicionar vários controles.');
    writeNodeProperties(rows[0].node, rows[0].values);
    return;
  }
  const context = editingContext?.document === doc() && editingContext.exclusive;
  if (context && contextEditImpact(doc().data, rootName, registry, definitionIndex).length)
    throw Error('Esta raiz é compartilhada. Escolha uma variante antes de posicionar.');
  const identities = alignmentMembers().map(node => contextPathIdentity(node.path)),
    change = planAlignmentEdit(doc(), rows, {
      registry,
      root: rootName,
      width: Number($('width').value),
      height: Number($('height').value),
      globals: effectiveGlobals(),
      options: layoutOptions(),
      context,
    });
  doc().setText(change.after);
  lastEditedDocument = doc();
  lastEditedContext = doc();
  for (const row of rows) previewState.set(doc(), row.node.key, 'offset', undefined);
  changed();
  multiSelection.clear();
  for (const node of lastScene.items)
    if (identities.includes(contextPathIdentity(node.path))) multiSelection.add(node.key);
  renderTree();
  renderInspector();
  draw();
}
function openPositionPanel() {
  if (alignmentDialog?.isConnected) {
    alignmentDialog.querySelector('select')?.focus();
    return;
  }
  nudgeController?.flush();
  alignmentDialog = openAlignmentPanel({
    anchor: guidesButton,
    count: () => alignmentMembers().length,
    translate: text => interfaceLanguage?.t(text) ?? text,
    preview: alignmentPreview,
    apply: (action, options) => withCopyChoice(() => applyAlignment(action, options)),
    guides: openGuideSettings,
    closed: () => {
      alignmentDialog = null;
    },
  });
}
const guidesButton = button('Alinhamento', openPositionPanel);
guidesButton.id = 'smart-guides-settings';
document.querySelector('.viewbar').append(guidesButton);
let contextMenu;
function openAnchors(node, properties) {
  const current = () => lastScene.items.find(n => n.key === node.key);
  return anchorEditor({
    node,
    properties,
    read: () => current()?.value || node.value,
    // Em stack ou grid, o diálogo diz quem decide a posição e avisa quando a âncora não muda nada (INS-013).
    notes: () => {
      const item = current() || node,
        constraints = layoutConstraints(item);
      return (
        constraints && [
          constraintTitle(constraints),
          ...constraintLines(constraints, { dragsContainer: movementOwner(item) !== item }),
        ]
      );
    },
    actions: () => {
      const constraints = layoutConstraints(current() || node);
      return constraints?.kind === 'stack_panel' && !constraints.childAnchors
        ? [
            {
              label: 'Ligar use_child_anchors no contêiner pai',
              run: () => {
                const parent = lastScene.items.find(n => n.key === constraints.parent.key);
                if (!parent) throw Error('Seleção não está mais disponível.');
                writeNodeProperties(parent, { use_child_anchors: true });
              },
            },
          ]
        : [];
    },
    apply: (property, value) => {
      const item = current();
      if (!item) throw Error('Seleção não está mais disponível.');
      const before = item.value[property];
      writeNodeProperties(item, { [property]: value });
      const after = current();
      return after ? anchorEditWarning(after, before, after.value[property]) : '';
    },
  });
}
function showContextMenu(e) {
  contextMenu?.remove();
  const hit = pickPreviewHit(e);
  if (hit && !selectionContains(hit)) selectItem(hit);
  contextMenu = document.createElement('div');
  contextMenu.className = 'canvas-context';
  if (hit) {
    const actions = button('Editar ações e dados', () => {
      contextMenu.remove();
      renderInspector();
      const section = $('inspector').querySelector('.live-actions-inspector');
      if (section) {
        section.open = true;
        section.scrollIntoView({ block: 'nearest' });
      } else actionEditor.open(hit);
    });
    actions.prepend(commandIcon('button'));
    actions.setAttribute('role', 'menuitem');
    contextMenu.append(actions);
  }
  if (hit?.value.texture) {
    const editTexture = button('Editar textura', () => {
      contextMenu.remove();
      return openTextureEditorForNode(hit);
    });
    editTexture.prepend(commandIcon('brush'));
    editTexture.setAttribute('role', 'menuitem');
    contextMenu.append(editTexture);
  }
  const operations = [
    ['Selecionar pai', () => navigateAncestor(-1)],
    ['Selecionar filho', () => navigateAncestor(1)],
    [
      'Mostrar na Hierarquia',
      () => {
        const node = lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected)));
        if (node) {
          renderTree();
          document.querySelector('#tree .active')?.scrollIntoView({ block: 'nearest' });
        }
      },
    ],
    ['Mover antes no contêiner', () => reorderControls(-1)],
    ['Mover depois no contêiner', () => reorderControls(1)],
    [
      'Adicionar → Tooltip / Painel de hover',
      () => {
        if (hit) openHoverPanel(componentFor(hit));
      },
    ],
    [
      'Editar filhos do contêiner',
      () => {
        const context = resolvePreviewSelectionTarget(hit)?.layoutContext;
        if (!context) return;
        internalScope = { document: doc(), key: context.container.key, layout: true };
        preview.components = false;
        selectItem(context.child);
      },
    ],
    ['Opções de desagrupamento', () => childLayoutMenu(e)],
    [
      'Ir para definição de origem',
      () => {
        if (hit) selectEditingDefinition(hit);
      },
    ],
    [
      'Encontrar todas as referências',
      () => {
        if (hit) showDefinitionReferences(hit);
      },
    ],
    [
      'Adicionar propriedade',
      () => {
        if (hit) propertyPanel.add(hit);
      },
    ],
    [
      'Espelhar imagem horizontal (prévia)',
      () => {
        if (!selectedImageNodes().length) throw Error('Selecione uma imagem; transformação não altera JSON.');
        transformImages('_editorFlipX', n => !n.value._editorFlipX);
      },
    ],
    [
      'Espelhar imagem vertical (prévia)',
      () => {
        if (!selectedImageNodes().length) throw Error('Selecione uma imagem.');
        transformImages('_editorFlipY', n => !n.value._editorFlipY);
      },
    ],
    [
      'Rotacionar imagem 90° (prévia)',
      () => {
        if (!selectedImageNodes().length) throw Error('Selecione uma imagem.');
        transformImages('_editorRotation', n => (Number(n.value._editorRotation) || 0) + 90);
      },
    ],
    [
      'Restaurar transformação de prévia',
      () => {
        if (hit) {
          for (const key of [
            '_editorFlipX',
            '_editorFlipY',
            '_editorRotation',
            '_editorScaleX',
            '_editorScaleY',
            '_editorPivot',
          ])
            transformImages(key, undefined);
        }
      },
    ],
    ['Controles sob o cursor', () => showPickList(e)],
    [
      'Selecionar componente',
      () => {
        if (hit) selectItem(componentFor(hit));
      },
    ],
    [
      'Copiar controle',
      () => {
        copySelection();
      },
    ],
    [
      'Colar como filho',
      () => {
        pasteSelection();
      },
    ],
    ['Duplicar', duplicate],
    ['Excluir', remove],
    ['Desfazer', undo],
    ['Refazer', redo],
    ['Agrupar seleção', () => groupSelection()],
    ['Criar stack panel', () => groupSelection(true)],
    ['Desagrupar', ungroupSelection],
    [
      'Ativar na simulação',
      () => {
        if (hit) {
          previewState.reveal(doc(), hit);
          draw();
        }
      },
    ],
    [
      'Ocultar no editor',
      () => {
        if (hit) {
          previewState.set(doc(), hit.key, '_editorHidden', true);
          draw();
        }
      },
    ],
    [
      'Editar definição JSON',
      () => {
        setMode('split');
        const pos = editDoc().offset(editPath());
        editor.dispatch({ selection: { anchor: pos }, effects: codeScrollIntoView(pos, { y: 'center' }) });
      },
    ],
  ];
  operations.push(
    [
      'Aplicar transformação à textura / JSON',
      () => {
        renderInspector();
        const group = [...$('inspector').querySelectorAll('details')].find(d =>
          d.querySelector('summary')?.textContent.startsWith('Transformações'),
        );
        if (group) {
          group.open = true;
          group.scrollIntoView({ block: 'nearest' });
        }
      },
    ],
    [
      'Rotacionar imagem 180° (prévia)',
      () => {
        transformImages('_editorRotation', 180);
      },
    ],
    [
      'Rotacionar imagem 270° (prévia)',
      () => {
        transformImages('_editorRotation', 270);
      },
    ],
    ['Gerenciar dependência', () => dependencyTools.open()],
    ['Variáveis locais', () => dependencyTools.variables()],
    [
      'Desacoplar do layout automático',
      () => {
        const context = resolvePreviewSelectionTarget(hit)?.layoutContext;
        if (!context) throw Error('Selecione um filho de layout automático.');
        applyReparent(doc(), detachFlowPatch(doc(), context, context.child), context.child);
      },
    ],
    [
      'Criar sobrescrita local',
      () =>
        previewPatches(
          doc(),
          localOverridePatch(doc(), hit),
          'Criar sobrescrita local · dependências externas preservadas',
        ),
    ],
  );
  operations.push(
    ['Definir anchor_from', () => openAnchors(hit, ['anchor_from'])],
    ['Definir anchor_to', () => openAnchors(hit, ['anchor_to'])],
    ['Editar ambas as âncoras', () => openAnchors(hit)],
  );
  operations.push(
    ['Animações: abrir timeline', () => animationTools.open(hit)],
    [
      'Animações: criar faixa',
      () => {
        animationTools.open(hit);
        animationTools.newAnimation();
      },
    ],
    [
      'Animações: aplicar existente',
      () => {
        animationTools.open(hit);
        document.querySelector('#animation-list select[aria-label]')?.focus();
      },
    ],
    [
      'Animações: keyframe no tempo atual',
      () => {
        animationTools.open(hit);
        animationTools.insert();
      },
    ],
    [
      'Animações: referências',
      () => {
        animationTools.open(hit);
        animationTools.showUsers();
      },
    ],
  );
  const groups = new Map();
  for (const [label, run] of operations) {
    const category = label.startsWith('Animações:')
      ? 'Animações'
      : /anchor_|âncoras/i.test(label)
        ? 'Âncoras'
        : /imagem|transformação/i.test(label)
          ? 'Transformações'
          : /dependência|variáveis/i.test(label)
            ? 'Dependências'
            : /Agrupar|stack|desagrup|Desacoplar|sobrescrita|filho/i.test(label)
              ? 'Hierarquia'
              : /simulação|Ocultar/i.test(label)
                ? 'Simulação'
                : /cursor|componente|definição/i.test(label)
                  ? 'Inspeção'
                  : 'Editar';
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push([label, run]);
  }
  for (const [name, rows] of groups) {
    const wrap = document.createElement('div');
    wrap.className = 'canvas-submenu';
    const trigger = button(name + '  ›', () => {
      const open = !wrap.classList.contains('open');
      contextMenu.querySelectorAll('.canvas-submenu').forEach(e => e.classList.remove('open'));
      if (open) {
        wrap.classList.add('open');
        positionSubmenu(wrap);
      }
    });
    trigger.setAttribute('aria-haspopup', 'menu');
    const sub = document.createElement('div');
    sub.className = 'submenu-items';
    sub.setAttribute('role', 'menu');
    for (const [label, run] of rows) {
      const b = button(label, () => {
        contextMenu.remove();
        run();
      });
      b.setAttribute('role', 'menuitem');
      b.disabled =
        (!selected && !['Desfazer', 'Refazer'].includes(label)) ||
        (label.startsWith('Colar') && !controlClipboard) ||
        (/Espelhar|Rotacionar|Aplicar transformação/.test(label) && !selectedImageNodes().length);
      sub.append(b);
    }
    wrap.append(trigger, sub);
    wrap.onpointerenter = () => {
      contextMenu.querySelectorAll('.canvas-submenu').forEach(e => e.classList.remove('open'));
      wrap.classList.add('open');
      positionSubmenu(wrap);
    };
    contextMenu.append(wrap);
  }
  contextMenu.setAttribute('role', 'menu');
  document.body.append(contextMenu);
  const r = contextMenu.getBoundingClientRect();
  Object.assign(contextMenu.style, {
    left: Math.max(4, Math.min(e.clientX, innerWidth - r.width - 4)) + 'px',
    top: Math.max(4, Math.min(e.clientY, innerHeight - r.height - 4)) + 'px',
  });
  contextMenu.onkeydown = event => {
    const current = document.activeElement;
    if (event.key === 'Escape') {
      contextMenu.remove();
      return;
    }
    if (event.key === 'ArrowRight') {
      const wrap = current.closest('.canvas-submenu');
      wrap?.classList.add('open');
      if (wrap) {
        positionSubmenu(wrap);
        wrap.querySelector('.submenu-items button:not(:disabled)')?.focus();
      }
    } else if (event.key === 'ArrowLeft') {
      const wrap = current.closest('.canvas-submenu');
      wrap?.classList.remove('open');
      wrap?.querySelector('button')?.focus();
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      const box = current.closest('.submenu-items') || contextMenu,
        buttons = [
          ...box.querySelectorAll(
            box === contextMenu ? ':scope>.canvas-submenu>button' : 'button:not(:disabled)',
          ),
        ],
        i = buttons.indexOf(current);
      buttons[(i + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
    } else return;
    event.preventDefault();
  };
  contextMenu.querySelector('button')?.focus();
}
function positionSubmenu(wrap) {
  const sub = wrap.querySelector('.submenu-items'),
    r = wrap.getBoundingClientRect();
  sub.style.left = r.right + 245 > innerWidth ? '-245px' : '100%';
  sub.style.top = '0';
  const box = sub.getBoundingClientRect();
  sub.style.top = Math.min(0, innerHeight - box.bottom - 5) + 'px';
  sub.style.maxHeight = innerHeight - 10 + 'px';
  sub.style.overflowY = 'auto';
}

function showPickList(event) {
  const list = previewCandidates(preview.point(event)),
    dialog = document.createElement('dialog');
  dialog.className = 'symbol-browser';
  const title = document.createElement('h2');
  title.textContent = 'Controles sob o cursor · Alt+clique alterna';
  dialog.append(title);
  for (const n of list)
    dialog.append(
      button(
        (componentFor(n) === n ? 'Componente / controle · ' : 'Filho · ') +
          (n.runtimeName || n.name) +
          ' · ' +
          Math.round(n.w) +
          '×' +
          Math.round(n.h),
        () => {
          selectItem(n);
          dialog.close();
          dialog.remove();
        },
      ),
    );
  dialog.append(
    button('Fechar', () => {
      dialog.close();
      dialog.remove();
    }),
  );
  document.body.append(dialog);
  dialog.showModal();
}
document.addEventListener('pointerdown', e => {
  if (contextMenu && !contextMenu.contains(e.target)) contextMenu.remove();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') contextMenu?.remove();
});
document.addEventListener(
  'keydown',
  safe(async e => {
    if (e.key === 'Escape' && internalScope && !drag) {
      internalScope = null;
      preview.components = true;
      draw();
      return;
    }
    if (e.key === 'Escape' && drag) {
      e.preventDefault();
      cancelAnimationFrame(dragFrame);
      dragFrame = 0;
      drag = null;
      preparationWorker.cancel();
      workerRevision = null;
      draw();
      return;
    }
    // Com um diálogo modal aberto, nada muda por trás dele: a pessoa ainda está decidindo. Isso vale
    // também para o layout (Ctrl+B) e para abrir outro arquivo (Ctrl+O).
    const modal = !!document.querySelector('dialog:modal'),
      typing =
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) ||
        e.target.closest('.cm-editor,.monaco-editor,.studio-code-editor') ||
        modal;
    if (e.defaultPrevented) return;
    if (animationTools?.active && !typing && e.target.closest('#viewport')) {
      animationTools.keydown(e);
      if (e.defaultPrevented) return;
    }
    // Esc limpa a seleção múltipla de onde estiver, e a de um controle só quando o foco está na
    // prévia ou em lugar nenhum: em outro painel, Esc é desse painel (UX-33).
    if (
      !typing &&
      e.key === 'Escape' &&
      (multiSelection.size || (selected && (e.target === document.body || e.target.closest?.('#viewport'))))
    ) {
      e.preventDefault();
      clearPreviewSelection();
      return;
    }
    const action = shortcutAction(e);
    if (!modal && action === 'panels') {
      e.preventDefault();
      workspace.toggleSidebars();
    } else if ((!modal || localization?.dialog.open) && (action === 'save' || action === 'saveAs')) {
      e.preventDefault();
      if (e.repeat) return;
      // With Localization open the shortcut is about its file, wherever the focus is inside it.
      if (localization?.dialog.open) await localization.saveFromKey();
      else await (action === 'saveAs' ? saveDocumentAs() : save());
    } else if (!modal && action === 'open') {
      e.preventDefault();
      await openJSON();
    } else if (!modal && action === 'close') {
      e.preventDefault();
      if (!e.repeat) closeTab(active);
    } else if ((!typing || documentHistoryField(e.target)) && (action === 'undo' || action === 'redo')) {
      e.preventDefault();
      // Ctrl+Shift+Z refaz, como Ctrl+Y.
      if (action === 'redo') redo();
      else undo();
    } else if (!typing && (action === 'copy' || action === 'cut' || action === 'paste')) {
      e.preventDefault();
      if (action === 'paste') pasteSelection();
      else copySelection(action === 'cut');
    } else if (!typing && action === 'duplicate') {
      e.preventDefault();
      duplicate();
    } else if (!modal && action === 'suggestions') {
      e.preventDefault();
      $('code-completion').click();
    } else if (
      !typing &&
      !inGame &&
      !e.altKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) &&
      !e.target.closest('dialog,.studio-command-menu,.studio-draw-tools,.animation-track-scroll,#tree')
    ) {
      // Com vários selecionados, as setas movem o grupo (DES-09); na Animação, só o ativo (INS-016).
      const node =
        multiSelection.size > 1 && !animationTools?.active
          ? { key: 'group:' + [...multiSelection].join('|'), group: true }
          : lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected)));
      if (!node) return;
      e.preventDefault();
      nudgeController?.press(e.key, node, e.repeat);
    } else if (!typing && action === 'remove') {
      e.preventDefault();
      remove();
    }
  }),
);
// Pedido de fechar: confirma o que está só na tela antes de responder se há o que perder.
window.studio.onCloseRequest(async () => {
  const t = text => interfaceLanguage?.t(text) ?? text;
  // Aplicar um texto pode pedir confirmação: isso fica para o Salvar e fechar.
  confirmPendingEdits({ explicit: false });
  textureEditor.finishGesture();
  const work = syncUnsavedWork();
  await recoveryWriter.flush();
  return {
    dirty: work.any,
    message: t('Há alterações não salvas.'),
    detail: [unsavedSummary(work, t), t('Salve, descarte as alterações desta sessão ou continue editando.')]
      .filter(Boolean)
      .join('\n\n'),
    buttons: [t('Salvar e fechar'), t('Descartar e fechar'), t('Continuar editando')],
  };
});
window.studio.onSaveClose(
  safe(async () => {
    if (!(await saveUnsavedWork({ stopOnCancel: true }))) return;
    await recoveryWriter.clear();
    syncUnsavedWork();
    await documentHistory.flush();
    await window.studio.closeSaved();
  }),
);
window.studio.onDiscardClose(async () => {
  try {
    await recoveryWriter.stop();
  } finally {
    await window.studio.closeDiscarded();
  }
});

addDocument({ name: 'bem_vindo.json', text: JSON.stringify(demo, null, 2) });
const welcomeDocument = documents.at(-1);
// Sem a base vanilla, o exemplo do jogo não resolve: o de boas-vindas intacto vira o que se
// sustenta sozinho, sem entrar no Desfazer nem contar como alteração (UX-18).
function adaptWelcome(vanillaMissing) {
  const target = welcomeDocument;
  if (!vanillaMissing || !documents.includes(target) || target.dirty || target.undoStack.length) return;
  target.text = target.saved = JSON.stringify(standaloneDemo, null, 2);
  target.prepared = undefined;
  target.update();
  if (target === editDoc()) syncCode();
}
async function openDraftProject(draft, file, options) {
  const context = draft.projectFolder ?? (file ? await window.studio.context(file) : null);
  if (context && !assets.sources.has(context.id || context.root)) await openFolder(context, options);
}
const draftRestorers = {
  async document(draft) {
    const { value, saved, recoveredPath } = draftDocument(draft);
    // A aba do rascunho vem logo depois: abrir a primeira UI do pack só criaria uma aba a mais.
    await openDraftProject(draft, value.path, { follow: false });
    await prepareOpen(() => {
      addDocument(value);
      Object.assign(doc(), {
        saved,
        recovered: true,
        recoveredPath,
        recoveryId: draft.id,
        contextProject: draft.contextProject ?? null,
      });
    });
  },
  async language(draft) {
    await openDraftProject(draft, draft.linked ? draft.path : null);
    await localization.restoreDraft(draft);
  },
  texture(draft) {
    const [entry] = textureEditor.restoreDrafts([draft]);
    if (!entry) throw Error('Feche um rascunho de textura antes de restaurar outro.');
    entry.recoveryId = draft.id;
    textureEditor.openDraft(entry.key);
  },
};
const fileInUse = file =>
  !!file &&
  [...documents, ...(localization?.documents.values() || [])].some(open => open.path === file && open.dirty);
async function restoreDraft({ id, path }) {
  const draft = await window.studio.recovery({ action: 'restore', id, link: !fileInUse(path) });
  await draftRestorers[draft.kind](draft);
  recoveryWriter.adopt(id);
  recover();
  syncUnsavedWork();
  render();
}
// Rascunhos do formato antigo só saem do navegador depois de confirmados no disco.
async function migrateLegacyDrafts() {
  const { drafts, keys, broken } = legacyDrafts(localStorage);
  if (drafts.length) await window.studio.recovery({ action: 'import', drafts });
  for (const key of keys) localStorage.removeItem(key);
  if (broken.length) toast('Alguns rascunhos antigos não puderam ser lidos. Eles continuam guardados.');
}
// A lista sai antes de qualquer edição desta sessão: só o que sobrou de antes é oferecido.
async function leftoverDrafts() {
  try {
    await migrateLegacyDrafts();
    const { drafts, damaged, damagedFolder } = await window.studio.recovery({ action: 'list' });
    if (damaged) toast('Rascunho danificado separado em ' + damagedFolder);
    return drafts;
  } catch (error) {
    toast('Não foi possível ler os rascunhos guardados: ' + error.message);
    console.error(error);
    return [];
  }
}
function offerDrafts(drafts) {
  if (!drafts.length) return;
  let restored = false;
  openRecoveryDialog({
    drafts,
    locale: appLocale(settings.values),
    translate: text => interfaceLanguage?.t(text) ?? text,
    restore: async draft => {
      await restoreDraft(draft);
      restored = true;
    },
    discard: ids => window.studio.recovery({ action: 'remove', ids }),
    finished: () => {
      if (restored) toast('Rascunhos restaurados. Salve para concluir a recuperação.');
    },
  });
}
// Exposes no filesystem capability; used by the local automated integration test.
// Pasta salva que não abriu, como disco externo desconectado. Sem esta linha, o aviso voltaria a cada abertura
// e a pessoa não teria como tirar a pasta da lista.
let unavailableSources = [];
function unavailableSourceRow(source) {
  const row = document.createElement('div'),
    name = document.createElement('span'),
    state = document.createElement('strong');
  row.className = 'source-row';
  state.textContent = 'Indisponível';
  name.append('EXTRA · ', state, '\n' + source.root + (source.mount ? '\nPrefixo: ' + source.mount : ''));
  row.append(
    name,
    button('Remover', async () => {
      await window.studio.removeSource(source.root);
      unavailableSources = unavailableSources.filter(other => other.root !== source.root);
      refreshResources();
    }),
  );
  return row;
}
function refreshResources() {
  $('source-precedence').textContent = sourcePrecedence();
  const layered = [...assets.sources.values()].sort((a, b) => sourceLayer(a.role) - sourceLayer(b.role));
  $('source-list').replaceChildren(
    ...unavailableSources.map(unavailableSourceRow),
    ...layered.map(source => {
      const row = document.createElement('div');
      row.className = 'source-row';
      const name = document.createElement('span');
      name.textContent =
        (source.role === 'vanilla' ? 'VANILLA' : source.role === 'extra' ? 'EXTRA' : 'PROJETO') +
        ' · ' +
        (source.label || source.root) +
        '\n' +
        source.root +
        (source.mount ? '\nPrefixo: ' + source.mount : '');
      row.append(name);
      if (source.packLinks?.resource) {
        const packs = document.createElement('details'),
          summary = document.createElement('summary');
        summary.textContent = 'RP ↔ BP · ' + source.packLinks.links.length;
        packs.append(summary);
        for (const pack of source.packLinks.links) {
          const label = document.createElement('p');
          label.textContent = pack.label + ' · ' + pack.uuid + ' · ' + pack.version;
          label.title = pack.root + ' · ' + pack.association;
          packs.append(label);
        }
        for (const issue of source.packLinks.issues) {
          const note = document.createElement('p');
          note.textContent =
            (issue.kind === 'ambiguous'
              ? 'UUID duplicado'
              : issue.kind === 'version'
                ? 'Versão incompatível'
                : issue.kind === 'invalid'
                  ? 'UUID inválido'
                  : 'Dependência ausente') +
            ' · ' +
            issue.uuid;
          note.title = (issue.paths || [issue.path]).filter(Boolean).join('\n');
          packs.append(note);
        }
        if (source.packLinks.truncated) {
          const note = document.createElement('p');
          note.textContent = 'Limite de busca de packs atingido.';
          packs.append(note);
        }
        row.append(packs);
      }
      const hidden = unreadLinks(assets.sources.values()).filter(link => source.links?.includes(link));
      if (hidden.length) {
        const links = document.createElement('details'),
          summary = document.createElement('summary');
        links.className = 'source-links';
        links.open = true;
        summary.textContent = 'Links não lidos · ' + hidden.length;
        links.append(summary);
        for (const link of hidden) {
          const note = document.createElement('p');
          note.textContent = linkNote(link);
          links.append(note);
          if (link.kind === 'folder')
            links.append(
              button('Adicionar esta pasta', async () => {
                await openFolder(
                  await window.studio.addSource({
                    link: { source: source.id, relative: link.relative },
                  }),
                );
              }),
            );
        }
        row.append(links);
      }
      if (source.role === 'extra')
        row.append(
          button('Remover', async () => {
            await window.studio.removeSource(source.id);
            assets.remove(source.id);
            imported = assets.documents;
            refreshResources();
            renderFiles();
            render();
          }),
        );
      return row;
    }),
  );
  const current = assets.locale;
  $('locale').replaceChildren(...[...assets.languages.keys()].sort().map(key => new Option(key, key)));
  $('locale').value = current;
  $('resource-status').textContent = assets.project
    ? 'Pack atual: ' + assets.root
    : 'Abra um pack para adicionar imagens e exportar o projeto, ou crie um com Novo pack, na tela Início.';
}
const archiveButton = button('Abrir ZIP / MCPACK / MCADDON', async () => {
  archiveButton.disabled = true;
  try {
    const source = await window.studio.archive();
    if (source?.kind === 'behavior') externalDataPanel.open(source);
    else await openFolder(source);
    if (source?.role === 'archive')
      toast(
        packIssues()[0]?.message ??
          window.studio.archiveCopyNotice?.() ??
          'Pack importado como cópia de trabalho: Salvar grava nela e o arquivo original não muda. Para gerar o pack, use Exportar pack como ZIP / MCPACK em Recursos.',
      );
  } finally {
    archiveButton.disabled = false;
  }
});
archiveButton.id = 'archive';
$('folder').after(archiveButton);
// O menu já se chama Recursos: o item diz o que abre, como o título do diálogo (UX-09).
const resourcesButton = button('Recursos e caminhos', () => {
  refreshResources();
  $('resource-dialog').showModal();
});
resourcesButton.id = 'resources';
linkNotice.onclick = () => resourcesButton.click();
$('samples').after(resourcesButton);
const reloadResourcesButton = button('Recarregar recursos', reloadResources);
reloadResourcesButton.id = 'reload-resources';
resourcesButton.after(reloadResourcesButton);
const explorerReload = button('', reloadResources, 'explorer-reload');
explorerReload.id = 'explorer-reload-resources';
explorerReload.title = explorerReload.ariaLabel = 'Recarregar recursos';
explorerReload.replaceChildren(commandIcon('refresh'));
$('filecount').after(explorerReload);
const localeLabel = document.createElement('label');
localeLabel.textContent = 'Idioma ';
const locale = document.createElement('select');
locale.id = 'locale';
localeLabel.append(locale);
document.querySelector('.viewbar').append(localeLabel);
locale.onchange = () => {
  assets.locale = locale.value;
  render();
};
const vanillaLibraryPanel = new VanillaLibraryPanel({
  translate: text => interfaceLanguage?.t(text) ?? text,
  activate: async source => {
    for (const s of [...assets.sources.values()]) if (s.role === 'vanilla') assets.remove(s.id || s.root);
    await openFolder(source);
    vanillaBaseNotice.hide();
  },
});
const vanillaBaseNotice = new VanillaBaseNotice({
  choose: async () => {
    const source = await window.studio.vanillaBase({ action: 'choose' });
    if (!source) return false;
    await assets.add(source);
    imported = assets.documents;
    $('filecount').textContent = assets.files.length + ' arquivos';
    refreshResources();
    renderFiles();
    render();
    return true;
  },
  install: () => vanillaLibraryPanel.open(),
});
$('resource-dialog').append(
  button('Biblioteca Vanilla · GitHub / ZIP / pasta', () => vanillaLibraryPanel.open()),
);
bind('close-resources', () => $('resource-dialog').close());
bind('add-source', async () => {
  const source = await window.studio.addSource({ mount: $('source-mount').value });
  if (source) await openFolder(source);
});
bind('import-image', async () => {
  const result = await window.studio.importImage({
    project: assets.project,
    relative: $('custom-image-path').value,
  });
  if (result) {
    await openFolder(result.folder);
    if (selected) writeSelected({ texture: result.texture });
    toast('Imagem adicionada: ' + result.texture);
  }
});
// O pack é relido antes do resumo abrir, e até lá o segundo clique de um duplo clique ainda chega aqui.
let exporting = false;
function singleExport(run) {
  return async () => {
    if (exporting) return;
    exporting = true;
    try {
      await run();
    } finally {
      exporting = false;
    }
  };
}
// JSON inválido recusa a exportação. A lista fica no resumo, que não some como o aviso rápido.
async function planExport(build) {
  // Exporta o projeto da aba em foco. Sem a pasta dele, para aqui, em vez de sair com o pack de outra aba.
  await ensureDocumentProject(doc(), { strict: true });
  await refreshProjectIndex();
  try {
    return await build();
  } catch (error) {
    if (!error.exportIssues) throw error;
    await compatibilitySummary(error.exportIssues);
    return null;
  }
}
// Mostra o que vai sair e pede a confirmação. Se a prévia falhar, quem explica é a própria exportação.
async function reviewExport(plan, rows) {
  const contents = await window.studio.exportPreview?.(plan).catch(() => null);
  if (!(await compatibilitySummary(rows, contents))) return null;
  return { ...plan, includeOutside: !!contents?.includeOutside };
}
// A exportação vale pelo que está na tela: abas e traduções ainda não salvas.
const exportTabs = () => [...documents, ...localization.unsaved];
// Arquivos de UI do pack, com o texto das abas: a exportação e a ligação valem pelo que está na tela.
function packUiRows(project) {
  const files = new Map(project.files.map(file => [file.path, file]));
  return project.texts
    .filter(row => files.has(row.path))
    .map(row => ({
      path: row.path,
      relative: files.get(row.path).relative,
      text: documents.find(d => d.path === row.path)?.text ?? row.text,
    }));
}
function exportReport(warnings, tabs = [], files = []) {
  const registration = registrationIssues(),
    repeated = new Set(registration.map(issue => issue.message)),
    project = openPack(assets);
  return [
    ...warnings.map(message => ({ severity: 'warning', message })),
    ...registration,
    ...tabs.flatMap(target =>
      (auditExport(target) || [])
        .filter(issue => !repeated.has(issue.message))
        .map(issue => ({ ...issue, file: target.name })),
    ),
    ...screenLinkNotes(
      project
        ? packUiRows(project)
        : files
            .map(file => ({ ...file, text: file.text ?? documents.find(d => d.path === file.path)?.text }))
            .filter(file => file.text !== undefined),
      vanillaRelatives(),
    ).map(message => ({ severity: 'info', message })),
  ];
}
const folderExportButton = button(
  'Exportar UI e dependências para pasta',
  singleExport(async () => {
    if (!window.studio.exportFolder)
      throw Error('Exportação para pasta está disponível no aplicativo desktop.');
    const plan = await planExport(() => folderExportPlan(doc(), registry, assets, exportTabs())),
      request = plan && (await reviewExport(plan, exportReport(plan.warnings, [], plan.files)));
    if (!request) return;
    const result = await window.studio.exportFolder(request);
    if (result) toast('Pasta exportada: ' + result.path + ' · ' + result.files + ' arquivos');
  }),
);
folderExportButton.id = 'export-folder';
document.querySelector('.commands').append(folderExportButton);
// Arquivo também exporta o pack como ZIP / MCPACK, junto das outras exportações; o botão de
// Recursos continua sendo o mesmo comando (UX-22).
const zipExportButton = button('Exportar pack como ZIP / MCPACK', () => $('export-zip').click());
zipExportButton.id = 'export-zip-menu';
document.querySelector('.commands').append(zipExportButton);
bind(
  'export-zip',
  singleExport(async () => {
    const plan = await planExport(() => projectExportPlan(assets, exportTabs()));
    if (!plan) return;
    const { tabs, ...body } = plan,
      request = await reviewExport(body, exportReport(plan.warnings, tabs));
    if (!request) return;
    const result = await window.studio.exportZip(request);
    if (result) toast('ZIP exportado: ' + result);
  }),
);
$('viewport').title =
  'Ctrl+roda: zoom no cursor · Roda: zoom no Design · Alt+roda: camadas · Botão do meio + arraste: mover câmera · In Game ou Shift+roda: rolar o painel';
$('viewport').addEventListener(
  'wheel',
  e => {
    if (e.target.closest('button,input,select,textarea,details')) return;
    e.preventDefault();
    if (
      $('viewport').classList.contains('panning') ||
      drag ||
      viewportResize ||
      drawControls?.start ||
      marqueeTool?.start
    )
      return;
    const wheelZoom = e.ctrlKey || e.metaKey;
    if (e.altKey && !wheelZoom) {
      const state = peeledLayerKeys(lastScene.items),
        count = peeledLayers.get(doc()) || 0;
      peeledLayers.set(doc(), Math.max(0, Math.min(state.layers.length, count + (e.deltaY > 0 ? 1 : -1))));
      draw(lastScene);
      return;
    }
    if (!wheelZoom && (inGame || $('interact').checked || e.shiftKey)) {
      const delta =
          (e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? $('viewport').clientHeight : 1)) /
          Number($('zoom').value),
        result = scrollPreview(lastScene.items, preview.point(e), delta, scrollStates);
      if (result) {
        if (result.changed) draw();
        return;
      }
      if (e.shiftKey) return;
    }
    const viewport = $('viewport'),
      rect = viewport.getBoundingClientRect(),
      delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? viewport.clientHeight : 1),
      z = previewCamera.zoom(Number($('zoom').value) * Math.exp(-delta * 0.002), {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    if (z) {
      zoomChosen = true;
      setCameraZoomOption(z);
      draw(lastScene);
    }
  },
  { passive: false },
);
const simulationPanel = document.createElement('div');
simulationPanel.id = 'simulation';
simulationPanel.hidden = true;
const inspectorTabs = document.createElement('div');
inspectorTabs.className = 'inspector-tabs';
const inspectorTab = button('Inspector', () => toggleSimulation(false));
inspectorTab.id = 'inspector-tab';
const simulationTab = button('Simular # / $', () => toggleSimulation(true));
simulationTab.id = 'simulation-tab';
inspectorTabs.append(inspectorTab, simulationTab);
const inspectorSearch = new InspectorSearch($('inspector'));
document.querySelector('.right').prepend(inspectorTabs);
document.querySelector('.right').append(simulationPanel);
function toggleSimulation(show) {
  inspectorSearch.bar.hidden = show;
  inspectorSearch.status.hidden =
    show || !inspectorSearch.input.value.trim() || inspectorSearch.status.dataset.results !== '0';
  $('simulation').hidden = !show;
  $('inspector').hidden = show;
  $('asset-preview').hidden = show;
  for (const el of document.querySelectorAll('.right > .section-title')) el.hidden = show;
  simulationTab.classList.toggle('active', show);
  inspectorTab.classList.toggle('active', !show);
  if (show) simulator.refresh();
}
let simulationFrame;
simulator = new Simulation(
  simulationPanel,
  () => ({
    scene: lastScene,
    globals: assets.globals,
    documentText: doc().text,
    documentData: doc().data,
    selectedKeys: multiSelection.size ? [...multiSelection] : [editSelection?.key || keyOf(selected)],
  }),
  () => {
    cancelAnimationFrame(simulationFrame);
    simulationFrame = requestAnimationFrame(() => {
      draw();
      simulator.refreshComputed();
      $('status').textContent =
        'Simulação em tempo real · JSON preservado · ' +
        Object.keys(simulator.values).length +
        ' substituições';
    });
  },
);
simulator.trace = key => {
  traceKey = traceKey === key ? '' : key;
  setMode('split');
  const source = simulator.sourceNode(key),
    target = editDoc(),
    origin =
      source && (source.context === target.data || (source.editable && target === doc()))
        ? findNodeAtLocation(target.tree, source.originPath || source.path)
        : null;
  const matches = occurrences(target.text, key).filter(
    match => !source || (origin && match.from >= origin.offset && match.to <= origin.offset + origin.length),
  );
  if (matches.length)
    editor.dispatch({
      selection: { anchor: matches[0].from, head: matches[0].to },
      effects: codeScrollIntoView(matches[0].from, { y: 'center' }),
    });
  draw();
  toast(
    traceParameter(lastScene, key).length +
      ' controles visíveis usam ' +
      key +
      '. ' +
      matches.length +
      ' ocorrências neste JSON. Definições herdadas podem estar em outro arquivo.',
  );
};
const interactLabel = document.createElement('label');
const interactInput = document.createElement('input');
interactInput.type = 'checkbox';
interactInput.id = 'interact';
interactLabel.append(interactInput, ' Interagir');
document.querySelector('.viewbar').append(interactLabel);
const originalButton = button('Salvar no original', () => save(false, saveTarget(), true));
originalButton.id = 'save-original';
$('save').after(originalButton);
const saveAsButton = button('Salvar como…', () => saveDocumentAs());
saveAsButton.id = 'save-as';
saveAsButton.dataset.shortcut = 'Ctrl+Shift+S';
saveAsButton.title = 'Ctrl+Shift+S';
saveAsButton.dataset.commandIcon = 'save';
$('save').after(saveAsButton);
// Arquivo > Fechar aba, com o mesmo atalho do teclado (UX-17).
const closeTabButton = button('Fechar aba', () => closeTab(active));
closeTabButton.id = 'close-tab';
closeTabButton.dataset.shortcut = 'Ctrl+W';
closeTabButton.dataset.commandIcon = 'fileClose';
document.querySelector('.commands').append(closeTabButton);
// Capture comes first: the menu copies the state of its commands as it opens.
document.addEventListener('toggle', refreshSaveCommands, true);
if (window.studio.platform === 'browser') {
  originalButton.hidden = true;
  saveAsButton.hidden = true;
  $('save').textContent = 'Baixar JSON';
  $('save').title = 'Baixa uma cópia; o arquivo original não é alterado.';
}
const timeline = document.createElement('div');
timeline.className = 'viewbar animation-player-bar';
const animationToggle = button('▶ Animações', () => {
  playback.running = !playback.running;
  playback.enabled = true;
  tickAt = performance.now();
  if (playback.running) scheduleTick();
  draw();
});
animationToggle.id = 'preview-animation-toggle';
// O botão segue playback.running, que a agulha, o editor de animações e o fim natural também mudam (ANIM-42).
watchPlaybackRunning(playback, running => {
  animationToggle.textContent = running ? 'Ⅱ Pausar' : '▶ Animações';
  workspaceChrome?.previewSettings?.refresh();
});
const time = document.createElement('input');
time.id = 'preview-animation-time';
time.type = 'range';
time.min = '0';
time.max = '20';
time.step = '.01';
time.value = '0';
time.title = 'Tempo da animação em segundos';
time.oninput = () => {
  playback.time = Number(time.value);
  playback.enabled = true;
  playback.running = false;
  draw();
};
const eventInput = document.createElement('input');
eventInput.id = 'preview-animation-event';
eventInput.value = playback.event;
eventInput.title = 'Evento da animação, por exemplo screen.enter';
eventInput.onchange = () => {
  playback.event = eventInput.value;
  delete playback.eventBatch;
  delete playback.eventClocks;
  playback.time = 0;
  draw();
};
let tickAt = 0,
  animationFrame = 0;
function scheduleTick() {
  if (!animationFrame) animationFrame = requestAnimationFrame(tick);
}
function tick(now) {
  animationFrame = 0;
  if (!playback.running) return;
  advanceTimeline(playback, Math.max(0, (now - tickAt) / 1000));
  tickAt = now;
  time.max = Math.max(20, playback.duration || 20);
  time.value = playback.time;
  const scene = currentLayout();
  if (
    scene !== lastScene ||
    updatePaintAnimations(scene, registry, playback) ||
    animationTools?.previewActive ||
    canProjectRuntimeAnimations(scene, registry)
  )
    draw(scene);
  if (animationsActive(scene, registry, playback) || animationTools?.isPlayingDraft()) scheduleTick();
  else {
    playback.running = false;
    workspaceChrome?.previewSettings?.refresh();
    animationTools?.updatePlayLabel?.();
  }
}
const speed = document.createElement('select');
speed.id = 'preview-animation-speed';
speed.title = 'Velocidade das animações';
for (const value of [0.1, 0.25, 0.5, 1, 2, 4]) speed.append(new Option(value + '×', value));
speed.value = '1';
speed.onchange = () => (playback.speed = Number(speed.value));
const animationRestart = button('Reiniciar', () => {
  if (inGame) beginAnimationEventSession(playback);
  else playback.time = 0;
  interactions.reset();
  draw();
});
animationRestart.id = 'preview-animation-restart';
timeline.append(speed, animationToggle, time, eventInput, animationRestart);
document.querySelector('.viewbar').after(timeline);

let menuRequest = 0;
async function openPreviewMenu(name) {
  const request = ++menuRequest;
  const file = assets.files.find(f => f.relative === 'ui/' + name + '.json');
  if (!file) return;
  const existing = documents.findIndex(d => d.path === file.path);
  if (existing >= 0) {
    selectDocument(existing);
    selected = null;
    editSelection = null;
    rootName = '';
    syncCode();
    render();
  } else {
    const value = await window.studio.read(file.path);
    if (request !== menuRequest) return null;
    addDocument(value);
  }
  scrollStates.clear();
  if (inGame) beginAnimationEventSession(playback);
  else {
    playback.time = 0;
    playback.event = 'screen.enter';
    delete playback.eventBatch;
  }
  if (inGame) fitGame();
  return doc();
}
let audioContext,
  customClick = null;
const soundBuffers = new Map();
async function vanillaBuffer(event) {
  if (soundBuffers.has(event)) return soundBuffers.get(event);
  const pending = window.studio.vanillaSound(event).then(async sound => {
    if (!sound) return null;
    audioContext ??= new AudioContext();
    const bytes = Uint8Array.from(atob(sound.data.split(',')[1]), c => c.charCodeAt(0));
    return audioContext.decodeAudioData(bytes.buffer);
  });
  if (soundBuffers.size >= 16) soundBuffers.delete(soundBuffers.keys().next().value);
  soundBuffers.set(event, pending);
  try {
    const buffer = await pending;
    if (!buffer) soundBuffers.delete(event);
    return buffer;
  } catch (e) {
    soundBuffers.delete(event);
    throw e;
  }
}
const soundInput = document.createElement('input');
soundInput.type = 'checkbox';
soundInput.checked = true;
soundInput.id = 'preview-sound';
const soundLabel = document.createElement('label');
soundLabel.append(soundInput, ' Som vanilla');
async function playClick(control = {}, { requested = false } = {}) {
  if (!soundInput.checked || control.sound_volume === 0) return;
  try {
    if (customClick) {
      const sound = new Audio(customClick);
      sound.volume = 0.35;
      await sound.play();
      return;
    }
    const buffer = await vanillaBuffer(control.sound_name || 'random.click');
    // Sem o jogo no computador, o clique da prévia fica em silêncio. Só quem pediu o som por botão é avisado.
    if (!buffer) {
      if (requested)
        $('status').textContent =
          'Som vanilla indisponível: é preciso ter o Minecraft instalado e a base vanilla configurada.';
      return;
    }
    await audioContext.resume();
    const source = audioContext.createBufferSource(),
      gain = audioContext.createGain();
    source.buffer = buffer;
    source.playbackRate.value = Math.max(0.25, Math.min(4, Number(control.sound_pitch) || 1));
    gain.gain.value = Math.max(0, Math.min(1, Number(control.sound_volume ?? 1)));
    source.connect(gain).connect(audioContext.destination);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    source.start();
  } catch (e) {
    statusLine.show(failureLine('Som vanilla indisponível', e), 'error');
  }
}
const gameStage = document.createElement('div');
gameStage.id = 'game-stage';
gameStage.hidden = true;
const gameControls = document.createElement('div');
gameControls.id = 'game-controls';
gameStage.append(gameControls);
document.body.append(gameStage);
let gameBefore;
function placeGameChrome() {
  if (!inGame) return;
  const rect = $('viewport').getBoundingClientRect(),
    right = Math.max(10, innerWidth - rect.right + 10);
  gameCorner.style.right = right + 'px';
  gameCorner.style.bottom = Math.max(10, innerHeight - rect.bottom + 10) + 'px';
  gameControls.style.right = right + 'px';
  gameControls.style.top = Math.max(10, rect.top + 10) + 'px';
  gameControls.style.maxWidth = Math.max(0, rect.width - 20) + 'px';
}
let gameFitFrame = 0;
function fitGame() {
  if (!inGame) return;
  const viewport = $('viewport'),
    width = Math.min(4096, Math.max(64, Number($('width').value) || 480)),
    height = Math.min(4096, Math.max(64, Number($('height').value) || 270));
  if (!(viewport.clientWidth > 0 && viewport.clientHeight > 0)) return;
  placeGameChrome();
  const z = Math.max(
      0.0001,
      Math.floor(Math.min(viewport.clientWidth / width, viewport.clientHeight / height) * 10000) / 10000,
    ),
    value = String(z);
  // Updating a selected option also changes select.value. Compare the actual
  // painted scale, not the select after mutating that option.
  const changed =
    preview.options?.zoom !== z || preview.options?.width !== width || preview.options?.height !== height;
  let option = $('zoom').querySelector('option[data-game-fit]');
  if (!option) {
    option = new Option();
    option.dataset.gameFit = 'true';
    $('zoom').append(option);
  }
  option.textContent = Math.round(z * 100) + '%';
  option.value = value;
  $('zoom').value = value;
  previewCamera.sync(doc(), width, height, z, true);
  previewCamera.fit(width, height, 0);
  if (changed || !preview.options?.clean) draw();
  else previewCamera.place();
}
function scheduleGameFit() {
  if (!inGame || gameFitFrame) return;
  gameFitFrame = requestAnimationFrame(() => {
    gameFitFrame = 0;
    fitGame();
  });
}
async function prepareVisibleResources() {
  const scene = currentLayout(),
    textures = new Set();
  for (const n of scene.items) {
    if (n.hidden || n.stateHidden || n.alpha <= 0 || n.w <= 0 || n.h <= 0) continue;
    if (typeof n.value.texture === 'string') textures.add(n.value.texture);
    for (const path of preview.customTextures(n)) textures.add(path);
  }
  await Promise.all([...textures].map(texture => assets.load(texture)));
}
let temporaryPreviewMode;
let gameTransitions = Promise.resolve();
function setInGame(on) {
  nudgeController?.flush();
  const task = gameTransitions
    .catch(() => {})
    .then(async () => {
      await setInGameInternal(on);
      $('in-game')?.setAttribute('aria-pressed', String(inGame));
      drawControls?.sync();
    });
  gameTransitions = task;
  return task;
}
let gameFullscreen = false;
async function setGameFullscreenInternal(on) {
  if (!inGame) return;
  gameFullscreen = !!on;
  if (gameFullscreen) {
    gameStage.hidden = false;
    gameStage.prepend($('viewport'));
    await window.studio.fullScreen(true);
  } else {
    await window.studio.fullScreen(false);
    $('views').prepend($('viewport'));
    gameStage.hidden = true;
  }
  gameFullscreenButton.setAttribute('aria-pressed', String(gameFullscreen));
  gameFullscreenButton.title = gameFullscreen ? 'Sair da tela cheia · Esc' : 'Tela cheia do In Game';
  fitGame();
}
function setGameFullscreen(on) {
  const task = gameTransitions.catch(() => {}).then(() => setGameFullscreenInternal(on));
  gameTransitions = task;
  return task;
}
async function setInGameInternal(on) {
  if (on === inGame) return;
  if (on) {
    $('status').textContent = 'Preparando recursos visíveis…';
    // A mensagem de preparo some quando termina, pela mesma função que escreve o estado do documento.
    try {
      await prepareVisibleResources();
    } finally {
      refreshStatus();
    }
    gameBefore = {
      zoom: $('zoom').value,
      clean: $('clean').checked,
      interact: $('interact').checked,
      enabled: playback.enabled,
      running: playback.running,
      time: playback.time,
      event: playback.event,
      eventBatch: playback.eventBatch,
      eventClocks: playback.eventClocks,
      inventoryEnabled: inventoryTools.enabled,
      mode,
    };
    drawControls?.cancel();
    inGame = true;
    if (mode === 'code') setMode('split');
    $('viewport').classList.add('in-game-inline');
    document.body.append(gameControls, gameCorner);
    gameCorner.hidden = false;
    gameControls.hidden = true;
    inventoryTools.enablePreferred();
    $('clean').checked = true;
    $('interact').checked = true;
    beginAnimationEventSession(playback);
    playback.enabled = true;
    playback.running = true;
    tickAt = performance.now();
    scheduleTick();
    fitGame();
  } else {
    if (gameFullscreen) await setGameFullscreenInternal(false);
    inGame = false;
    $('viewport').classList.remove('in-game-inline');
    gameCorner.hidden = true;
    gameControls.hidden = true;
    gameStage.append(gameControls);
    $('zoom').value = gameBefore.zoom;
    $('clean').checked = gameBefore.clean;
    $('interact').checked = gameBefore.interact;
    inventoryTools.enabled = gameBefore.inventoryEnabled;
    playback.enabled = gameBefore.enabled;
    playback.running = gameBefore.running;
    playback.time = gameBefore.time;
    playback.event = gameBefore.event;
    playback.eventBatch = gameBefore.eventBatch;
    if (gameBefore.eventClocks) playback.eventClocks = gameBefore.eventClocks;
    else delete playback.eventClocks;
    if (mode !== gameBefore.mode) setMode(gameBefore.mode);
    draw();
    if (playback.running) {
      tickAt = performance.now();
      scheduleTick();
    }
  }
}
const gameCorner = document.createElement('div');
gameCorner.className = 'game-viewport-actions';
gameCorner.hidden = true;
const cornerButton = (id, label, icon, run) => {
  const b = button('', run);
  b.id = id;
  b.title = label;
  b.setAttribute('aria-label', label);
  b.append(commandIcon(icon));
  gameCorner.append(b);
  return b;
};
const gameFullscreenButton = cornerButton('game-fullscreen', 'Tela cheia do In Game', 'maximize', () =>
  setGameFullscreen(!gameFullscreen),
);
gameFullscreenButton.setAttribute('aria-pressed', 'false');
cornerButton('game-options', 'Opções do In Game', 'settings', () => {
  gameControls.hidden = !gameControls.hidden;
});
cornerButton('game-exit', 'Sair do In Game', 'undo', () => setInGame(false));
new ResizeObserver(() => {
  if (inGame) scheduleGameFit();
  else if (preview.options) {
    previewCamera.sync(doc(), preview.options.width, preview.options.height, Number($('zoom').value), false);
    positionViewportResizeHandle();
    framePreview();
  }
}).observe($('viewport'));
const gameButton = button(
  'In Game',
  () => {
    temporaryPreviewMode?.commit();
    return setInGame(!inGame);
  },
  'primary',
);
gameButton.id = 'in-game';
gameButton.setAttribute('aria-pressed', 'false');
document.querySelector('.toolbar').append(gameButton);
gameControls.append(
  soundLabel,
  button('Usar sons vanilla', () => {
    customClick = null;
    playClick({}, { requested: true });
  }),
  button('Som personalizado', async () => {
    const sound = await window.studio.clickSound();
    if (sound) {
      customClick = sound.data;
      playClick();
    }
  }),
  button('Reiniciar animações', () => {
    beginAnimationEventSession(playback);
    playback.running = true;
    tickAt = performance.now();
    scheduleTick();
    draw();
  }),
  button('Sair · Esc', () => setInGame(false)),
);
temporaryPreviewMode = new TemporaryPreviewMode({
  read: () => inGame,
  write: setInGame,
  error: error => toast(error.message),
});
let pointerOverPreview = false;
const previewTyping = target =>
  target?.closest?.('input,textarea,select,.monaco-editor,.studio-code-editor,dialog');
$('viewport').addEventListener('pointerenter', () => (pointerOverPreview = true));
$('viewport').addEventListener('pointerleave', () => (pointerOverPreview = false));
// D13: Alt sobre a seleção serve ao gesto (Alt+clique, redimensionar pelo centro). A raiz
// cobre a tela inteira e não conta, senão a prévia nunca entraria.
function pointerOverSelection() {
  const point = preview.pointer;
  if (!point) return false;
  const pad = 7 / Number($('zoom').value || 1),
    keys = new Set(multiSelection.size ? multiSelection : [editSelection?.key || keyOf(selected)]);
  return lastScene.items.some(
    n =>
      keys.has(n.key) &&
      n.depth > 0 &&
      point.x >= n.x - pad &&
      point.y >= n.y - pad &&
      point.x <= n.x + n.w + pad &&
      point.y <= n.y + n.h + pad,
  );
}
const altPreviewAllowed = event =>
  !event.ctrlKey &&
  !event.metaKey &&
  pointerOverPreview &&
  !previewTyping(event.target) &&
  !drag &&
  !viewportResize &&
  !drawControls?.start &&
  !marqueeTool?.start &&
  !animationTools?.previewGesture &&
  !animationTools?.timelineGesture &&
  !pointerOverSelection();
document.addEventListener(
  'keydown',
  event => {
    // Outra tecla com Alt (Alt+seta, Alt+Shift) é atalho, não pedido de prévia.
    if (event.key !== 'Alt') {
      temporaryPreviewMode.cancelPending();
      return;
    }
    if (!altPreviewAllowed(event)) return;
    event.preventDefault();
    temporaryPreviewMode.schedule(temporaryPreviewDelay, () => altPreviewAllowed(event));
  },
  true,
);
document.addEventListener('keyup', event => {
  if (event.key === 'Alt') temporaryPreviewMode.release();
});
// Apertar o mouse antes do prazo faz do Alt um modificador do clique.
document.addEventListener('pointerdown', () => temporaryPreviewMode.cancelPending(), true);
window.addEventListener('blur', () => temporaryPreviewMode.release());
window.addEventListener('resize', scheduleGameFit);
document.addEventListener('keydown', e => {
  if (inGame && e.key === 'Escape') {
    e.preventDefault();
    if (gameFullscreen) setGameFullscreen(false);
    else setInGame(false);
  }
});
document.fonts.ready.then(() => {
  clearTextCache();
  if (appState.ready) render();
});

elementTools = new ElementTools({
  catalog,
  select: selectItem,
  set: (n, p, v) => {
    previewState.set(doc(), n.key, p, v);
    draw();
  },
  reveal: n => {
    previewState.reveal(doc(), n);
    draw();
  },
  reset: n => {
    previewState.forDocument(doc()).delete(n.key);
    draw();
    renderInspector();
  },
});
simulator.visibility = new ControlVisibilitySimulation(simulationPanel, {
  context: () => ({
    selectedKeys: multiSelection.size ? [...multiSelection] : [editSelection?.key || keyOf(selected)],
  }),
  catalog,
  overrides: () => previewState.forDocument(doc()),
  set: (n, value) => {
    previewState.set(doc(), n.key, 'visible', value);
    draw();
  },
});
const componentLabel = document.createElement('label'),
  componentCheck = document.createElement('input');
componentCheck.type = 'checkbox';
componentCheck.checked = true;
componentCheck.id = 'select-components';
componentCheck.onchange = () => (preview.components = componentCheck.checked);
componentLabel.append(componentCheck, 'Selecionar componentes');
document.querySelector('.viewbar').append(componentLabel);
const viewportPresets = document.createElement('select');
viewportPresets.id = 'viewport-preset';
viewportPresets.setAttribute('aria-label', 'Proporção da viewport simulada');
viewportPresets.append(new Option('Viewport personalizada', 'custom'));
for (const [label, width, height] of [
  ['16:9', 480, 270],
  ['16:10', 480, 300],
  ['4:3', 480, 360],
  ['21:9', 630, 270],
  ['Janela estreita', 270, 480],
  ['Janela pequena', 320, 180],
  ['Pocket', 480, 270],
]) {
  const option = new Option(label, label);
  option.dataset.width = width;
  option.dataset.height = height;
  viewportPresets.append(option);
}
viewportPresets.onchange = () => {
  const option = viewportPresets.selectedOptions[0];
  if (option.dataset.width) {
    $('width').value = option.dataset.width;
    $('height').value = option.dataset.height;
    if (option.value === 'Pocket') {
      previewPlatform = 'pocket';
      platformSelect.value = 'pocket';
    }
    draw();
    renderInspector();
  }
};
document.querySelector('.viewbar').append(viewportPresets);
const platformSelect = document.createElement('select');
platformSelect.id = 'platform-profile';
platformSelect.setAttribute('aria-label', 'Perfil de plataforma da prévia');
for (const [label, value] of [
  ['Perfil automático', 'auto'],
  ['Desktop', 'desktop'],
  ['Pocket / toque', 'pocket'],
])
  platformSelect.append(new Option(label, value));
platformSelect.onchange = () => {
  previewPlatform = platformSelect.value;
  draw();
  renderInspector();
};
document.querySelector('.viewbar').append(platformSelect);
const viewportAspect = document.createElement('input');
viewportAspect.type = 'checkbox';
viewportAspect.id = 'viewport-aspect';
const viewportAspectLabel = document.createElement('label');
viewportAspectLabel.append(viewportAspect, ' Manter proporção da viewport');
document.querySelector('.viewbar').append(viewportAspectLabel);
for (const [axis, symbol, label] of [
  ['both', '↘', 'Arraste para redimensionar a viewport simulada'],
  ['width', '↔', 'Redimensionar largura da viewport'],
  ['height', '↕', 'Redimensionar altura da viewport'],
]) {
  const handle = button(symbol, () => {});
  handle.id = axis === 'both' ? 'viewport-resize-handle' : 'viewport-resize-' + axis;
  handle.className = 'viewport-resize-handle';
  handle.dataset.axis = axis;
  handle.title = label;
  handle.setAttribute('aria-label', label);
  if (axis === 'both') viewportResizeHandle = handle;
  viewportHandles.push(handle);
  $('viewport').append(handle);
  handle.style.cursor = axis === 'width' ? 'ew-resize' : axis === 'height' ? 'ns-resize' : 'nwse-resize';
  handle.onpointerdown = e => {
    if (inGame) return;
    e.preventDefault();
    e.stopPropagation();
    viewportResize = {
      x: e.clientX,
      y: e.clientY,
      width: Number($('width').value) || 480,
      height: Number($('height').value) || 270,
      zoom: Number($('zoom').value) || 1,
      axis,
    };
    handle.setPointerCapture(e.pointerId);
  };
  handle.onpointermove = e => {
    if (!viewportResize) return;
    const size = resizeViewport(viewportResize, e.clientX - viewportResize.x, e.clientY - viewportResize.y, {
      axis: viewportResize.axis,
      ratio: viewportAspect.checked,
    });
    $('width').value = size.width;
    $('height').value = size.height;
    viewportPresets.value = 'custom';
    if (!viewportResizeFrame)
      viewportResizeFrame = requestAnimationFrame(() => {
        viewportResizeFrame = 0;
        draw();
      });
  };
  handle.onpointerup = handle.onpointercancel = () => {
    viewportResize = null;
    renderInspector();
  };
}
const viewportCalibration = new ViewportCalibration();
const physicalViewport = button('Resolução física / GUI', () => {
  const owner = doc(),
    current = viewportCalibration.read(owner, Number($('width').value), Number($('height').value)),
    dialog = document.createElement('dialog');
  dialog.className = 'studio-tool settings-dialog';
  dialog.ariaLabel = 'Viewport lógica e escala de GUI';
  const title = document.createElement('h2'),
    note = document.createElement('p'),
    result = document.createElement('output'),
    status = document.createElement('p');
  title.textContent = 'Viewport lógica e escala de GUI';
  note.textContent =
    'Calibração explícita: resolução física ÷ escala de GUI. Zoom amplia apenas o editor. A escala automática do Minecraft ainda não foi verificada; use o fator da comparação no jogo.';
  result.setAttribute('aria-live', 'polite');
  status.setAttribute('role', 'status');
  dialog.append(title, note);
  const fields = {};
  const calculate = () =>
    logicalViewport(Number(fields.width.value), Number(fields.height.value), Number(fields.scale.value));
  const update = () => {
    try {
      const v = calculate();
      const label = document.createElement('span');
      label.textContent = 'Viewport lógica';
      result.replaceChildren(document.createTextNode(v.width + ' × ' + v.height + ' · '), label);
      status.textContent = '';
    } catch (e) {
      result.textContent = '';
      status.textContent = plainFailure(e);
    }
  };
  for (const [key, label, value] of [
    ['width', 'Largura física', current.physical.width],
    ['height', 'Altura física', current.physical.height],
    ['scale', 'Escala de GUI', current.guiScale],
  ]) {
    const wrap = document.createElement('label'),
      input = document.createElement('input');
    wrap.className = 'field';
    input.type = 'number';
    input.min = key === 'scale' ? '0.01' : '1';
    input.step = key === 'scale' ? 'any' : '1';
    input.value = value;
    input.setAttribute('aria-label', label);
    input.oninput = update;
    wrap.append(label, input);
    dialog.append(wrap);
    fields[key] = input;
  }
  dialog.append(
    result,
    status,
    button('Aplicar viewport de teste', () => {
      try {
        if (doc() !== owner) throw Error('O documento mudou. Abra a calibração novamente.');
        const size = viewportCalibration.apply(
          owner,
          Number(fields.width.value),
          Number(fields.height.value),
          Number(fields.scale.value),
        );
        $('width').value = size.width;
        $('height').value = size.height;
        viewportPresets.value = 'custom';
        draw();
        renderInspector();
        dialog.close();
        dialog.remove();
      } catch (e) {
        status.textContent = plainFailure(e);
      }
    }),
    button('Fechar', () => {
      dialog.close();
      dialog.remove();
    }),
  );
  document.body.append(dialog);
  dialog.showModal();
  update();
});
physicalViewport.id = 'physical-viewport';
document.querySelector('.viewbar').append(physicalViewport);
const nativeLabel = document.createElement('label'),
  nativeCheck = document.createElement('input');
nativeCheck.type = 'checkbox';
nativeCheck.id = 'native-placeholders';
nativeCheck.onchange = () => {
  simulator.values['#preview_native_placeholders'] = nativeCheck.checked;
  draw();
};
nativeLabel.append(nativeCheck, 'Simular renderers sem motor');
nativeLabel.title =
  'Mostra representações identificadas de renderers nativos sem implementação local. Não altera o JSON.';
document.querySelector('.viewbar').append(nativeLabel);
const quality = document.createElement('select');
quality.id = 'preview-quality';
quality.setAttribute('aria-label', 'Qualidade do preview');
for (const [label, value] of [
  ['Automático', 'auto'],
  ['Pixel Perfect', 'pixel'],
  ['Alta qualidade', 'high'],
])
  quality.append(new Option(label, value));
quality.onchange = () => draw();
document.querySelector('.viewbar').append(quality);
const hover = document.createElement('pre');
hover.id = 'control-hover';
hover.style.cssText =
  'display:none;position:fixed;z-index:350;pointer-events:none;background:#171819f5;color:#fff;border:1px solid #80cb45;padding:10px;max-width:500px;white-space:pre-wrap;font:11px monospace';
document.body.append(hover);
$('canvas').addEventListener('pointermove', e => {
  if (inspectMode === 'visual' || drag || marqueeTool?.start) {
    hover.style.display = 'none';
    return;
  }
  const item = pickPreviewHit(e);
  if (!item) {
    hover.style.display = 'none';
    return;
  }
  const report = describeControl(item, {
    path: item.originPath || item.path,
    document: { name: assets.documentSources.get(item.context)?.relative || doc().name },
  });
  hover.textContent = JSON.stringify(report, null, 2);
  hover.style.left = Math.min(e.clientX + 16, innerWidth - 510) + 'px';
  hover.style.top = Math.min(e.clientY + 16, innerHeight - 340) + 'px';
  hover.style.maxHeight = '310px';
  hover.style.overflow = 'hidden';
  hover.style.display = 'block';
});
$('canvas').addEventListener('pointerleave', () => {
  hover.style.display = 'none';
  const changed = interactions.move(null) || !!inventoryTools?.hover;
  if (inventoryTools && !inventoryTools.drag) {
    inventoryTools.hover = null;
    inventoryTools.pointerClient = null;
  }
  if (changed && !marqueeTool?.start) draw(lastScene);
});
const inspectSelect = document.createElement('select');
inspectSelect.setAttribute('aria-label', 'Modo de inspeção');
for (const [label, value] of [
  ['Visual', 'visual'],
  ['Estrutura', 'structure'],
  ['Hitboxes', 'hitboxes'],
  ['Elementos invisíveis', 'invisible'],
  ['Layout e âncoras', 'layout'],
])
  inspectSelect.append(new Option(label, value));
inspectSelect.onchange = () => {
  inspectMode = inspectSelect.value;
  draw();
};
document.querySelector('.viewbar').append(inspectSelect);
const scenariosButton = button('Exemplos de payload (packs)', () => {
  const choices = addonScenarios(assets.documents),
    dialog = document.createElement('dialog');
  dialog.className = 'symbol-browser';
  const heading = document.createElement('h2');
  heading.textContent = 'Dados de prévia do addon';
  const note = document.createElement('p');
  note.textContent = choices.length
    ? 'Exemplos de payload editáveis em Simular #/$. Não executam scripts do addon e não alteram o JSON.'
    : 'Nenhum cenário reconhecido. Abra a pasta do pack; valores personalizados continuam disponíveis em Simular #/$.';
  dialog.append(heading, note);
  for (const scenario of choices)
    dialog.append(
      button(scenario.name, async () => {
        dialog.close();
        dialog.remove();
        const file = assets.files.find(f => f.relative === scenario.file);
        if (!file) throw Error('Arquivo de entrada ausente: ' + scenario.file);
        addDocument(await window.studio.read(file.path));
        const applied = await scenarioTransactions.run(
          scenario.name,
          async () => structuredClone(scenario.values),
          values => {
            if (scenario.resetVisibility) previewState.forDocument(doc()).clear();
            simulator.applyValues(values, { scenario: true });
            if (doc().data.namespace === 'crafting') {
              Object.assign(inventoryWorkbench.state(), {
                mode: values['#is_creative_layout']
                  ? 'creative'
                  : values['#is_recipe_book_layout']
                    ? 'recipe'
                    : 'survival',
                table: !!values['#needs_crafting_table'],
              });
              inventoryWorkbench.apply(false);
            }
            $('width').value = scenario.width;
            $('height').value = scenario.height;
            interactions.reset();
          },
        );
        if (applied) $('fit').click();
      }),
    );
  dialog.append(
    button('Editar dados do formulário / coleção', () => {
      dialog.close();
      dialog.remove();
      dynamicScenarios.open();
    }),
    button('Condições / subinterfaces desta UI', () => {
      dialog.close();
      dialog.remove();
      $('subinterfaces').click();
    }),
    button('Fechar', () => {
      dialog.close();
      dialog.remove();
    }),
  );
  document.body.append(dialog);
  dialog.showModal();
});
scenariosButton.id = 'payload-examples';
document.querySelector('.toolbar').append(scenariosButton);
const completionButton = button('Sugestões · Ctrl+Espaço', () => {
  setMode('split');
  editor.focus();
  editor.triggerCompletion();
});
completionButton.id = 'code-completion';
document.querySelector('.toolbar').append(completionButton);
const contextButton = button('Ver no contexto', openUsageContexts);
contextButton.id = 'usage-context';
document.querySelector('.toolbar').append(contextButton);
const elementsButton = button('Elementos', () => elementTools.open());
elementsButton.id = 'elements';
document.querySelector('.toolbar').append(elementsButton);
const resetPreviewButton = button('Restaurar simulações de elementos', () => {
  previewState.forDocument(doc()).clear();
  draw();
  renderInspector();
});
document.querySelector('.viewbar').append(resetPreviewButton);
for (const [id, text, checked] of [['keep-ratio', 'Manter proporção de imagens', true]]) {
  const label = document.createElement('label'),
    check = document.createElement('input');
  check.type = 'checkbox';
  check.id = id;
  check.checked = checked;
  label.append(check, text);
  document.querySelector('.viewbar').append(label);
}
const structureLabel = document.createElement('label'),
  structureCheck = document.createElement('input');
structureCheck.type = 'checkbox';
structureCheck.id = 'select-structure';
structureCheck.onchange = () => {
  preview.structureMode = structureCheck.checked;
};
structureLabel.append(structureCheck, 'Selecionar painéis estruturais');
document.querySelector('.viewbar').append(structureLabel);
marqueeTool = new MarqueeTool($('canvas'), {
  suspend: () => {
    interactions.cancel();
    interactions.move(null);
    hover.style.display = 'none';
  },
  click: event => selectWithModifiers(pickPreviewTarget(event), event),
  components: () => $('select-components')?.checked !== false,
  // Com a ferramenta de desenho armada, Ctrl+arraste desenha sem guias (D14), sem abrir a área.
  interacting: () => $('interact').checked || !!drawControls?.type,
  point: e => preview.point(e),
  items: () => lastScene.items,
  select: (nodes, mods) => {
    const keys = new Set(multiSelection.size ? multiSelection : selected ? [keyOf(selected)] : []);
    if (!mods.add && !mods.subtract) keys.clear();
    for (const n of nodes) mods.subtract ? keys.delete(n.key) : keys.add(n.key);
    const first = lastScene.items.find(n => keys.has(n.key));
    if (first) selectItem(first);
    multiSelection.clear();
    keys.forEach(k => multiSelection.add(k));
    renderTree();
    renderInspector();
    draw();
    followSelection();
  },
});
for (const [prop, label] of [
  ['contained', 'Seulement contenus'],
  ['structural', 'Inclure structures'],
  ['descendants', 'Inclure descendants'],
]) {
  const row = document.createElement('label'),
    check = document.createElement('input');
  check.type = 'checkbox';
  check.id = 'marquee-' + prop;
  check.onchange = () => (marqueeTool[prop] = check.checked);
  row.append(
    check,
    {
      enabled: 'Seleção retangular',
      contained: 'Somente contidos',
      structural: 'Incluir estruturas',
      descendants: 'Incluir descendentes',
    }[prop],
  );
  if (prop === 'contained') check.checked = true;
  document.querySelector('.viewbar').append(row);
}
function openSourceDefinition(data, path) {
  let target = documents.find(d => d.data === data);
  if (!target) {
    const file = assets.documentSources.get(data);
    if (!file) throw Error('Fonte não disponível.');
    target = jumpDocument({
      text: file.text,
      path: file.path,
      name: file.relative.split('/').at(-1),
      readOnly: !editableRole(file.role),
      lossless: file.lossless,
    });
  }
  let owner = path.slice();
  while (owner.length && !get(target.data, owner)?.type && !String(owner.at(-1)).includes('@')) owner.pop();
  if (!owner.length) owner = [path[0]];
  selected = owner;
  editSelection = { document: target, path: owner, mode: 'definition' };
  syncCode();
  renderTabs();
  renderInspector();
  setMode('split');
  const offset = target.offset(path);
  editor.dispatch({ selection: { anchor: offset }, effects: codeScrollIntoView(offset, { y: 'center' }) });
  editor.focus();
  followSelection(false);
}
const symbolBrowser = new SymbolBrowser({
  current: () => ({ data: editDoc().data, path: editPath() }),
  documents: () => [...new Set([...documents.filter(d => d.valid).map(d => d.data), ...imported])],
  lookup: (ref, context) => registry.lookup(ref, context),
  open: openSourceDefinition,
});
const symbolsButton = button('Bindings / usos', () => symbolBrowser.open());
symbolsButton.id = 'symbols';
document.querySelector('.toolbar').append(symbolsButton);
const editorLibrary = new EditorLibrary({
  insert: payload =>
    withCopyChoice(() => insertElement(insertionTarget(), payload, 'Inserir barra de progresso', false)),
  selection: () => ({ document: editDoc(), path: editPath() || [] }),
  preview: previewPatches,
});
const libraryButton = button('Layouts / templates', () => editorLibrary.open());
libraryButton.id = 'editor-library';
document.querySelector('.toolbar').append(libraryButton);
animationTools = new AnimationTools({
  pickControl: pickActionControl,
  connectEvent: (source, target, reference, options) =>
    actionEditor.host.connect(source, target, reference, {}, { ...options, replaceReference: reference }),
  restoredPlayback: syncPlaybackControls,
  animationScene: () =>
    layout(
      doc().data,
      rootName,
      registry,
      Number($('width').value),
      Number($('height').value),
      effectiveGlobals(),
      { ...layoutOptions(), includeHidden: true },
    ),
  finishNudge: () => nudgeController?.flush(),
  restoreInspector: () => {
    renderInspector();
    renderTree();
  },
  translate: text => interfaceLanguage?.t(text) ?? text,
  previewProperty: previewNodeProperty,
  writeProperties: writeNodeProperties,
  controlProperties: (target, node, options) =>
    new ControlPropertiesPanel({ ...propertyPanel.host, ...options }).mount(target, node),
  breadcrumb: controlBreadcrumb,
  cancelDrawing: () => drawControls?.cancel(),
  registry,
  assets,
  playback,
  previewScene: () => ({ items: preview.items }),
  snapPreview: (rect, candidates, event, handle, preserveRatio = false) =>
    snapRect(rect, candidates, {
      zoom: Number($('zoom').value),
      threshold: guideSettings.sensitivity,
      disabled: event?.ctrlKey || !guideSettings.enabled,
      handle,
      preserveRatio,
    }),
  paintGuides: guides => {
    if (guideSettings.show) paintGuides(preview, guides);
  },
  geometry: () => ({
    width: Number($('width').value),
    height: Number($('height').value),
    states: scrollStates,
    textureSize: texture => {
      const image = assets.images.get(texture);
      return image?.naturalWidth ? [image.naturalWidth, image.naturalHeight] : null;
    },
  }),
  workspace: () => workspace,
  measure: () => {
    editor.requestMeasure();
    workspace?.position();
  },
  select: selectItem,
  undo,
  redo,
  contains: (parent, child) => {
    for (let n = child; n?.key; n = n.parent) if (n.key === parent.key) return true;
    return false;
  },
  document: doc,
  selection: () => lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected))),
  properties: (node, values) =>
    askingCopy(() =>
      editingContext?.exclusive && editingContext.document === doc()
        ? planContextEdit(doc(), node, values, registry).patches
        : localPropertiesPatch(doc(), node, values),
    ),
  changedPreview: () => draw(),
  pendingChanged: () => syncUnsavedWork(),
  play: running => {
    playback.running = running;
    playback.enabled = true;
    tickAt = performance.now();
    if (running) scheduleTick();
  },
  source: d => sourceTarget({ editable: false, originPath: d.path, context: d.data, name: d.name }),
  scene: () => lastScene,
  scrub: (value, event) => {
    playback.time = value;
    playback.enabled = true;
    playback.running = false;
    if (event) {
      playback.event = event;
      delete playback.eventBatch;
      eventInput.value = event;
    }
    time.value = value;
    draw();
  },
  changed,
  open: d => {
    const source = sourceTarget({ editable: false, originPath: d.path, context: d.data, name: d.name });
    if (!source) return;
    selected = source.path;
    editSelection = source;
    syncCode();
    renderTabs();
    renderInspector();
    setMode('split');
    const offset = source.document.offset(source.path);
    editor.dispatch({ selection: { anchor: offset }, effects: codeScrollIntoView(offset, { y: 'center' }) });
  },
});
const animationButton = button('Editar animações', () => {
  const node = lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected)));
  if (node) openNodeAnimations(node);
  else animationTools.open();
});
animationButton.id = 'animation-editor';
const animationsTab = button('Animação', () => {
  if (animationTools.active) return;
  variableStudio?.close();
  animationButton.click();
});
animationsTab.id = 'animations-tab';
const designTab = button('Design', () => {
  if (animationTools.active) animationTools.leave();
});
designTab.id = 'design-tab';
const authoringMode = document.createElement('div');
authoringMode.className = 'segmented studio-authoring-mode';
authoringMode.setAttribute('role', 'group');
authoringMode.setAttribute('aria-label', 'Modo de autoria');
authoringMode.append(designTab, animationsTab);
$('code').after(authoringMode);
animationTools.updateModeButton();
timeline.append(animationButton);
actionEditor = new ActionEditor({
  pickControl: pickActionControl,
  editConnectedAnimation: (previous, reference) => {
    const node = lastScene.items.find(n => n.key === previous.key);
    if (!node) throw Error('Destino da animação não está disponível.');
    selectItem(node);
    openNodeAnimations(node);
    animationTools.syncFromDocument();
    const track = [...animationTools.tracks.values()].find(
      t => t.target?.key === node.key && t.reference === reference,
    );
    if (!track) throw Error('A faixa conectada não foi encontrada.');
    animationTools.target = track.target;
    animationTools.activate(track.id, { inspect: true });
  },
  connect: (button, target, reference, pending, options) => {
    const current = lastScene.items.find(n => n.key === button.key),
      destination = lastScene.items.find(n => n.key === target.key);
    if (!current || !destination) throw Error('A composição mudou. Abra as ações novamente.');
    if (
      ['definition', 'template'].includes(editSelection?.mode) ||
      generatedControl(current) ||
      generatedControl(destination)
    )
      throw Error(
        'Esta conexão requer instâncias editáveis no documento atual. Escolha o contexto/variante antes de conectar.',
      );
    if (Object.keys(pending).length)
      throw Error(
        'Aplique primeiro as outras alterações de propriedades; depois prepare a conexão entre controles.',
      );
    if (
      editingContext?.document === doc() &&
      editingContext.exclusive &&
      contextEditImpact(doc().data, rootName, registry, definitionIndex).length
    )
      throw Error(
        'Este contexto possui usos compartilhados. Crie uma variante isolada antes de conectar ações.',
      );
    const plan = buttonAnimationConnection(doc(), current, destination, reference, registry, {
        ...options,
        reuseExistingEvent: options.reuseExistingEvent ?? !current.name.includes('@'),
      }),
      patches = askingCopy(() =>
        combineEditPatches(
          localPropertiesPatch(doc(), current, plan.buttonProperties),
          localPropertiesPatch(doc(), destination, plan.targetProperties),
          Object.entries(plan.definitions).map(([name, value]) => ({ path: [name], value })),
        ),
      );
    doc().editMany(patches);
    lastEditedDocument = doc();
    lastEditedContext = doc();
    changed();
    return plan;
  },
  registry,
  catalog: completionCatalog,
  origin: selectEditingDefinition,
  document: doc,
  scene: () => lastScene,
  apply: (node, properties) => {
    const current = lastScene.items.find(n => n.key === node.key);
    if (!current) throw Error('Controle não encontrado na composição atual.');
    writeNodeProperties(current, properties);
  },
  animations: openNodeAnimations,
});
const actionGraphStamp = () =>
  JSON.stringify([
    doc().revision,
    registry.revision,
    rootName,
    previewPlatform,
    $('width').value,
    $('height').value,
    assets.locale,
    assets.translationRevision,
    simulator?.values,
    simulator?.topic,
    effectiveGlobals(),
    interactions.bindings,
    [...interactions.states]
      .map(([key, { hover, pressed, ...rest }]) => [key, rest])
      .filter(([, state]) => Object.keys(state).length),
  ]);
actionDebugger = new ActionDebugger({
  opened: () => learningCenter?.notify(),
  structureRevision: actionGraphStamp,
  document: doc,
  editBinding: edge =>
    bindingRelationDialog(
      {
        document: doc,
        structureRevision: actionGraphStamp,
        scene: catalog,
        localControl: node => (node.editable ? get(doc().data, node.path) : undefined),
        writeBinding: (node, properties) => {
          const current = catalog().items.find(n => n.key === node.key);
          if (!current || generatedControl(current))
            throw Error('Escolha uma instância editável ou abra a definição de origem.');
          editSelection = { ...sourceTarget(current), key: current.key, mode: 'instance' };
          writeNodeProperties(current, properties);
        },
        origin: node => actionEditor.host.origin?.(node, 'bindings'),
        updated: () => actionDebugger.open(),
      },
      edge,
    ),
  reconnect: edge =>
    animationEventDialog(
      {
        document: doc,
        registry,
        scene: catalog,
        pickControl: pickActionControl,
        sourceKey: edge.sources.find(node => node.value.type === 'button')?.key,
        connect: (source, target, reference, options) =>
          actionEditor.host.connect(
            source,
            target,
            reference,
            {},
            { ...options, replaceReference: reference },
          ),
        connected: () => actionDebugger.open(),
      },
      { reference: edge.reference, name: edge.reference, target: edge.target },
    ),
  definition: (reference, node) => {
    const found = registry.lookup(reference.replace(/^@/, ''), node?.context || doc().data);
    if (!found) throw Error('Animação não encontrada.');
    animationTools.host.open(found);
  },
  registry,
  scene: catalog,
  events: () => interactions.events,
  revision: () =>
    actionGraphStamp() + '|' + (interactions.events.at(-1)?.time || 0) + '|' + interactions.events.length,
  select: selectItem,
  activate: activateControl,
  edit: node =>
    actionAssistant(
      { ...actionEditor.host, learn: id => learningCenter.start(id), advanced: n => actionEditor.open(n) },
      node,
    ),
  remove: (node, reference, revision, options) => {
    if (actionDebugger.host.revision() !== revision)
      throw Error('A composição mudou. Atualize as relações antes de desvincular.');
    const current = catalog().items.find(n => n.key === node.key);
    if (!current || generatedControl(current))
      throw Error('Escolha uma instância editável no contexto antes de desvincular.');
    writeNodeProperties(current, detachEventAnimationProperties(current, reference, registry, options));
  },
});
const actionDebugButton = button('Depurar interações', () => actionDebugger.open());
actionDebugButton.id = 'debug-interactions';
actionDebugButton.dataset.commandIcon = 'button';
document.querySelector('.commands').append(actionDebugButton);
function openConnection(source) {
  return connectionDialog(
    {
      registry,
      catalog: completionCatalog,
      document: doc,
      scene: catalog,
      highlight: selectItem,
      apply: (node, properties) => {
        const current = catalog().items.find(n => n.key === node.key);
        if (!current) throw Error('Destino não encontrado na composição.');
        selectContextScope(current);
        writeNodeProperties(current, properties);
      },
    },
    source,
  );
}
const externalDataPanel = new ExternalDataPanel({
  document: doc,
  scene: catalog,
  imported: () => assets.sources.get(assets.project)?.behaviorPacks || [],
  apply: values => {
    simulator.applyValues(values);
    draw();
  },
});
const externalDataButton = button('Dados externos / BP', () => externalDataPanel.open());
externalDataButton.id = 'external-data';
document.querySelector('.toolbar').append(externalDataButton);
const vanillaElements = new VanillaElements({
  assets,
  draw: (selection, payload) => drawControls.armPayload(selection, payload),
  registry,
  globals: () => assets.globals,
  selection: insertionTarget,
  insert: (selection, payload, title) => withCopyChoice(() => insertElement(selection, payload, title)),
  preview: previewPatches,
});
const vanillaButton = button('Elementos vanilla…', () => vanillaElements.open());
vanillaButton.id = 'vanilla-elements';
$('templates').append(vanillaButton);
inputPreview = new InputPreview(
  preview,
  interactions,
  (item, text) => {
    const key = identifier(item.raw.$text_edit_box_content_binding_name || item.raw.text_box_name, item.vars),
      rows = simulator.values['#' + item.collectionName],
      row = Array.isArray(rows) ? rows[Number(item.vars['#collection_index']) || 0] : null;
    if (typeof key === 'string' && key.startsWith('#')) {
      if (row && typeof row === 'object') row[key] = text;
      else if (Object.hasOwn(simulator.values, key)) simulator.values[key] = text;
    }
    inventoryWorkbench?.text(item, text);
  },
  { paint: () => draw(), document: doc },
);
referenceTools = new ReferenceTools(
  preview,
  () => draw(),
  () => lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected))),
);
const referenceButton = button('Comparar captura', () => referenceTools.open());
referenceButton.id = 'compare-reference';
document.querySelector('.commands').append(referenceButton);
const compositionButton = button('Composição e layers', () => {
  const dialog = document.createElement('dialog');
  dialog.className = 'symbol-browser';
  const title = document.createElement('h2');
  title.textContent = 'Instâncias resolvidas · ordem efetiva de desenho';
  const hint = document.createElement('p');
  hint.textContent =
    'A lista segue o desenho do preview. Camada acumulada local é uma aproximação; a camada declarada e o caminho de origem permanecem disponíveis no Inspector.';
  dialog.append(title, hint);
  for (const [i, n] of lastScene.items.entries())
    dialog.append(
      button(
        i +
          ' · layer ' +
          n.layer +
          ' · ' +
          n.runtimeName +
          ' [' +
          (n.value.type || 'tipo não resolvido') +
          '] · ' +
          (n.context?.namespace || '') +
          ' · ' +
          (n.originPath || n.path).join('/'),
        () => {
          selectItem(n);
          dialog.close();
          dialog.remove();
        },
      ),
    );
  dialog.append(
    button('Fechar', () => {
      dialog.close();
      dialog.remove();
    }),
  );
  document.body.append(dialog);
  dialog.showModal();
});
document.querySelector('.toolbar').append(compositionButton);
inventoryTools = new InventoryTools({
  interacting: () => inGame || $('interact').checked,
  preview,
  scene: () => lastScene,
  doc,
  state: inventoryState,
  catalog: () => itemCatalog(assets),
  change: () => draw(),
});
const itemsButton = button('Inventário de teste', () => inventoryTools.open());
itemsButton.id = 'inventory-test';
document.querySelector('.commands').append(itemsButton);
for (const eventName of ['pointerdown', 'pointermove', 'pointerup'])
  $('canvas').addEventListener(
    eventName,
    e => {
      if (drawControls?.type || animationTools?.active || e.ctrlKey || marqueeTool?.start || e.button > 0)
        return;
      if (!inventoryTools.enabled) {
        if (eventName === 'pointermove' && !drag) {
          inventoryTools.pointerClient = { x: e.clientX, y: e.clientY };
          const hit = inventoryTools.hit(preview.point(e));
          if (inventoryTools.hover?.node.key !== hit?.node.key) {
            inventoryTools.hover = hit;
            draw(lastScene);
          }
        }
        return;
      }
      const candidate = inventoryTools.hit(preview.point(e)),
        dragItem = candidate && inventoryState.get(doc(), candidate.collection, candidate.index);
      if (!inventoryTools.drag && (eventName !== 'pointerdown' || !dragItem || dragItem.locked)) {
        if (eventName === 'pointermove' && !drag) {
          inventoryTools.pointerClient = { x: e.clientX, y: e.clientY };
          if (inventoryTools.hover?.node.key !== candidate?.node.key) {
            inventoryTools.hover = candidate;
            draw(lastScene);
          }
        }
        return;
      }
      e.stopImmediatePropagation();
      inventoryTools.pointerClient = { x: e.clientX, y: e.clientY };
      const hit = candidate,
        hoverChanged = inventoryTools.hover?.node.key !== hit?.node.key;
      inventoryTools.hover = hit;
      if (eventName === 'pointermove') {
        inventoryTools.moveGhost(e);
        if (!hoverChanged) return;
      }
      if (eventName === 'pointerdown') {
        inventoryTools.drag = hit;
        inventoryTools.startGhost(e);
        $('canvas').setPointerCapture(e.pointerId);
      }
      if (eventName === 'pointerup') {
        const from = inventoryTools.drag;
        if (from && hit) {
          const result =
              inventoryTools.crafting?.document === doc() &&
              from.collection === inventoryTools.crafting.output,
            source = inventoryState.get(doc(), from.collection, from.index),
            destination = inventoryState.get(doc(), hit.collection, hit.index);
          if (
            !result ||
            !destination ||
            (destination.id === source?.id && destination.count + source.count <= 999)
          ) {
            const moved = inventoryState.move(
              doc(),
              [from.collection, from.index],
              [hit.collection, hit.index],
              result ? false : e.shiftKey,
            );
            if (moved && result) inventoryTools.consumeRecipe();
          }
        }
        inventoryTools.drag = null;
        inventoryTools.clearGhost();
      }
      draw();
    },
    true,
  );
$('canvas').addEventListener(
  'pointercancel',
  () => {
    inventoryTools.drag = null;
    inventoryTools.clearGhost();
  },
  true,
);
const entityStudio = new EntityStudio(preview, assets, () => {
  if (appState.ready) draw();
});
preview.entityStudio = entityStudio;
let entityPointerFrame = 0;
$('canvas').addEventListener('pointermove', e => {
  const entityMoved = entityStudio.updatePointer(lastScene.items, preview.point(e));
  if (!drag && !marqueeTool?.start && entityMoved && !entityPointerFrame)
    entityPointerFrame = requestAnimationFrame(() => {
      entityPointerFrame = 0;
      draw(lastScene);
    });
});
const entityButton = button('Modelos e skins', () => entityStudio.open());
entityButton.id = 'entity-studio';
document.querySelector('.commands').append(entityButton);
async function documentIdentity() {
  const target = doc(),
    memoryText = target.text,
    revision = target.revision;
  let disk = null,
    error = null;
  try {
    if (target.path) disk = await window.studio.inspectFile(target.path);
  } catch (e) {
    error = e.message;
  }
  const memoryHash = await sha256Text(memoryText),
    root = target.data && registry.lookup(target.data.namespace + '.' + rootName.split('@')[0], target.data),
    rootSource = root && (assets.documentSources.get(root.data) || documents.find(d => d.data === root.data));
  return {
    document: target.name,
    physicalFile: disk?.path || target.path,
    requestedPath: disk?.requestedPath,
    relative: disk?.relative,
    pack: disk?.pack,
    bytes: disk?.bytes,
    modified: disk?.modified,
    diskSHA256: disk?.sha256,
    memorySHA256: memoryHash,
    memoryMatchesDisk: disk ? memoryText === disk.text : null,
    documentRevision: revision,
    dirty: target.dirty,
    externalConflict: !!target.externalConflict,
    changedDuringInspection: target !== doc() || revision !== target.revision,
    namespace: target.data?.namespace,
    root: rootName,
    rootFile: rootSource?.path || null,
    packStack: [...assets.sources.values()].map(s => ({
      root: s.root,
      label: s.label,
      role: s.role,
      version: s.version || s.manifest?.header?.version || null,
    })),
    vanilla: [...assets.sources.values()]
      .filter(s => s.role === 'vanilla')
      .map(s => ({ root: s.root, label: s.label, version: s.version || null })),
    cache: {
      registryRevision: registry.revision,
      layoutVariants: layoutVariants.size,
      hits: performanceStats.hits,
      misses: performanceStats.misses,
      layoutSignature: layoutCache?.key,
    },
    error,
  };
}
function traceSelection() {
  const node = lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected)));
  return node
    ? traceNode(node, n => {
        const source = n.editable
          ? doc()
          : assets.documentSources.get(n.context) || documents.find(d => d.data === n.context);
        return source?.path || null;
      })
    : null;
}
async function verifyFidelity() {
  const started = performance.now(),
    target = doc(),
    revision = target.revision,
    identity = await documentIdentity();
  if (target !== doc() || revision !== target.revision)
    throw Error('Documento mudou durante a verificação; execute novamente.');
  const clean = persistedScene(),
    memory = lastScene;
  return {
    identity,
    comparison: compareScenes(memory, clean),
    structuralOperation: lastStructuralDocument === target ? lastStructuralOperation : null,
    elapsedMs: performance.now() - started,
    selected: traceSelection(),
    scope: 'Reconstrução do JSON em memória sem overrides; não confirma qual pack o Minecraft ativou.',
    viewport: [Number($('width').value), Number($('height').value)],
  };
}
async function originDialog(verify = false) {
  if (verify && !doc().data) throw Error('Corrija o JSON primeiro.');
  const d = document.createElement('dialog'),
    out = document.createElement('pre');
  d.className = 'symbol-browser';
  d.setAttribute('aria-label', verify ? 'Verificar fidelidade do documento' : 'Rastrear origem da UI');
  out.style.whiteSpace = 'pre-wrap';
  out.style.overflowWrap = 'anywhere';
  const title = document.createElement('h2');
  title.textContent = d.getAttribute('aria-label');
  const refresh = async () => {
    out.textContent = JSON.stringify(
      verify ? await verifyFidelity() : { identity: await documentIdentity(), selected: traceSelection() },
      null,
      2,
    );
  };
  d.append(
    title,
    out,
    button('Atualizar', refresh),
    button('Fechar', () => {
      d.close();
      d.remove();
    }),
  );
  document.body.append(d);
  d.showModal();
  await refresh();
}
const payloadContextLabel = document.createElement('span');
payloadContextLabel.id = 'payload-context';
payloadContextLabel.className = 'hint';
document.querySelector('.viewbar').append(payloadContextLabel);
const advancedTools = document.createElement('details'),
  advancedTitle = document.createElement('summary');
advancedTitle.textContent = 'Ferramentas de prévia';
advancedTools.className = 'preview-tools-menu';
advancedTools.append(advancedTitle);
for (const id of ['inventory-test', 'entity-studio', 'compare-reference']) {
  const control = document.getElementById(id);
  if (control) advancedTools.append(control);
}
document.querySelector('.commands').append(advancedTools);
advancedTools.append(
  button('Rastrear origem da UI', () => originDialog()),
  button('Verificar fidelidade do documento', () => originDialog(true)),
);
function registrationDialog() {
  const project = assets.sources.get(assets.project);
  if (!project) throw Error('Abra um pack de projeto.');
  const registration = uiRegistration(
    project.files,
    project.texts,
    new Set(
      [...assets.sources.values()]
        .filter(s => s.role === 'vanilla')
        .flatMap(s => s.files.map(f => f.relative)),
    ),
  );
  const dialog = document.createElement('dialog');
  dialog.className = 'studio-tool';
  const heading = document.createElement('h2'),
    list = document.createElement('pre');
  heading.textContent = 'Registro de arquivos JSON UI';
  list.textContent = registration.missing.length
    ? registration.missing.map(f => f.relative).join('\n')
    : 'Todos os arquivos UI indexados estão registrados ou sobrescrevem caminhos vanilla.';
  dialog.append(
    heading,
    list,
    button('Registrar arquivos listados', async () => {
      if (!window.studio.registerUi) throw Error('O registro de arquivos requer o aplicativo desktop.');
      if (documents.some(d => d.path === registration.file?.path && d.dirty))
        throw Error('Salve as alterações pendentes de _ui_defs.json primeiro.');
      const draft = new Document({ text: registration.source?.text || '{"ui_defs":[]}' });
      draft.edit(
        ['ui_defs'],
        [...new Set([...registration.data.ui_defs, ...registration.missing.map(f => f.relative)])],
      );
      const result = await window.studio.registerUi({
        project: assets.project,
        text: draft.text,
        expected: registration.source?.text ?? null,
      });
      await openFolder(result.folder);
      dialog.close();
      dialog.remove();
    }),
    button('Fechar', () => {
      dialog.close();
      dialog.remove();
    }),
  );
  document.body.append(dialog);
  dialog.showModal();
}
advancedTools.append(button('Registro de arquivos JSON UI', registrationDialog));
localization = new LocalizationStudio({
  assets,
  registry,
  changed: () => {
    layoutCache = null;
    draw();
    recover();
    syncUnsavedWork();
  },
  refresh: () => {
    imported = assets.documents;
    render();
  },
  open: openSourceDefinition,
  diskConflict: (target, conflict) =>
    resolveDiskConflict(
      diskConflictHost(target, {
        reload: disk => localization.reload(target, disk),
        exportCopy: async () => {
          const result = await window.studio.save({
            file: target.path,
            text: target.text,
            copy: true,
            expected: target.saved,
          });
          // Its own file picked as the copy: the disk still disagrees and nothing was written.
          if (!result || result.conflict) return false;
          toast('Salvo em ' + result.path);
          return true;
        },
      }),
      conflict,
    ),
});
const localizationButton = button('Localização / LANG', () => localization.open());
localizationButton.id = 'localization';
document.querySelector('.commands').append(localizationButton);
const gameFonts = new GameFonts({
  translate: text => interfaceLanguage?.t(text) ?? text,
  notify: toast,
  // A medição do texto muda com a fonte: nada do que foi calculado antes continua valendo.
  changed: () => {
    stopPreparation();
    clearTextCache();
    layoutVariants.clear();
    layoutCache = null;
    draw();
  },
});
settings.host = {
  fonts: () => gameFonts.open(),
  notices: safe(openThirdPartyNotices),
  clearCache: async () => {
    stopPreparation();
    await window.studio.clearRuntimeCache?.();
    assets.clearImageCache();
    layoutCache = null;
    draw();
  },
  resetLayout: () => workspace?.preset('default'),
  importedCopies: window.studio.importedCopies && {
    describe: async () => {
      const { copies, removable, bytes } = await window.studio.importedCopies({ action: 'summary' });
      return copies
        ? 'Apaga as cópias que dá para refazer importando o arquivo de novo: ' +
            removable +
            ' de ' +
            copies +
            ', ' +
            (bytes / 1048576).toLocaleString(appLocale(settings.values), { maximumFractionDigits: 1 }) +
            ' MB. Cópias com alterações, de versão anterior do aplicativo ou em uso ficam guardadas. Para apagar essas, use Abrir pasta.'
        : 'Nenhuma cópia de pack importado guardada.';
    },
    clean: () => window.studio.importedCopies({ action: 'clean' }),
    browse: () => window.studio.importedCopies({ action: 'open' }),
  },
  ...(externalImage && {
    externalEditor: {
      status: () => window.studio.externalTexture({ action: 'status' }),
      choose: () => window.studio.externalTexture({ action: 'choose' }),
    },
  }),
};
const settingsButton = button('Configurações', () => settings.open());
settingsButton.id = 'settings';
document.querySelector('header').append(settingsButton);
function applySettings(values, key) {
  autoSave.configure(values);
  if (key === 'autoSave' || key === 'reset') recover();
  document.documentElement.style.setProperty('--editor-font', values.editorFont + 'px');
  document.body.classList.toggle('light', values.theme === 'light');
  if (interfaceLanguage) interfaceLanguage.set(appLocale(values));
  // Who shows the warning when this page dies is the main process.
  window.studio.setLanguage?.(appLocale(values));
  if (key === 'language' || key === 'reset') {
    learningCenter?.languageChanged();
    // O Explorador traduz as próprias frases ao desenhar, porque fica fora da tradução automática.
    if (addonExplorer) renderFiles();
    if (values.lint) editor.forceLinting();
  }
  editor.configure(values);
  guideSettings.enabled = values.guides;
  guideSettings.show = values.showGuides;
  guideSettings.sensitivity = values.guideSensitivity;
  soundInput.checked = values.previewSound;
  quality.value = values.quality;
  if ((key === 'preload' || key === 'reset') && !values.preload) stopPreparation();
  document.body.dataset.motion = values.motion;
  document.documentElement.style.setProperty('--motion-layout', values.transitionMs + 'ms');
  if (key === 'lint' || key === 'reset') {
    if (values.lint) editor.forceLinting();
    else editor.clearDiagnostics();
  }
  if (appState.ready) draw();
}
settings.listeners.add(applySettings);
applySettings(settings.values);
interfaceLanguage = new InterfaceLanguage(appLocale(settings.values));
workspace = new WorkspaceLayout({
  mode: setMode,
  measure: () => editor.requestMeasure(),
  animation: () => animationTools.open(),
});
learningCenter = new LearningCenter({
  locale: () => appLocale(settings.values),
  workspace,
  document: doc,
  interactions,
  actionDebug: () => ({
    open: !!actionDebugger?.dialog?.open,
    document: actionDebugger?.cachedOwner,
    model: actionDebugger?.model,
  }),
  scene: () => lastScene,
  animation: () => animationTools,
  playback,
  variables: () => variableStudio,
  mode: setMode,
  values: () => simulator.values,
  resolves: (reference, data) => !!registry.lookup(reference, data),
  selection: () => lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected))),
  reveal: selector => {
    for (const key of [
      'top',
      'left',
      'right',
      'bottom',
      'tools',
      'explorer',
      'hierarchy',
      'library',
      'inspector',
    ])
      workspace.state.hidden[key] = false;
    workspace.state.maximized = null;
    workspace.apply();
    if (selector === '#editor') setMode('split');
    if (selector === '#problems') advancedTools.open = true;
  },
  training: kind => {
    const previous = doc();
    let data = {
      namespace: 'training',
      main: {
        type: 'panel',
        size: [300, 170],
        ...(kind === 'variables' ? { '$training_surface': 'textures/ui/white' } : {}),
        controls:
          kind === 'variables'
            ? [{ card: { type: 'image', texture: '$training_surface', size: [120, 60] } }]
            : kind === 'animation'
              ? [
                  {
                    button: {
                      type: 'button',
                      size: [150, 30],
                      offset: [0, 0],
                      controls: [
                        {
                          image: {
                            type: 'image',
                            texture: 'textures/ui/white',
                            size: ['100%', '100%'],
                            color: [0.25, 0.5, 0.15],
                          },
                        },
                        { caption: { type: 'label', text: 'Botão de treino', size: ['100%', '100%'] } },
                      ],
                    },
                  },
                ]
              : kind === 'runtime'
                ? [{ caption: { type: 'label', text: '#training_caption', size: [200, 24] } }]
                : kind === 'reference'
                  ? [{ 'card@training.missing': {} }]
                  : [],
      },
    };
    if (kind.startsWith('action-'))
      data = actionTrainingDocument(kind, { english: appLocale(settings.values) !== 'pt-BR' });
    addDocument({ name: 'treino_' + kind + '.json', text: JSON.stringify(data, null, 2) });
    const training = doc();
    training.training = true;
    if (kind === 'comma') training.setText(training.text.replace('"training",', '"training"'));
    if (kind === 'braces') training.setText(training.text.slice(0, training.text.lastIndexOf('}')));
    if (['comma', 'braces', 'reference'].includes(kind)) setMode('split');
    if (kind === 'runtime') {
      $('simulation').hidden = false;
      simulator.refresh();
    }
    changed();
    return { document: training, previous };
  },
  returnTraining: state => {
    const active = doc() === state.document;
    if (active && documents.includes(state.previous)) {
      selectDocument(documents.indexOf(state.previous));
      selected = null;
      editSelection = null;
      rootName = '';
      syncCode();
      render();
    }
    // O documento de treino é temporário: ao sair ele fecha, a menos que a pessoa o tenha salvo.
    const index = documents.indexOf(state.document);
    if (index >= 0 && state.document.training && !state.document.path) closeTab(index, { discard: true });
  },
});
// UX-21: a Central de Aprendizado fica só em Ajuda, onde o menu de ajuda já a oferece.
const referenceBook = new ReferenceBook({
  assets,
  openExample: (data, entry) => {
    addDocument({
      name: 'exemplo_' + entry.id.replace(/[^a-z0-9]+/gi, '_') + '.json',
      text: JSON.stringify(data, null, 2),
    });
  },
  translate: text => interfaceLanguage?.t(text) ?? text,
  locale: () => interfaceLanguage?.locale,
  documents: () => registry.documents,
  revision: () => registry.revision,
  source: data => assets.documentSources.get(data),
  origin: openSourceDefinition,
  documentation: target => openDocumentation(target, toast),
});
// Ajuda contextual (Inspector, hover e menu do código) abre a entrada local da Biblioteca.
function openReferenceEntry(property) {
  return referenceBook.openEntry('property:' + property) || referenceBook.openEntry('symbol:' + property);
}
const referenceBookButton = button('Biblioteca de referência offline', () => referenceBook.open());
referenceBookButton.id = 'reference-learning';
referenceBookButton.dataset.commandIcon = 'book';
document.querySelector('.commands').append(referenceBookButton);
for (const [id, label, run] of [
  ['tutorial-actions', 'Tutorial de Ações e Animações', () => learningCenter.start('action-animation')],
  [
    'learning-actions-examples',
    'Exemplos de interações',
    () => {
      referenceBook.open();
      referenceBook.category.value = 'recipe';
      referenceBook.search.value = 'botão';
      referenceBook.renderList();
      referenceBook.select(referenceBook.catalog.find(e => e.id === 'recipe:button_animation_chain'));
    },
  ],
]) {
  const command = button(label, run);
  command.id = id;
  command.dataset.commandIcon = 'book';
  document.querySelector('.commands').append(command);
}

const dialogLayoutObserver = new MutationObserver(() => {
  for (const dialog of document.querySelectorAll('dialog[open].studio-tool,dialog[open].animation-dialog'))
    workspace.dialog(dialog, dialog.getAttribute('aria-label') || 'panel');
});
dialogLayoutObserver.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
function navigateProblem(target, issue) {
  if (doc() !== target) {
    selectDocument(documents.indexOf(target));
    editSelection = null;
    selected = null;
    rootName = '';
    syncCode();
    render();
  }
  setMode('split');
  const pos = Math.min(issue.offset || 0, editor.state.doc.length);
  if (target.valid) {
    const path = controlPathAt(target, pos),
      node = lastScene.items.find(n => n.editable && keyOf(n.path) === keyOf(path));
    if (node) selectItem(node);
  }
  editor.dispatch({ selection: { anchor: pos }, effects: codeScrollIntoView(pos, { y: 'center' }) });
  editor.focus();
}
// As mesmas linhas no formato do painel Problemas: o arquivo pode nem estar aberto.
function packProblems() {
  return packIssues().map(issue => {
    const row = assets.invalidFiles.find(file => file.path === issue.file);
    return {
      ...issue,
      category: 'pack',
      document: {
        name: issue.relative || assets.sources.get(assets.project)?.label || 'Pack',
        path: issue.file,
      },
      line: row?.line,
      column: row?.column,
      recommendation: issue.file
        ? 'Abra o arquivo e corrija o JSON. Enquanto isso, ele fica fora da indexação.'
        : 'Confira se o arquivo original está íntegro.',
    };
  });
}
problems = new ProblemsPanel({
  pack: packProblems,
  extra: () => {
    if (!variableStudio) return [];
    return variableStudio
      .diagnostics()
      .flatMap(issue => {
        const target = documents.find(
          document => document.data === issue.source.data || document.path === issue.source.path,
        );
        if (!target) return [];
        const offset = target.offset(issue.path),
          before = target.text.slice(0, offset).split('\n');
        return [
          {
            ...issue,
            document: target,
            category: 'variables-definitions',
            offset,
            line: before.length,
            column: before.at(-1).length + 1,
            recommendation: 'Consulte Variáveis e Definições para examinar escopos e referências.',
          },
        ];
      })
      .slice(0, 2000);
  },
  documents: () => documents,
  worker: diagnosticWorker,
  registry,
  assets,
  cache: diagnosticCache,
  navigate: (target, issue) => {
    if (issue.file) return openPackIssue(issue);
    if (documents.includes(target)) navigateProblem(target, issue);
  },
  changed: () => changed(),
  values: () => simulator.values,
  open: openSourceDefinition,
  simulate: name => {
    $('simulation').hidden = false;
    simulator.search.value = name;
    simulator.refresh();
  },
  dialog: d => workspace.dialog(d, 'problems'),
});
const problemsButton = button('Problemas e Diagnósticos', () => problems.open());
problemsButton.id = 'problems';
advancedTools.append(problemsButton);
const count = button('● 0  △ 0  · 0', () => problems.open());
count.id = 'problem-count';
document.querySelector('footer').append(count);
window.addEventListener('keydown', event => {
  if (event.key === 'F8' && !document.querySelector('dialog[open]')) {
    event.preventDefault();
    const issues = diagnosticCache.get(editDoc(), registry, assets).filter(i => i.severity === 'error'),
      pos = editor.state.selection.main.head,
      issue = event.shiftKey
        ? issues
            .slice()
            .reverse()
            .find(i => i.offset < pos) || issues.at(-1)
        : issues.find(i => i.offset > pos) || issues[0];
    if (issue) navigateProblem(editDoc(), issue);
  }
});

inventoryWorkbench = new InventoryWorkbench({
  doc,
  simulator,
  inventory: inventoryState,
  catalog: () => itemCatalog(assets),
  change: () => draw(),
  elements: elementTools,
  items: inventoryTools,
});
const workbenchButton = button('Inventário completo · categorias e crafting', () =>
  inventoryWorkbench.open(),
);
workbenchButton.id = 'inventory-workbench';
advancedTools.append(workbenchButton);
function resetScenarioInteraction() {
  stopPreparation();
  clearTimeout(simulator.hudTimer);
  cancelAnimationFrame(dragFrame);
  dragFrame = 0;
  drag = null;
  marqueeTool?.cancel?.();
  interactions.cancel();
  inventoryTools.enabled = false;
  inventoryTools.drag = null;
  inventoryTools.hover = null;
  inventoryTools.pointerClient = null;
  inventoryTools.clearGhost();
  if (marqueeTool) marqueeTool.start = null;
  if (!inGame) $('interact').checked = false;
}
scenarioTransactions = new ScenarioTransactions({
  document: doc,
  capture: () => ({
    width: $('width').value,
    height: $('height').value,
    selected,
    editSelection,
    rootName,
    values: structuredClone(simulator.values),
    entries: structuredClone(simulator.entries),
    keys: new Set(simulator.scenarioKeys),
    interactions: structuredClone(interactions.states),
    bindings: structuredClone(interactions.bindings),
    scroll: new Map(scrollStates),
    preview: structuredClone(previewState.forDocument(doc())),
    crafting: inventoryTools.crafting,
    recipeStamp: inventoryTools.recipeStamp,
    workbench: structuredClone(inventoryWorkbench.state()),
    inventory: structuredClone(inventoryState.state(doc())),
  }),
  restore: s => {
    $('width').value = s.width;
    $('height').value = s.height;
    selected = s.selected;
    editSelection = s.editSelection;
    rootName = s.rootName;
    inventoryTools.crafting = s.crafting;
    inventoryTools.recipeStamp = s.recipeStamp;
    simulator.values = s.values;
    simulator.entries = s.entries;
    simulator.scenarioKeys = s.keys;
    interactions.states = s.interactions;
    interactions.bindings = s.bindings;
    scrollStates.clear();
    for (const [k, v] of s.scroll) scrollStates.set(k, v);
    previewState.documents.set(doc(), s.preview);
    inventoryWorkbench.docs.set(doc(), s.workbench);
    inventoryState.state(doc()).clear();
    for (const [k, v] of s.inventory) inventoryState.state(doc()).set(k, v);
  },
  resetInteraction: resetScenarioInteraction,
  commit: async ({ isCurrent = () => true } = {}) => {
    scrollStates.clear();
    inventoryWorkbench.adoptContext();
    const scene = currentLayout(),
      textures = new Set(
        scene.items
          .filter(n => !n.hidden && n.alpha > 0)
          .flatMap(n =>
            [n.value.texture, ...(n.value.type === 'custom' ? preview.customTextures(n) : [])].filter(
              t =>
                typeof t === 'string' &&
                !assets.images.get(t)?.naturalWidth &&
                !['missing', 'error'].includes(assets.imageStatus.get(t)?.state),
            ),
          ),
      );
    if (textures.size) {
      await Promise.all([...textures].map(t => assets.load(t)));
      if (!isCurrent()) return;
      textureRevision++;
    }
    if (!isCurrent()) return;
    draw();
    renderInspector();
    simulator.renderList();
  },
  release: () => {
    resetScenarioInteraction();
  },
  error: e => toast('Cenário não aplicado: ' + e.message + ' · edição preservada.'),
  metrics: () => ({
    layouts: performanceStats.misses,
    renders: performanceStats.frames,
    controls: lastScene.items.length,
    bindings: performanceStats.bindingsEvaluated,
    collections: performanceStats.collectionsBuilt,
    controlsCreated: performanceStats.controlsBuilt,
    heap: performance.memory?.usedJSHeapSize,
  }),
});
function applyDetectedScenario(dialog, name, values) {
  dialog.close();
  dialog.remove();
  return scenarioTransactions.run(
    name,
    async () => structuredClone(values),
    prepared => {
      simulator.applyValues(prepared, { scenario: true });
      interactions.reset();
    },
  );
}
variableStudio = new VariableStudio({
  mount: document.querySelector('.work'),
  registry,
  assets,
  browser: textureBrowser,
  sources: variableSources,
  files: variableFiles,
  documentFor: variableDocument,
  create: createVariableFile,
  selection: () => lastScene.items.find(node => node.key === (editSelection?.key || keyOf(selected))),
  globals: effectiveGlobals,
  open: openVariableSource,
  definitionUses: row =>
    definitionIndex
      .uses({ data: row.source.data, name: row.name }, registry)
      .map(use => ({ ...use, source: variableSources().find(source => source.data === use.data) })),
  commit: commitVariableChanges,
  writeLocal: (node, properties) => {
    selectContextScope(node);
    writeNodeProperties(node, properties);
  },
  scenarioValues: () => simulator.values,
  scenario: (name, value) => {
    if (value === undefined) {
      delete simulator.values[name];
      simulator.entries.delete(name);
    } else simulator.applyValues({ [name]: value });
    draw();
    simulator.refresh();
  },
  save: target => save(false, target),
  undo,
  redo,
  measure: () => {
    editor.requestMeasure();
    workspace?.position();
  },
});
const variableButton = button('Variáveis e Definições', () => variableStudio.open());
variableButton.id = 'variables-definitions';
document.querySelector('.toolbar').append(variableButton);
const screenContentsButton = button('Contextos da UI / Screen Contents', () =>
  screenContentsDialog({
    activate: activateUIContext,
    document: doc,
    root: () => rootName,
    registry,
    scene: () => lastScene,
    source: data => assets.documentSources.get(data),
    error: toast,
    focus: node => {
      editingContext = {
        document: doc(),
        key: node.key,
        rootName,
        label: node.runtimeName || node.name,
        exclusive: true,
      };
      selectItem(node);
      toast(
        'Contexto: ' +
          (node.runtimeName || node.name) +
          ' · clique nos filhos; a raiz é acessível pelo breadcrumb.',
      );
    },
    select: selectItem,
    open: definition => {
      const source = definitionTarget(definition);
      if (!source) return;
      selectDocument(documents.indexOf(source.document));
      rootName = source.path[0];
      selected = source.path;
      editSelection = null;
      syncCode();
      render();
    },
    manual: name => {
      rootName = name;
      selected = null;
      editSelection = null;
      editingContext = null;
      render();
    },
    clear: () => {
      editingContext = null;
      clearPreviewSelection();
    },
  }),
);
screenContentsButton.id = 'screen-contents';
document.querySelector('.toolbar').append(screenContentsButton);
const subinterfacesButton = button('Subinterfaces / contexto', () => {
  const dialog = document.createElement('dialog');
  dialog.className = 'symbol-browser';
  const title = document.createElement('h2');
  title.textContent = 'Subinterfaces e contexto de jogo';
  dialog.append(title);
  const features = new Set(),
    branches = knownBranches(doc().data, rootName, features);
  for (const example of contextualPayloads()) {
    dialog.append(
      button('Dados desta composição · ' + example.name, () => {
        payloadOrigins.set(doc(), example.name);
        return applyDetectedScenario(dialog, example.name, example.values);
      }),
    );
    dialog.append(
      button('Abrir composição completa · ' + example.name, async () => {
        const file = assets.files.find(f => f.relative === example.file);
        if (!file) throw Error('Arquivo de entrada ausente.');
        dialog.close();
        dialog.remove();
        await prepareOpen(async () => {
          addDocument(await window.studio.read(file.path));
          simulator.applyValues(example.values, { scenario: true });
          payloadOrigins.set(doc(), example.name);
          $('width').value = example.width;
          $('height').value = example.height;
          render();
        });
        $('fit').click();
      }),
    );
  }
  if (features.has('#dressing_room_button_visible') && features.has('#realms_promo_visible'))
    dialog.append(
      button('Tela inicial · conectado, com Realms', () =>
        applyDetectedScenario(dialog, 'Tela inicial · conectado', {
          '$supports_launching_legacy_version': true,
          '#show_paper_doll': true,
          '#realms_promo_visible': true,
          '#not_realms_promo_visible_and_supports_launching_legacy_version': false,
          '#editions_visible_and_not_realms_promo_visible': false,
          '#persona_and_skins_enabled': true,
          '#dressing_room_button_visible': true,
          '#is_paper_doll_visible': true,
          '#friends_drawer_button_enabled': true,
          '#gamertag_pic_and_label_visible': true,
        }),
      ),
    );
  const enchantmentCollection = discoverCollectionSchemas(lastScene, registry).collections.get(
    'enchant_buttons',
  );
  if (
    enchantmentCollection &&
    ['#selectable_button_visibility', '#runes', '#cost'].every(key => enchantmentCollection.fields.has(key))
  )
    dialog.append(
      button('Encantamentos · 3 opções simuladas', () =>
        applyDetectedScenario(dialog, 'Encantamentos · dados de exemplo', {
          '#enchant_buttons': [1, 2, 3].map(cost => ({
            '#cost': String(cost),
            '#runes': 'Encantamento ' + cost,
            '#selectable_button_visibility': true,
            '#unselectable_button_visibility': false,
            '#selectable_dust_is_visible': true,
            '#unselectable_dust_is_visible': false,
          })),
        }),
      ),
    );
  const contexts = features.has('#needs_crafting_table')
    ? [
        ['Inventário pessoal · 2×2', 'inventory_screen', 'survival', false],
        ['Bancada · 3×3', 'inventory_screen', 'survival', true],
        ['Livro de receitas · 3×3', 'inventory_screen', 'recipe', true],
        ['Criativo / categorias', 'inventory_screen', 'creative', false],
      ]
    : [];
  for (const [label, file, mode, table] of contexts)
    dialog.append(
      button(label, () => {
        dialog.close();
        dialog.remove();
        return scenarioTransactions.run(
          label,
          async ({ signal }) => {
            let recipes = inventoryTools.recipes;
            if (!recipes) {
              recipes = [];
              const library = await window.studio.recipeLibrary();
              for (let i = 0; i < library.length; i++) {
                if (signal.aborted) return [];
                try {
                  recipes.push(...parseRecipes(parseUI(library[i].text).data));
                } catch {}
                if (i % 40 === 0) await new Promise(r => setTimeout(r, 0));
              }
            }
            return recipes;
          },
          recipes => {
            simulator.applyValues(inventoryBindings(mode, inventoryWorkbench.state().category, table, 0), {
              scenario: true,
            });
            Object.assign(inventoryWorkbench.state(), { mode, table });
            inventoryWorkbench.apply(false);
            interactions.reset();
            lastScene = currentLayout();
            const slots = inventoryTools.slots(),
              input = slots.find(s => /craft.*input/.test(s.collection))?.collection,
              output = slots.find(s => /craft.*(output|result)/.test(s.collection))?.collection;
            inventoryTools.recipes = recipes;
            if (input && output) {
              inventoryTools.crafting = { document: doc(), input, output };
              inventoryTools.updateRecipe();
            }
            if (mode === 'recipe') {
              const catalog = itemCatalog(assets),
                rows = [...new Set(recipes.map(r => r.result.id))]
                  .map(id => catalog.find(i => i.id === id))
                  .filter(Boolean)
                  .slice(0, 60);
              Object.assign(inventoryWorkbench.state(), { category: 'search' });
              inventoryWorkbench.state().rows.search = rows;
              inventoryWorkbench.apply(false);
            }
          },
        );
      }),
    );
  if (branches.some(b => b.keys.includes('#student_view_visible'))) {
    for (const [label, mode, count] of [
      ['NPC estudante · sem botões', 'student', 0],
      ['NPC estudante · com 3 botões', 'student', 3],
      ['NPC estudante · com 6 botões', 'student', 6],
      ['NPC professor · edição básica', 'teacher', 0],
      ['NPC professor · opções avançadas', 'teacher-advanced', 0],
    ])
      dialog.append(button(label, () => applyDetectedScenario(dialog, label, npcScenario(mode, count))));
  }
  if (branches.length) {
    const heading = document.createElement('h3');
    heading.textContent = 'Condições detectadas no JSON';
    dialog.append(heading);
    for (const branch of branches) {
      const entry = button(
        branch.label.split(' / ').slice(-3).join(' / ') + ' · ' + branch.keys.join(', '),
        () => applyDetectedScenario(dialog, branch.label, branch.values),
      );
      entry.title = JSON.stringify(branch.values, null, 2);
      dialog.append(entry);
    }
  }
  if (!branches.length)
    dialog.append(
      button('Cenário genérico · editar dependências', () => {
        dialog.close();
        dialog.remove();
        $('simulation').hidden = false;
        simulator.kind.value = 'all';
        simulator.search.value = '';
        simulator.refresh();
      }),
    );
  const note = document.createElement('p');
  note.textContent = 'Controles de estado encontrados nesta composição (sem executar scripts do addon):';
  dialog.append(note);
  for (const n of lastScene.items.filter(
    n => ['toggle', 'dropdown'].includes(n.value.type) && !n.hidden && !n.stateHidden,
  ))
    dialog.append(
      button((interactions.states.get(n.key)?.checked ? '✓ ' : '') + n.runtimeName, () => {
        activateControl(n);
        dialog.close();
        dialog.remove();
      }),
    );
  if (inventoryTools.slots().length)
    dialog.append(
      button('Preencher inventário com itens de teste', () => {
        const items = itemCatalog(assets),
          slots = inventoryTools.slots().filter(s => /inventory|hotbar/.test(s.collection));
        if (!items.length || !slots.length)
          throw Error('Este contexto não tem slots de inventário ou itens carregados.');
        const seen = new Set();
        for (const slot of slots) {
          const key = slot.collection + '|' + slot.index;
          if (seen.has(key)) continue;
          seen.add(key);
          const item = items[(seen.size - 1) % items.length];
          inventoryState.set(doc(), slot.collection, slot.index, {
            ...item,
            count: Math.min(64, item.maxStack || 64),
          });
          if (seen.size >= 36) break;
        }
        draw();
        dialog.close();
        dialog.remove();
        toast(seen.size + ' slots preenchidos com dados de teste; JSON preservado.');
      }),
    );
  if (inventoryTools.slots().length)
    dialog.append(
      button('Itens e receitas simuladas', () => {
        dialog.close();
        dialog.remove();
        inventoryTools.open();
      }),
    );
  dialog.append(
    button('Fechar', () => {
      dialog.close();
      dialog.remove();
    }),
  );
  document.body.append(dialog);
  dialog.showModal();
});
subinterfacesButton.id = 'subinterfaces';
// UX-21: Cenários desta UI abre o mesmo diálogo e é o item que fica no menu.
subinterfacesButton.dataset.menuHidden = '';
document.querySelector('.toolbar').append(subinterfacesButton);
const detectedScenariosButton = button('Cenários desta UI', () => subinterfacesButton.click());
detectedScenariosButton.id = 'addon-scenarios';
document.querySelector('.toolbar').append(detectedScenariosButton);
const dynamicScenarios = new DynamicScenarios({
  doc,
  simulator,
  assets,
  scene: catalog,
  registry: () => registry,
  run: fn => scenarioTransactions.run('Dados dinâmicos', async () => null, fn),
  selection: () => lastScene.items.find(n => n.key === keyOf(selected)),
  override: (n, k, v) => previewState.set(doc(), n.key, k, v),
  change: () => {
    draw();
    simulator.renderList();
  },
});
const dynamicButton = button('Editor de Cenários Dinâmicos', () => dynamicScenarios.open());
dynamicButton.id = 'dynamic-scenarios';
advancedTools.append(dynamicButton, scenariosButton);
const playerScenario = new PlayerScenario({
  registry,
  scene: catalog,
  values: () => simulator.values,
  changed: () => {
    draw();
    simulator.renderList();
  },
  select: selectItem,
  collections: name => {
    const state = dynamicScenarios.state();
    state.kind = 'collection';
    state.collection = name;
    dynamicScenarios.open();
  },
});
const playerButton = button('Cenário de jogador / HUD', () => playerScenario.open());
playerButton.id = 'player-scenario';
advancedTools.append(playerButton);
const playerInlineButton = button('Cenário de jogador e HUD', () => playerScenario.open());
simulationPanel.prepend(playerInlineButton);
simulator.playerPanelButton = playerInlineButton;

advancedTools.append(
  button('Preparação / dependências', async () => {
    let graph = preparedGraphs.get(doc().data);
    if (!graph || !dependencyIndex.valid(graph, registry)) graph = await prepareDependencies();
    const d = document.createElement('dialog');
    d.className = 'symbol-browser';
    d.setAttribute('aria-label', 'Preparação e dependências');
    const heading = document.createElement('h2'),
      stats = document.createElement('pre');
    heading.textContent = 'Preparação e dependências';
    stats.textContent = JSON.stringify(
      {
        phase: preparation.phase,
        pending: preparation.pending,
        timings: preparation.timings,
        worker: preparation.worker,
        files: graph?.files.size,
        definitions: graph?.definitions.length,
        resolved: graph?.references.filter(r => r.target).length,
        unresolved: graph?.references.filter(r => !r.target).length,
        cycles: graph?.cycles,
        external: preparation.external,
        parse: resourceParseStats,
        states: preparation.states,
      },
      null,
      2,
    );
    d.append(heading, stats);
    for (const [file] of graph?.files || []) {
      const details = document.createElement('details'),
        summary = document.createElement('summary');
      summary.textContent = file;
      details.append(summary);
      for (const def of graph.definitions.filter(n => n.file?.path === file))
        details.append(
          button(def.id + ' · ' + def.path.join('/'), () => {
            d.close();
            d.remove();
            const existing = documents.find(x => x.path === file),
              source = assets.documentSources.get(def.context);
            if (existing) selectDocument(documents.indexOf(existing));
            else if (source) {
              jumpDocument({
                name: source.relative.split('/').at(-1),
                path: file,
                text: source.text,
                readOnly: !editableRole(source.role),
                lossless: source.lossless,
              });
              active = documents.length - 1;
            } else return;
            selected = def.path;
            editSelection = null;
            rootName = def.path[0];
            syncCode();
            setMode('split');
            render();
          }),
        );
      d.append(details);
    }
    const failures = document.createElement('pre');
    failures.textContent = JSON.stringify(
      {
        unresolved: graph?.references
          .filter(r => !r.target)
          .map(r => ({
            reference: r.reference,
            namespace: r.context.namespace,
            path: r.path,
            searched: [
              ...new Set(
                registry.documents
                  .filter(
                    d =>
                      d.namespace ===
                      (r.reference.includes('.') ? r.reference.split('.')[0] : r.context.namespace),
                  )
                  .map(d => assets.documentSources.get(d)?.path)
                  .filter(Boolean),
              ),
            ],
          })),
        dynamic: graph?.pending,
        candidates: graph?.references
          .filter(r => r.candidates.length > 1)
          .map(r => ({ reference: r.reference, selected: r.target?.name, candidates: r.candidates })),
      },
      null,
      2,
    );
    d.append(
      failures,
      button('Fechar', () => {
        d.close();
        d.remove();
      }),
    );
    document.body.append(d);
    d.showModal();
  }),
);
advancedTools.append(
  button('Desempenho / profiling', () => {
    const d = document.createElement('dialog'),
      out = document.createElement('pre'),
      heading = document.createElement('h2');
    heading.textContent = 'Desempenho';
    d.setAttribute('aria-label', 'Desempenho');
    out.className = 'performance-view';
    let timer;
    const refresh = () => {
      const rows = performanceStats.samples;
      const ms = rows.reduce((s, r) => s + r.frameMs, 0) / Math.max(1, rows.length);
      out.textContent = JSON.stringify(
        {
          frames: performanceStats.frames,
          frameMs: ms,
          layoutMs: performanceStats.layoutMs,
          bindingsMs: performanceStats.bindingsMs,
          renderMs: performanceStats.renderMs,
          controls: performanceStats.controls,
          drawn: performanceStats.drawn,
          layoutCacheHits: performanceStats.hits,
          geometryCacheHits: performanceStats.geometryHits,
          layoutCacheMisses: performanceStats.misses,
          decodedTextures: assets.images.size,
          decodedTextureMB: (assets.decodedBytes || 0) / 1048576,
          heapMB: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 'indisponível',
          preparation: {
            phase: preparation.phase,
            pending: preparation.pending,
            timings: preparation.timings,
            states: preparation.states,
            files: preparation.graph?.files.size,
            references: preparation.graph?.references.length,
            unresolved: preparation.graph?.references.filter(r => !r.target).length,
            cycles: preparation.graph?.cycles,
            parse: resourceParseStats,
            dependencyCacheHits: dependencyIndex.hits,
            sceneEvictions: layoutVariants.evictions,
            external: preparation.external,
          },
          fps: 'Sob demanda: sem loop ocioso. Frame ms mede trabalho, não FPS de apresentação.',
        },
        null,
        2,
      );
    };
    d.append(
      heading,
      out,
      button('Iniciar captura', () => {
        clearInterval(timer);
        performanceStats.profiling = true;
        performanceStats.samples = [];
        timer = setInterval(refresh, 1000);
        refresh();
      }),
      button('Parar captura', () => {
        performanceStats.profiling = false;
        clearInterval(timer);
        refresh();
      }),
      button('Fechar', () => {
        clearInterval(timer);
        d.close();
        d.remove();
      }),
    );
    d.addEventListener('close', () => {
      performanceStats.profiling = false;
      clearInterval(timer);
    });
    document.body.append(d);
    refresh();
    d.showModal();
  }),
);
const viewOptions = document.createElement('details');
viewOptions.className = 'view-options';
const voTitle = document.createElement('summary');
voTitle.textContent =
  'Opções · Ctrl+arraste seleciona por área: esquerda→direita contém; direita→esquerda intersecta';
viewOptions.append(voTitle);
for (const label of [...document.querySelectorAll('.viewbar>label')])
  if (label.querySelector('input[type=checkbox]')) viewOptions.append(label);
document.querySelector('.viewbar').append(viewOptions);
workspaceChrome = new WorkspaceChrome({ workspace, inventory: inventoryTools, playback, settings });
// O item abre o seletor de texturas, cujo título é Texturas (UX-21).
const textureLibraryButton = button('Texturas', () => textureBrowser.open({}));
textureLibraryButton.id = 'texture-library';
workspaceChrome.bank.append(textureLibraryButton);
workspaceChrome.register(textureLibraryButton, 'resources', 'image');
const renderExporter = new RenderExport({
  assets,
  preview: () => preview,
  size: () => ({ width: Number($('width').value), height: Number($('height').value) }),
  time: () => playback.time,
  identity: () => documentIdentity(doc()) + '|' + doc().revision + '|' + rootName + '|' + registry.revision,
  frame: at => {
    const state = { ...playback, enabled: true, time: at },
      base = currentLayout(),
      scene = canProjectRuntimeAnimations(base, registry)
        ? projectRuntimeAnimations(
            relayoutScene(base, base.viewport.w, base.viewport.h, layoutOptions()),
            registry,
            state,
            layoutOptions(),
          )
        : layout(
            doc().data,
            rootName,
            registry,
            Number($('width').value),
            Number($('height').value),
            effectiveGlobals(),
            { ...layoutOptions(), playback: state },
          );
    updatePaintAnimations(scene, registry, state);
    return animationTools?.active ? animationTools.previewScene(scene, at, { transport: false }) : scene;
  },
});
const exportRenderButton = button('Exportar render', () => renderExporter.open());
exportRenderButton.id = 'export-render';
workspaceChrome.iconize(exportRenderButton, 'image', 'Exportar render · PNG / GIF');
$('save').after(exportRenderButton);
workspaceChrome.register(exportRenderButton, 'file', 'image');
drawControls = new DrawControls({
  chrome: workspaceChrome,
  preview,
  document: doc,
  editDocument: editDoc,
  scene: () => lastScene,
  target: insertionTarget,
  preset: type =>
    type === 'button' && registry.lookup('common_buttons.light_text_button', doc().data)
      ? {
          name: 'button@common_buttons.light_text_button',
          value: { '$button_text': 'Botão', '$pressed_button_name': '' },
        }
      : // A imagem desenhada ocupa a caixa desenhada; sem isso keep_ratio (padrão true)
        // encolhe a textura para a proporção dela dentro da caixa.
        { name: type, value: type === 'image' ? { ...templates.image, keep_ratio: false } : templates[type] },
  insert: (selection, payload) =>
    withCopyChoice(() => insertElement(selection, payload, 'Desenhar controle', false)),
  error: toast,
  status: text => ($('status').textContent = text),
  // A mensagem da ferramenta sai com ela, sem apagar outra que já tomou o lugar.
  restoreStatus: text => {
    const shown = $('status').textContent;
    if (shown === text || shown === interfaceLanguage?.t(text)) refreshStatus();
  },
  unavailable: () =>
    inGame
      ? 'Saia do In Game para desenhar controles.'
      : mode === 'code'
        ? 'Mude para Visual ou Dividido para desenhar no preview.'
        : '',
  wholePixels: () => guideSettings.wholePixels !== false,
  // A borda que segue o ponteiro encaixa como alça (handle) e as guias voltam para a ferramenta.
  snap: (rect, event, parent, handle = null) => {
    const snapped = snapRect(
      rect,
      guideCandidates(lastScene, {
        parent: lastScene.items.find(node => node.key === parent?.key) || parent,
      }),
      {
        zoom: Number($('zoom').value),
        threshold: guideSettings.sensitivity,
        disabled: event.ctrlKey || !guideSettings.enabled,
        handle,
      },
    );
    return { rect: snapped.rect, guides: guideSettings.show ? snapped.guides : [] };
  },
});

const layerView = new LayerView({
  preview,
  settings,
  scene: () => ({ items: preview.items }),
  selected: () => lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected))),
  translate: text => interfaceLanguage?.t(text) ?? text,
  prepare: () => {
    nudgeController?.flush();
    drawControls?.cancel();
    const owner = doc(),
      revision = owner.revision,
      running = playback.running;
    playback.running = false;
    return () => {
      if (doc() === owner && owner.revision === revision && running) {
        playback.running = true;
        tickAt = performance.now();
        scheduleTick();
      }
    };
  },
  select: (node, event) => {
    const current = lastScene.items.find(n => n.key === node.key);
    if (!current) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey) selectWithModifiers(current, event);
    else selectItem(current);
  },
  closed: () => draw(),
});
const layerViewButton = button('Camadas 3D', async () => {
  layerViewButton.disabled = true;
  try {
    await prepareVisibleResources();
  } catch (error) {
    toast(error.message);
  } finally {
    layerViewButton.disabled = false;
  }
  layerView.open();
});
layerViewButton.id = 'preview-layers-3d';
workspaceChrome.iconize(layerViewButton, 'layers', 'Camadas 3D');
workspaceChrome.register(layerViewButton, 'view', 'layers');
guidesButton.parentElement.append(layerViewButton);

const contextsQuick = button('Contextos', () => screenContentsButton.click());
contextsQuick.id = 'preview-contexts';
workspaceChrome.iconize(contextsQuick, 'context', 'Contextos');
document.getElementById('in-game').after(contextsQuick);
const actionFormPresetButton = button('Action Form por título', () =>
  actionFormPresetDialog({
    create: (data, title) => {
      addDocument({ name: 'server_form.json', text: JSON.stringify(data, null, 2) });
      doc().saved = '';
      simulator.applyValues({
        '#title_text': title,
        '#form_text': 'Escolha uma opção enviada pelo Behavior Pack.',
      });
      rootName = 'studio_action_layout';
      changed();
      $('fit').click();
    },
    createProject: project => {
      const bundle = crypto.randomUUID();
      for (const file of [
        ...project.files.filter(row => row.name !== 'server_form.json'),
        project.files.find(row => row.name === 'server_form.json'),
      ]) {
        addDocument({ name: file.name, text: JSON.stringify(file.data, null, 2) });
        doc().saved = '';
        doc().formBundle = bundle;
        doc().contextProject = null;
      }
      variableStudio?.close?.();
      simulator.applyValues({
        '#title_text': project.title,
        '#form_text': 'Escolha uma opção enviada pelo Behavior Pack.',
      });
      rootName = project.root;
      changed();
      $('fit').click();
    },
  }),
);
actionFormPresetButton.id = 'new-action-form';
workspaceChrome.bank.append(actionFormPresetButton);
workspaceChrome.register(actionFormPresetButton, 'file', 'button');
// Nome que o jogo já usa criaria uma UI que se mistura com a tela vanilla.
function reservedUiName(name) {
  const relative = 'ui/' + name + '.json';
  if (vanillaRelatives().has(relative) || knownScreen(relative))
    return relative + ' já é um arquivo do jogo. Escolha outro nome para a UI.';
  return assets.documents.some(
    data => data.namespace === name && assets.documentSources.get(data)?.role === 'vanilla',
  )
    ? 'O namespace ' + name + ' já é usado pelo jogo. Escolha outro nome para a UI.'
    : '';
}
const newPackButton = button('Novo pack', () => {
  if (!window.studio.createPack) throw Error('Novo pack está disponível no aplicativo desktop.');
  openNewPackDialog({
    t: text => interfaceLanguage?.t(text) ?? text,
    chooseFolder: () => window.studio.choosePackFolder(),
    reserved: reservedUiName,
    create: async values => {
      const created = await window.studio.createPack(values);
      await indexFolder(created.folder);
      clearAssetPreview();
      workspaceHome?.close();
      await prepareOpen(async () => addDocument(await window.studio.read(created.file)));
      toast('Pack criado em ' + created.folder.root + '. Desenhe a UI e salve para ela ficar no pack.');
    },
  });
});
newPackButton.id = 'new-pack';
workspaceChrome.bank.append(newPackButton);
workspaceChrome.register(newPackButton, 'file', 'folder');
async function writeScreenLink(link, text) {
  const project = openPack(assets),
    file = project.files.find(row => row.relative === link.relative),
    tab = file && documents.find(d => d.path === file.path);
  if (tab) {
    tab.setText(text);
    if (tab === editDoc()) syncCode();
    if (!(await save(false, tab))) return;
  } else {
    const result = await window.studio.saveProjectUi({
      project: assets.project,
      relative: link.relative,
      text,
      expected: project.texts.find(row => row.path === file?.path)?.text ?? null,
    });
    await indexFolder(result.folder);
    render();
  }
  toast(
    'UI ligada à tela em ' +
      link.relative +
      '. Ligação ainda não validada no jogo: exporte o pack e confira a tela no Minecraft.',
  );
}
const screenLinkButton = button('Ligar a uma tela do jogo', async () => {
  // O arquivo da tela pode ter sido criado ou mudado fora do aplicativo.
  await refreshProjectIndex();
  const project = openPack(assets);
  if (!project) throw Error('Abra um pack ou crie um com Novo pack, na tela Início.');
  if (project.mount)
    throw Error('Abra a pasta do pack, onde fica manifest.json, para ligar a UI a uma tela do jogo.');
  const rows = packUiRows(project),
    controls = packControls(rows, vanillaRelatives()),
    current = relative => rows.find(row => row.relative === relative)?.text ?? null;
  if (!controls.length) throw Error('Este pack ainda não tem UI para ligar. Salve uma UI na pasta ui/.');
  openScreenLinkDialog({
    screens: screenChoices(
      assets.documents
        .map(data => ({ data, file: assets.documentSources.get(data) }))
        .filter(row => row.file?.role === 'vanilla')
        .map(row => ({ relative: row.file.relative, data: row.data })),
    ),
    controls,
    preferred: { namespace: doc().data?.namespace, control: rootName },
    current,
    apply: (link, text) =>
      text === current(link.relative)
        ? toast('Esta UI já está ligada a essa tela. Nada mudou.')
        : writeScreenLink(link, text),
  });
});
screenLinkButton.id = 'link-screen';
workspaceChrome.bank.append(screenLinkButton);
workspaceChrome.register(screenLinkButton, 'file', 'link');
workspaceHome = new WorkspaceHome({
  chrome: workspaceChrome,
  vanillaFiles: () =>
    [...assets.sources.values()]
      .filter(source => source.role === 'vanilla')
      .flatMap(source =>
        (source.files || [])
          .filter(
            file =>
              /^ui\/.*\.jsonc?$/i.test(file.relative || '') && !/\/_ui_defs\.json$/i.test(file.relative),
          )
          .map(file => ({ ...file, library: source.label || 'Samples' })),
      ),
  openVanilla: file => openUIValue(() => window.studio.read(file.path), file.relative),
  installVanilla: () => vanillaLibraryPanel.open(),
  locale: () => appLocale(settings.values),
  learning: () => learningCenter.open(),
  recents: () => window.studio.recentEntries?.() || Promise.resolve([]),
  removeRecent: file => window.studio.removeRecent(file),
  open: file => openUIValue(() => window.studio.openRecent(file), file.split(/[\\/]/).at(-1)),
});
if (!window.studio.testMode) void workspaceHome.open();
const recentSnapshots = new RecentSnapshots({
  document: doc,
  canvas: () => preview.canvas,
  hidden: () => !workspaceHome.root.hidden,
  store: (file, image) => window.studio.recentThumbnail({ file, image }),
});
nudgeController = new OffsetNudgeSession({
  error: error => {
    toast(error.message);
    console.error(error);
  },
  pending: () => syncUnsavedWork(),
  begin: (previous, key) => {
    if (drag || animationTools?.previewGesture) return null;
    if (!doc().valid || !editDoc().valid) throw Error('Corrija o JSON antes de editar visualmente.');
    if (previous.group) return groupNudgeState();
    if (layoutCache?.data !== doc().data || !registry.documents.includes(editDoc().data)) {
      clearTimeout(codeRenderTimer);
      codeRenderTimer = 0;
      refreshTypedPreview();
    }
    const node = lastScene.items.find(n => n.key === previous.key);
    if (!node) return null;
    const owner = doc(),
      editing = editDoc(),
      revision = owner.revision,
      editingRevision = editing.revision,
      registryRevision = registry.revision,
      context = editingContext,
      mode = editSelection?.mode || 'instance',
      selectedKey = editSelection?.key || keyOf(selected),
      animation = animationTools?.active && animationTools.mode.value === 'keyframe',
      time = playback.time;
    const valid = () =>
      doc() === owner &&
      editDoc() === editing &&
      owner.revision === revision &&
      editing.revision === editingRevision &&
      registry.revision === registryRevision &&
      (editSelection?.key || keyOf(selected)) === selectedKey &&
      editingContext === context &&
      (editSelection?.mode || 'instance') === mode &&
      !!(animationTools?.active && animationTools.mode.value === 'keyframe') === !!animation &&
      (!animation || (animationTools.owner === owner && playback.time === time));
    if (animation) {
      const a = animationTools,
        tracks = a.propertyTracks(node, 'offset'),
        track = tracks.find(t => t.id === a.activeTrack) || tracks[0];
      if (!a.autoKey.checked && (!track || !track.model.points.some(p => Math.abs(p.time - time) < 0.000001)))
        throw Error('Não há keyframe neste tempo. Ative Auto-key ou adicione um keyframe.');
      const snapshot = a.inspectorPreview.get(node.key);
      return {
        target: node,
        offset: a.propertyValues(node).offset,
        valid,
        start: () => {
          stopPreparation();
          a.host.play(false);
        },
        preview: value => {
          a.inspectorPreview.set(node.key, { ...snapshot, offset: value });
          draw();
        },
        restore: () => {
          if (a.owner === owner) {
            if (snapshot) a.inspectorPreview.set(node.key, snapshot);
            else a.inspectorPreview.delete(node.key);
          }
        },
        redraw: () => draw(),
        commit: value => a.writeInspectorProperties(node, { offset: value }),
      };
    }
    const state = previewState.forDocument(owner).get(node.key),
      prior = state?.offset,
      offset = prior ?? writtenNode(node).raw.offset ?? node.value.offset ?? [0, 0];
    if (generatedControl(node) && !['definition', 'template'].includes(mode)) {
      if (!document.querySelector('dialog[open]'))
        writeNodeProperties(node, { offset: nudgeOffset(offset, key) });
      return null;
    }
    return {
      target: node,
      offset,
      valid,
      start: () => stopPreparation(),
      preview: value => previewNodeProperty(node, 'offset', value),
      restore: () => previewState.set(owner, node.key, 'offset', prior),
      redraw: () => draw(),
      commit: value => writeNodeProperties(node, { offset: value }),
    };
  },
}).bind(document);
const rangeDesign = installRangeDesign();
appState = {
  toastArea,
  noticeHistory,
  actionDebugger,
  temporaryPreviewMode,
  documentHistory,
  autoSave,
  unsavedWork: currentUnsavedWork,
  recoveryWriter,
  getSelectedControl: () => lastScene.items.find(n => n.key === (editSelection?.key || keyOf(selected))),
  inspectorSearch,
  textureBrowser,
  textureEditor,
  renderExporter,
  codeNavigation,
  navigationSources,
  selectCodeParent,
  layerView,
  createMonacoWorkspace,
  nudgeController,
  installRangeDesign,
  rangeDesign,
  referenceBook,
  recentSnapshots,
  workspaceHome,
  drawControls,
  workspaceChrome,
  variableStudio,
  variableHistory,
  variableSources,
  variableTargetsAt,
  openVariableReference,
  commitVariableChanges,
  activateUIContext,
  selectContextScope,
  discoverUIContexts,
  textureStateGroups,
  writeStateTexture,
  previewTextureState,
  resetTextureStatePreview,
  selectTemplateScope,
  projectTemplateScope,
  getEditingContext: () => editingContext,
  sourceTarget,
  selectEditingDefinition,
  writeNodeProperties,
  definitionIndex,
  propertyPanel,
  preparationWorker,
  registry,
  settings,
  interfaceLanguage,
  localization,
  learningCenter,
  playerScenario,
  clearPreviewSelection,
  workspace,
  problems,
  diagnosticWorker,
  diagnosticCache,
  copySelection,
  pasteSelection,
  actionEditor,
  auditExport,
  documentIdentity,
  verifyFidelity,
  traceSelection,
  closeTab,
  persistedScene,
  preparation,
  dependencyIndex,
  resourceParseStats,
  layoutVariants,
  warmPreparation,
  scenarioTransactions,
  resetScenarioInteraction,
  inventoryWorkbench,
  dynamicScenarios,
  performanceStats,
  previewCamera,
  peeledLayers,
  draw,
  referenceTools,
  inventoryTools,
  inventoryState,
  entityStudio,
  inputPreview,
  vanillaElements,
  animationTools,
  editorLibrary,
  symbolBrowser,
  multiSelection,
  marqueeTool,
  selectWithModifiers,
  groupSelection,
  ungroupSelection,
  reorderControls,
  catalog,
  previewState,
  elementTools,
  ready: false,
  prepareOpen,
  getDocument: doc,
  getEditDocument: editDoc,
  selectItem,
  activateControl,
  setInGame,
  getInGame: () => inGame,
  setGameFullscreen,
  getGameFullscreen: () => gameFullscreen,
  getPreview: () => preview,
  getScene: () => lastScene,
  simulator,
  editor,
  addDocument,
  render,
  select,
  save,
  assets,
  openFolder,
  interactions,
  playback,
  activeDrag: () => drag,
};
// Ganchos de teste: só existem com STUDIO_TEST. No navegador, quem liga é o próprio teste.
installOreEditorLayout(appState);
if (window.studio.testMode || window.STUDIO_TEST === true) window.studioTest = appState;
const leftovers = leftoverDrafts();
async function restoreDefaultSources() {
  $('status').textContent = 'Carregando base vanilla e caminhos salvos…';
  await gameFonts.load();
  const defaults = await window.studio.defaults().catch(error => ({ loaded: [], errors: [error.message] }));
  unavailableSources = defaults.unavailable ?? [];
  adaptWelcome(defaults.vanillaMissing);
  for (const source of defaults.loaded) {
    $('status').textContent = 'Indexando recursos: ' + source.label + '…';
    try {
      await assets.add(source);
    } catch (error) {
      defaults.errors.push(source.label + ': ' + error.message);
    }
    imported = assets.documents;
    $('filecount').textContent = assets.files.length + ' arquivos';
    refreshResources();
    renderFiles();
    render();
  }
  imported = assets.documents;
  $('filecount').textContent = assets.files.length + ' arquivos';
  refreshResources();
  renderFiles();
  render();
  return defaults;
}
safe(async () => {
  const defaults = await inIndexOrder(restoreDefaultSources);
  appState.ready = true;
  updateShortcutHints();
  if (defaults.vanillaMissing) vanillaBaseNotice.show(defaults.vanillaMissing);
  if (defaults.errors.length) toast(defaults.errors.join('\n'));
  else gameFonts.announce();
  appState.onboarding = initializeOnboarding({
    begin: () => workspaceHome.close(),
    setLanguage: value => settings.set('language', value),
    testMode: window.studio.testMode,
    version: __APP_VERSION__,
    learning: () => learningCenter.open(),
    locale: () => appLocale(settings.values),
    manual: () => vanillaLibraryPanel.open(),
    install: async () => {
      const d = await vanillaLibraryPanel.open();
      d.querySelector('#install-vanilla-auto')?.click();
      return d;
    },
  });
  window.studio.onOpenFiles?.(files => void openRequested(files));
})().then(async () => offerDrafts(await leftovers));
