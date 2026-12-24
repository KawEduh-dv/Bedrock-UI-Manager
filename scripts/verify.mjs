// Portão do projeto: roda, em ordem, o que precisa passar antes de publicar. Um passo que falha não
// interrompe os outros, para o resumo mostrar tudo de uma vez.
//
//   pnpm verify        verificações estáticas, formatação, build, dist e testes unitários
//   pnpm verify --ui   também a suíte de interface, que abre o Electron e leva bem mais tempo
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const node = (...args) => ({ command: process.execPath, args });
const steps = [
  ['Verificações estáticas', node('scripts/check-code.mjs')],
  [
    'Formatação',
    {
      command: 'pnpm',
      // Checkout antigo pode ter CRLF por core.autocrlf: quem cuida do fim de linha é o .gitattributes.
      args: ['dlx', 'prettier@3.6.2', '--check', '--end-of-line=auto', 'src/**/*.js', 'src/**/*.css', '*.cjs'],
      shell: process.platform === 'win32',
    },
  ],
  ['Build', node('node_modules/vite/bin/vite.js', 'build', '--base=./', '--logLevel=warn')],
  ['Conferência do dist', node('scripts/verify-dist.mjs')],
  ['Testes unitários', node('--test', '--test-reporter=dot', 'test/*.test.js')],
];
if (process.argv.includes('--ui'))
  steps.push([
    'Testes de interface',
    node('scripts/run-all-ui-tests.mjs', '--fresh', '--concurrency=1', '--out=artifacts/ui-all'),
  ]);

const results = [];
for (const [label, { command, args, shell = false }] of steps) {
  console.log(`\n== ${label}`);
  const started = Date.now(),
    { status, error } = spawnSync(command, args, { cwd: root, stdio: 'inherit', shell });
  results.push({ label, ok: status === 0, seconds: Math.round((Date.now() - started) / 1000), error });
}
console.log('\nResumo');
for (const { label, ok, seconds, error } of results)
  console.log(`${ok ? 'ok    ' : 'FALHOU'} ${label} (${seconds} s)${error ? ': ' + error.message : ''}`);
process.exitCode = results.every(row => row.ok) ? 0 : 1;
