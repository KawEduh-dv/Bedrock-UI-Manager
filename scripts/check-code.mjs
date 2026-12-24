// Verificações estáticas que não dependem de build: imports sem uso, pacotes não declarados e
// módulos do processo principal que ficariam de fora do pacote. Usado por pnpm verify e pelos testes.
//
//   node scripts/check-code.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import { builtinModules } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as acorn from 'acorn';

const parserOptions = { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true };

async function sourceFiles(root) {
  const entries = await fs.readdir(path.join(root, 'src'), { recursive: true, withFileTypes: true });
  return entries
    .filter(entry => entry.isFile() && entry.name.endsWith('.js'))
    .map(entry => path.relative(root, path.join(entry.parentPath, entry.name)).replaceAll('\\', '/'));
}

// Todo nome fora das declarações de import conta como uso, inclusive nome de propriedade:
// a regra nunca aponta um import usado, ao custo de deixar passar raros casos ambíguos.
export function unusedImportsIn(text) {
  const tokens = [],
    ast = acorn.parse(text, { ...parserOptions, onToken: tokens }),
    declarations = ast.body.filter(node => node.type === 'ImportDeclaration'),
    inside = token => declarations.some(node => token.start >= node.start && token.end <= node.end),
    used = new Set(tokens.filter(token => token.type.label === 'name' && !inside(token)).map(t => t.value));
  return declarations.flatMap(node =>
    node.specifiers
      .filter(specifier => !used.has(specifier.local.name))
      .map(specifier => ({ name: specifier.local.name, source: node.source.value })),
  );
}

export async function unusedImports(root) {
  const report = [];
  for (const file of await sourceFiles(root)) {
    const unused = unusedImportsIn(await fs.readFile(path.join(root, file), 'utf8'));
    if (unused.length) report.push({ file, unused });
  }
  return report;
}

const packageName = specifier =>
  specifier
    .split('/')
    .slice(0, specifier.startsWith('@') ? 2 : 1)
    .join('/');
const isExternal = specifier =>
  !/^[./]/.test(specifier) &&
  !specifier.startsWith('node:') &&
  !specifier.startsWith('virtual:') &&
  !builtinModules.includes(specifier);

async function sourceImports(root) {
  const rows = [];
  for (const file of await sourceFiles(root)) {
    const text = await fs.readFile(path.join(root, file), 'utf8'),
      ast = acorn.parse(text, parserOptions);
    for (const node of ast.body)
      if (node.type === 'ImportDeclaration' && isExternal(node.source.value))
        rows.push({ file, name: packageName(node.source.value) });
  }
  return rows;
}

export async function importedPackages(root) {
  return [...new Set((await sourceImports(root)).map(row => row.name))].sort();
}

// Pacote importado pelo renderer sem estar em package.json só funciona por acaso do node_modules.
export async function undeclaredPackages(root) {
  const manifest = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8')),
    declared = new Set(Object.keys({ ...manifest.dependencies, ...manifest.devDependencies }));
  return (await sourceImports(root)).filter(row => !declared.has(row.name));
}

const mainEntries = ['main.cjs', 'preload.cjs'];
const references = text => [
  ...[...text.matchAll(/\brequire\(\s*'([^']+)'\s*\)/g)].map(match => match[1]),
  ...[...text.matchAll(/\bimport\(\s*'([^']+)'\s*\)/g)].map(match => match[1]),
  // Sem o ":" de fora, a chave import de um objeto passaria por declaração de import.
  ...[...text.matchAll(/^\s*import\b(?!\s*:)[^'\n]*'([^']+)'/gm)].map(match => match[1]),
];
const assetsBesideCode = text =>
  [...text.matchAll(/path\.join\(__dirname,\s*'([^']+)'\s*\)/g)].map(match => match[1]);

// Caminha a partir do processo principal e devolve o que ele precisa em tempo de execução.
export async function mainProcessGraph(root) {
  const seen = new Set(),
    packages = new Set(),
    queue = [...mainEntries];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const absolute = path.join(root, file);
    if (!/\.(?:c?js|mjs)$/.test(file)) continue;
    const text = await fs.readFile(absolute, 'utf8');
    for (const reference of references(text)) {
      if (reference.startsWith('.'))
        queue.push(
          path.relative(root, path.resolve(path.dirname(absolute), reference)).replaceAll('\\', '/'),
        );
      else if (isExternal(reference) && reference !== 'electron') packages.add(packageName(reference));
    }
    for (const asset of assetsBesideCode(text)) queue.push(asset);
  }
  return { files: [...seen].sort(), packages: [...packages].sort() };
}

// Arquivo fora de build.files quebra só o executável, e dependência de build em dependencies
// engorda o pacote sem que ninguém perceba: os dois erros só aparecem depois de empacotar.
export async function packagingProblems(root) {
  const manifest = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8')),
    listed = new Set(manifest.build.files),
    graph = await mainProcessGraph(root),
    problems = [];
  for (const file of graph.files)
    if (!listed.has(file) && !listed.has(file + '/**'))
      problems.push(`${file} é usado pelo processo principal e falta em build.files`);
  const runtime = Object.keys(manifest.dependencies || {});
  for (const name of graph.packages)
    if (!runtime.includes(name))
      problems.push(`${name} é usado pelo processo principal e deveria estar em dependencies`);
  for (const name of runtime)
    if (!graph.packages.includes(name))
      problems.push(`${name} não é usado pelo processo principal e deveria estar em devDependencies`);
  return problems;
}

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
    lines = [];
  for (const { file, unused } of await unusedImports(root))
    lines.push(`${file}: import sem uso: ${unused.map(row => row.name).join(', ')}`);
  for (const { file, name } of await undeclaredPackages(root))
    lines.push(`${file}: ${name} não está em package.json`);
  lines.push(...(await packagingProblems(root)));
  if (lines.length) {
    console.error(lines.join('\n'));
    process.exitCode = 1;
  } else console.log('Verificações estáticas sem problemas.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
