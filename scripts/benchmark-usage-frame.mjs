// Mede usageFrame com a base vanilla inteira no índice (etapa DESEMPENHO). O app chama usageFrame a
// cada revisão do índice, ou seja, a cada edição em qualquer aba, para descobrir o tamanho com que a
// tela é usada por outro arquivo. O custo importa porque ele se repete a cada edição.
//
//   node scripts/benchmark-usage-frame.mjs [--rounds=20]
//
// Sem Electron: roda direto no Node e precisa só da base vanilla (STUDIO_SAMPLES ou a pasta padrão).
// "primeira" é a chamada fria; "seguintes" repetem com os mesmos objetos de documento, como acontece
// depois de editar outro arquivo.
import { requireVanillaBase } from '../test/environment.js';
import { parseUI, Registry } from '../src/model.js';
import { usageFrame } from '../src/usage-frame.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

const rounds = Number(process.argv.find(arg => arg.startsWith('--rounds='))?.slice(9) ?? 20);
const ui = path.join(await requireVanillaBase(), 'ui'),
  names = (await fs.readdir(ui)).filter(name => name.endsWith('.json')),
  documents = [];
for (const name of names) {
  const parsed = parseUI(await fs.readFile(path.join(ui, name), 'utf8'));
  if (parsed.data) documents.push({ name, data: parsed.data });
}
const registry = new Registry();
registry.set(documents.map(row => row.data));
const globals = documents.find(row => row.name === '_global_variables.json')?.data || {};
const median = rows => rows.slice().sort((a, b) => a - b)[Math.floor(rows.length / 2)];
console.log(documents.length + ' arquivos no índice');
// Telas cuja raiz é painel com 100% no tamanho: só essas passam da primeira guarda e varrem o índice.
const cases = [];
for (const name of ['inventory_screen.json', 'hud_screen.json', 'chest_screen.json', 'start_screen.json', 'anvil_screen.json']) {
  const data = documents.find(row => row.name === name)?.data;
  for (const root of Object.keys(data || {})) {
    const raw = root !== 'namespace' && registry.resolve(root, data[root], data).value;
    if (['panel', 'stack_panel'].includes(raw?.type) && Array.isArray(raw.size) && raw.size.includes('100%')) {
      cases.push([name, root]);
      break;
    }
  }
}
for (const [name, root] of cases) {
  const data = documents.find(row => row.name === name)?.data;
  if (!data?.[root]) continue;
  const times = [];
  let frame;
  for (let i = 0; i < rounds; i++) {
    const start = performance.now();
    frame = usageFrame(data, root, registry, globals);
    times.push(performance.now() - start);
  }
  console.log(
    name +
      ' ' +
      root +
      ': primeira ' +
      times[0].toFixed(1) +
      ' ms, seguintes mediana ' +
      median(times.slice(1)).toFixed(1) +
      ' ms, resultado ' +
      JSON.stringify(frame?.size ?? null),
  );
}
