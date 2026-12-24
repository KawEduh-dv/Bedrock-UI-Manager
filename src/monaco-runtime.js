import 'monaco-editor/editor/contrib/wordOperations/browser/wordOperations.js';
import 'monaco-editor/editor/contrib/folding/browser/folding.js';
import 'monaco-editor/editor/contrib/comment/browser/comment.js';
import 'monaco-editor/editor/contrib/wordHighlighter/browser/wordHighlighter.js';
import 'monaco-editor/editor/contrib/bracketMatching/browser/bracketMatching.js';
import 'monaco-editor/editor/contrib/hover/browser/hoverContribution.js';
import 'monaco-editor/editor/contrib/codeAction/browser/codeActionContributions.js';
import 'monaco-editor/editor/contrib/suggest/browser/suggestController.js';
import 'monaco-editor/editor/contrib/snippet/browser/snippetController2.js';
import 'monaco-editor/editor/contrib/find/browser/findController.js';
import * as monaco from 'monaco-editor/editor/editor.api.js';
import { jsonDefaults } from 'monaco-editor/language/json/monaco.contribution.js';
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker';
import JsonWorker from 'monaco-editor/language/json/json.worker.js?worker';
const workers = new Set();
let owners = 0;
globalThis.MonacoEnvironment = {
  ...globalThis.MonacoEnvironment,
  getWorker(_id, label) {
    const worker = label === 'json' ? new JsonWorker() : new EditorWorker();
    workers.add(worker);
    return worker;
  },
};
jsonDefaults.setDiagnosticsOptions({
  validate: false,
  allowComments: true,
  enableSchemaRequest: false,
  schemas: [],
});
export function acquire() {
  owners++;
  return {
    monaco,
    release() {
      if (--owners === 0) {
        for (const worker of workers) worker.terminate();
        workers.clear();
      }
    },
  };
}

jsonDefaults.setModeConfiguration({
  ...jsonDefaults.modeConfiguration,
  completionItems: false,
  diagnostics: false,
  hovers: false,
});
