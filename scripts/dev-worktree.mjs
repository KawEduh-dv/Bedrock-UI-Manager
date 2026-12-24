// Cria uma worktree de trabalho em artifacts/wt/<nome>, pronta para build e testes.
//
//   node scripts/dev-worktree.mjs <nome> [base]
//
// node_modules vira junção para o do repositório principal, e os arquivos ignorados pelo git
// que os testes e o build exigem (test/**, src/fonts) são copiados.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [name, base = 'HEAD'] = process.argv.slice(2);
if (!name) throw new Error('Uso: node scripts/dev-worktree.mjs <nome> [base]');
const root = process.cwd();
const target = path.join(root, 'artifacts', 'wt', name);
const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 });

if (!fs.existsSync(target)) git('worktree', 'add', '-b', `fix/${name}`, target, base);
const modules = path.join(target, 'node_modules');
if (!fs.existsSync(modules)) fs.symlinkSync(path.join(root, 'node_modules'), modules, 'junction');
const ignored = git('ls-files', '-o', '-i', '--exclude-standard', 'test', 'src')
  .split('\n')
  .filter(Boolean);
for (const file of ignored) {
  const destination = path.join(target, file);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(path.join(root, file), destination);
}
console.log(`${target} (${ignored.length} arquivos ignorados copiados)`);
