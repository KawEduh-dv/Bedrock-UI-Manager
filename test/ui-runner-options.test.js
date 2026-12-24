// BLD-23: --help (ou um erro de digitação) era ignorado e a suíte inteira começava, fora da fila.
// BLD-25: sem --fresh, o runner somava resultados velhos da mesma pasta: 122 aprovados num total
// de 113, e reprovados de execuções anteriores.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const runner = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'run-all-ui-tests.mjs');

// Cada teste falso anota no arquivo ran.txt que rodou e sai com o código em <nome>.code (0 sem ele).
const fake = name =>
  `const fs=require('node:fs');fs.appendFileSync('ran.txt','${name}\\n');` +
  `let code=0;try{code=Number(fs.readFileSync('${name}.code','utf8'));}catch{}process.exit(code);`;

async function folder(t, names) {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-runner-options-'));
  t.after(() => fs.rm(temp, { recursive: true, force: true }));
  await fs.mkdir(path.join(temp, 'test'));
  for (const name of names) await fs.writeFile(path.join(temp, 'test', name + '-ui.js'), fake(name));
  return temp;
}
const run = (cwd, args) =>
  spawnSync(process.execPath, [runner, '--concurrency=1', '--out=saida', ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 60000,
  });
const ran = async cwd => (await fs.readFile(path.join(cwd, 'ran.txt'), 'utf8').catch(() => '')).split('\n').filter(Boolean);
const summary = async cwd => JSON.parse(await fs.readFile(path.join(cwd, 'saida', 'results.json'), 'utf8'));

for (const args of [['--help'], ['-h'], ['--filter=um', '--help']])
  test('--help mostra o uso e não roda nada: ' + args.join(' '), async t => {
    const cwd = await folder(t, ['um']),
      result = run(cwd, args);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Uso: node scripts\/run-all-ui-tests\.mjs/);
    assert.match(result.stdout, /--resume/);
    assert.deepEqual(await ran(cwd), []);
    await assert.rejects(fs.access(path.join(cwd, 'saida', 'results.json')));
  });

for (const args of [['--filtr=um'], ['--fresh=sim'], ['--resume', 'extra'], ['--concurrency']])
  test('opção desconhecida não roda nada: ' + args.join(' '), async t => {
    const cwd = await folder(t, ['um']),
      result = run(cwd, args);
    assert.equal(result.status, 2);
    assert.match(result.stderr, /Opção desconhecida/);
    assert.match(result.stderr, /Nada foi executado/);
    assert.deepEqual(await ran(cwd), []);
  });

test('sem --resume, resultado velho da mesma pasta não conta', async t => {
  const cwd = await folder(t, ['um', 'dois', 'tres']);
  // Primeira bateria: os três; dois reprova.
  await fs.writeFile(path.join(cwd, 'dois.code'), '1');
  assert.equal(run(cwd, []).status, 1);
  // Segunda bateria só com um, na mesma pasta, e agora dois passaria: o resumo é só desta bateria.
  await fs.rm(path.join(cwd, 'dois.code'));
  await fs.writeFile(path.join(cwd, 'ran.txt'), '');
  const result = run(cwd, ['--filter=^um']);
  assert.equal(result.status, 0, result.stdout);
  assert.deepEqual(await ran(cwd), ['um']);
  const { summary: totals, results } = await summary(cwd);
  assert.deepEqual(totals, { total: 1, finished: 1, pass: 1, fail: 0, timeout: 0, blocked: 0 });
  assert.deepEqual(
    results.map(row => row.name),
    ['um-ui.js'],
  );
  assert.match(result.stdout, /TOTAL 1 \| APROVADOS 1 \| REPROVADOS 0/);
  // Rodar de novo o mesmo conjunto também roda tudo de novo.
  await fs.writeFile(path.join(cwd, 'ran.txt'), '');
  run(cwd, ['--filter=^um']);
  assert.deepEqual(await ran(cwd), ['um']);
});

test('--resume retoma só os testes escolhidos; --retry-failed roda de novo o que não passou', async t => {
  const cwd = await folder(t, ['um', 'dois', 'tres']);
  await fs.writeFile(path.join(cwd, 'dois.code'), '1');
  run(cwd, []);
  await fs.writeFile(path.join(cwd, 'ran.txt'), '');
  // Retomar com outro filtro: nada roda de novo, e o resumo não soma linhas de fora do filtro.
  let result = run(cwd, ['--resume', '--filter=^(um|dois)']);
  assert.match(result.stdout, /Retomando: 2 de 2 resultados/);
  assert.deepEqual(await ran(cwd), []);
  assert.deepEqual((await summary(cwd)).summary, { total: 2, finished: 2, pass: 1, fail: 1, timeout: 0, blocked: 0 });
  assert.equal(result.status, 1);
  // --retry-failed retoma e roda só o reprovado, que agora passa. O results.json guarda só os testes
  // da última execução, então o mesmo filtro.
  await fs.rm(path.join(cwd, 'dois.code'));
  result = run(cwd, ['--retry-failed', '--filter=^(um|dois)']);
  assert.deepEqual(await ran(cwd), ['dois']);
  assert.equal(result.status, 0, result.stdout);
  assert.deepEqual((await summary(cwd)).summary, { total: 2, finished: 2, pass: 2, fail: 0, timeout: 0, blocked: 0 });
  // --fresh vence --resume.
  await fs.writeFile(path.join(cwd, 'ran.txt'), '');
  run(cwd, ['--resume', '--fresh']);
  assert.deepEqual((await ran(cwd)).sort(), ['dois', 'tres', 'um']);
});

// REV3-infra3-1: o pnpm só passa --filter ao script depois de "--" (sem ele, --filter é do próprio
// pnpm). O runner antigo ignorava o "--"; recusar o separador quebrava `pnpm test:ui:all -- --filter=x`.
// O script do package.json já traz --out, então o valor dado depois vence.
test('"--" do pnpm separa as opções do script e a opção repetida vale a última', async t => {
  const cwd = await folder(t, ['um', 'dois']),
    result = run(cwd, ['--fresh', '--', '--filter=^um', '--out=outra']);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(await ran(cwd), ['um']);
  const totals = JSON.parse(await fs.readFile(path.join(cwd, 'outra', 'results.json'), 'utf8')).summary;
  assert.deepEqual(totals, { total: 1, finished: 1, pass: 1, fail: 0, timeout: 0, blocked: 0 });
});

// REV3-infra3-2: número inválido virava NaN. --max-time=abc ou --timeout=5s matava todo teste na
// hora como tempo esgotado, e --concurrency=abc não rodava nenhum e saía verde.
for (const args of [
  ['--max-time=abc'],
  ['--timeout=5s'],
  ['--concurrency=abc'],
  ['--concurrency='],
  ['--filter=('],
])
  test('valor inválido não roda nada: ' + args.join(' '), async t => {
    const cwd = await folder(t, ['um']),
      result = run(cwd, args);
    assert.equal(result.status, 2, result.stdout + result.stderr);
    assert.match(result.stderr, /Valor inválido/);
    assert.match(result.stderr, /Nada foi executado/);
    assert.deepEqual(await ran(cwd), []);
  });
