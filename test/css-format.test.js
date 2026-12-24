// BLD-22: o CSS de src passa pelo prettier como o JavaScript. Minificado numa linha só, qualquer
// mudança vira um diff da linha inteira e o portão de formatação não via o arquivo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function cssFiles(folder) {
  const found = [];
  for (const entry of await fs.readdir(folder, { withFileTypes: true })) {
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) found.push(...(await cssFiles(file)));
    else if (entry.name.endsWith('.css')) found.push(file);
  }
  return found;
}

test('o portão de formatação confere o CSS de src', async () => {
  const text = await fs.readFile(path.join(root, 'scripts', 'verify.mjs'), 'utf8');
  const step = text.slice(text.indexOf("'Formatação'"), text.indexOf("'Build'"));
  assert.match(step, /'src\/\*\*\/\*\.css'/);
});

test('nenhum CSS de src fica minificado numa linha só', async () => {
  // A largura do prettier é 110; um seletor ou valor comprido passa um pouco disso, nunca 200.
  const long = [];
  for (const file of await cssFiles(path.join(root, 'src'))) {
    const lines = (await fs.readFile(file, 'utf8')).split(/\r?\n/);
    const widest = Math.max(...lines.map(line => line.length));
    if (widest > 200) long.push(path.relative(root, file) + ': ' + widest);
  }
  assert.deepEqual(long, []);
});
