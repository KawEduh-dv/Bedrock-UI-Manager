// BLD-24: testes que reprovavam na suíte cheia e passavam sozinhos. Aqui eles rodam com a máquina
// cheia simulada (test/slow-event-loop.mjs) e precisam passar do mesmo jeito.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function run(file, pattern, extra = {}) {
  // Sem NODE_TEST_CONTEXT, o filho roda como execução própria, e não como parte deste arquivo.
  const env = { ...process.env, ...extra };
  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(
    process.execPath,
    ['--import', './test/slow-event-loop.mjs', '--test', '--test-reporter=tap', '--test-name-pattern=' + pattern, path.join('test', file)],
    { cwd: root, encoding: 'utf8', timeout: 120000, env },
  );
  const output = result.stdout + result.stderr;
  assert.equal(result.status, 0, output.split(/\r?\n/).filter(line => /not ok|Error|actual|expected/.test(line)).join('\n'));
  assert.match(output, /# pass [1-9]/);
}

test('gravação de recuperação com o laço de eventos lento', () =>
  run('recovery.test.js', 'edição durante a gravação entra na gravação seguinte'));

test('catálogo preso com o laço de eventos lento', () =>
  run('resource-sync.test.js', 'catálogo que nunca consegue reler'));

test('importar de novo reaproveita mesmo quando o relógio vira o passo de 2 s do ZIP', () =>
  run('import-copies.test.js', 'reaproveita|openCopy', { STUDIO_SLOW_LOOP_MS: '0', STUDIO_CLOCK_STEP_MS: '2001' }));
