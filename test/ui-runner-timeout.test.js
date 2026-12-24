// BLD-28: com a máquina cheia, um teste de interface longo passava de 180 s ainda aprovando cenário
// atrás de cenário, e o runner o matava como travado. O limite conta o tempo sem nenhuma saída;
// o teto total (--max-time) só segura o que nunca termina.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const runner = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'run-all-ui-tests.mjs');

async function run(t, tests, args) {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-runner-timeout-'));
  t.after(() => fs.rm(temp, { recursive: true, force: true }));
  await fs.mkdir(path.join(temp, 'test'));
  for (const [name, source] of Object.entries(tests)) await fs.writeFile(path.join(temp, 'test', name), source);
  const result = spawnSync(process.execPath, [runner, '--fresh', '--concurrency=2', '--out=saida', ...args], {
    cwd: temp,
    encoding: 'utf8',
    timeout: 120000,
  });
  const rows = JSON.parse(await fs.readFile(path.join(temp, 'saida', 'results.json'), 'utf8')).results;
  return { result, rows: Object.fromEntries(rows.map(row => [row.name, row])) };
}

// Imprime um cenário a cada `every` ms durante `total` ms, como um teste longo que segue aprovando.
const talking = (every, total) =>
  `let n=0;const t=setInterval(()=>{console.log('PASS cenário '+(++n));},${every});` +
  `setTimeout(()=>{clearInterval(t);process.exit(0);},${total});`;

test('teste que segue imprimindo passa do limite sem ser morto; o calado é morto', async t => {
  const { result, rows } = await run(
    t,
    { 'longo-ui.js': talking(2000, 14000), 'calado-ui.js': 'setTimeout(()=>{},60000);' },
    ['--timeout=10000', '--max-time=40000'],
  );
  assert.equal(rows['longo-ui.js'].status, 'pass', JSON.stringify(rows['longo-ui.js']));
  assert.ok(rows['longo-ui.js'].elapsedMs > 10000);
  assert.equal(rows['calado-ui.js'].status, 'timeout');
  assert.match(rows['calado-ui.js'].firstError, /sem nenhuma saída por 10 s/);
  assert.equal(result.status, 1);
});

test('o teto total segura o teste que imprime para sempre', async t => {
  const { rows } = await run(t, { 'eterno-ui.js': talking(1000, 60000) }, [
    '--timeout=10000',
    '--max-time=12000',
  ]);
  assert.equal(rows['eterno-ui.js'].status, 'timeout');
  assert.match(rows['eterno-ui.js'].firstError, /passou de 12 s no total/);
  assert.ok(rows['eterno-ui.js'].elapsedMs < 30000);
});
