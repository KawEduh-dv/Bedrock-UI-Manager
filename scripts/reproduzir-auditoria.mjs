// Roda de novo, contra o código atual, os scripts de reprodução da auditoria: um script por defeito
// marcado como corrigido em docs/development/revisao-completa/estado-defeitos.json.
//
//   node scripts/reproduzir-auditoria.mjs --from=<pasta artifacts/audit da auditoria> --fila=<heavy-slot.mjs>
//   node scripts/reproduzir-auditoria.mjs --from=... --only='^dados/' --timeout=300
//   node scripts/reproduzir-auditoria.mjs --from=... --list
//
// Os scripts da auditoria não estão no repositório (ficam em artifacts/, fora do git) e foram escritos com
// o caminho da pasta onde a auditoria rodou. Este script copia cada área para artifacts/audit/<área> desta
// pasta, troca o caminho antigo pelo desta pasta e roda cada script com o build atual (dist/). A saída de
// cada script fica em <out>/<área>/<script>.log e o resumo em <out>/resultados.json.
//
// Ele não julga se o defeito ainda acontece: os scripts da auditoria imprimem observações, não asserções.
// Quem compara a saída nova com a evidência do defeito (node scripts/revisao-defeito.mjs ID) é a pessoa ou
// o agente que escreve docs/development/revisao-completa/REPRODUCAO.md.
//
// Avisos:
// - Rode o build antes (pnpm build). O app carrega dist/.
// - Cada script abre Electron. Use --fila com artifacts/heavy-slot.mjs para limitar memória e esconder as janelas.
// - Scripts que leem a instalação do Minecraft (C:/XboxGames) nunca são rodados.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const options = Object.fromEntries(
  process.argv.slice(2).map(argument => {
    const [key, ...value] = argument.replace(/^--/, '').split('=');
    return [key, value.length ? value.join('=') : true];
  }),
);
const known = new Set(['from', 'out', 'only', 'fila', 'timeout', 'list']);
for (const key of Object.keys(options)) if (!known.has(key)) throw new Error(`Opção desconhecida: --${key}`);
if (!options.from) throw new Error('Informe --from=<pasta artifacts/audit onde a auditoria rodou>');
const from = path.resolve(options.from);
const out = path.resolve(repo, options.out || 'artifacts/reproducao');
const timeoutMs = Number(options.timeout || 600) * 1000;
const only = options.only ? new RegExp(options.only) : null;
const destination = path.join(repo, 'artifacts', 'audit');

const docs = path.join(repo, 'docs', 'development', 'revisao-completa');
const state = JSON.parse(fs.readFileSync(path.join(docs, 'estado-defeitos.json'), 'utf8'));
const raw = JSON.parse(fs.readFileSync(path.join(docs, 'auditoria-bruta.json'), 'utf8'));
const records = new Map(
  [...raw.audits, { ...raw.critic, key: 'lacunas' }].flatMap(audit =>
    audit.defects.map(defect => [defect.id, { ...defect, area: audit.key }]),
  ),
);

// Defeitos cuja evidência cita só capturas ou sondas pelo nome, sem o arquivo do script.
const named = {
  'FID-06': 'probes.mjs',
  'FID-07': 'probes.mjs',
  'FID-11': 'probes.mjs',
  'FID-12': 'probes2.mjs',
  'FID-13': 'probes2.mjs',
  'FID-08': 'hud-probe.mjs',
  'FID-09': 'tile-axis.mjs',
  'ANIM-22': '15-transporte.mjs',
  'ANIM-30': '32-misc.mjs',
  'BIB-25': 's34-var-rename.mjs',
  'BIB-18': 's15-exercises2.mjs',
};
// Preparação que outros scripts da área esperam já feita.
const setup = { dados: ['make-fixture.mjs'] };
// Pastas com saída da rodada antiga (capturas e logs), que não entram na cópia.
const outputFolders = new Set(['shots', 'screens', 'ui-fix', 'ui-samples', 'perf-benchmarks', 'tests']);
const unsafe = /C:[\\/]+XboxGames|com\.mojang/;
// Ajustes mínimos para o script chegar ao ponto que ele mede, quando a interface mudou por outra correção.
// Cada um diz o porquê; nenhum muda o que o script observa.
const adaptations = [
  {
    // UX-17: o botão direito na aba passou a abrir o menu da aba. Os scripts de dados usavam o clique
    // direito só para fechar a aba entre um caso e outro, com window.confirm respondendo sim.
    area: 'dados',
    pattern: /(p\.locator\('#tabs button[^']*'(?:,\{[^}]*\})?\)(?:\.first\(\))?)\.click\(\{button:'right'[^}]*\}\)/g,
    replacement:
      "$1.evaluate(b=>window.studioTest.closeTab([...document.querySelectorAll('#tabs button')].indexOf(b),{discard:true}))",
  },
  {
    // Na época da auditoria os rascunhos voltavam sozinhos como abas ao abrir. Hoje a caixa Rascunhos
    // guardados pergunta antes e cobre a janela. Restaurar todos refaz o comportamento antigo, e os
    // scripts que reabrem o mesmo perfil conseguem seguir.
    area: '*',
    file: /^(lib|harness)\.mjs$/,
    pattern: /(p\.waitForFunction\(\(\)=>window\.studioTest\?\.ready,null,\{timeout:\d+\}\);)/,
    replacement:
      "$1await p.waitForFunction(()=>document.querySelector('dialog.recovery-dialog[open]'),null,{timeout:2500}).then(()=>p.getByRole('button',{name:'Restaurar todos'}).click(),()=>{});",
  },
  {
    // ANIM-24: Renomear pelo menu abre uma caixa própria em vez de prompt(). O script só contava as
    // caixas abertas e seguia para a parte D com ela cobrindo a lista; Esc fecha sem renomear.
    area: 'animacoes',
    file: '12-comportamento-excluir.mjs',
    pattern: /( {2}log\('=== D\. Excluir)/,
    replacement: "  await p.keyboard.press('Escape');await p.waitForTimeout(200);\n$1",
  },
  {
    // BLD-09: window.studioTest deixou de existir fora do modo de teste, e o script precisa dele para
    // saber que a janela ficou pronta. O que ele mede (fetch, XHR, img e script em file://) não depende disso.
    area: 'build',
    file: '11-security.mjs',
    pattern: /launch\(\{test:false\}\)/g,
    replacement: 'launch({test:true})',
  },
  {
    // Mesmo motivo para a interface: os scripts de ux que abrem o app como a pessoa abre (test:false)
    // esperavam window.studioTest. Fora do modo de teste, a janela pronta é a página carregada com as abas.
    area: 'ux',
    file: 'lib.mjs',
    pattern: /p\.waitForFunction\(\(\)=>window\.studioTest\?\.ready,/,
    replacement:
      "p.waitForFunction(test?()=>window.studioTest?.ready:()=>document.readyState==='complete'&&!!document.querySelector('#tabs'),",
  },
];

const areaFiles = area => {
  try {
    return fs.readdirSync(path.join(from, area)).filter(name => /\.(mjs|cjs)$/.test(name));
  } catch {
    return [];
  }
};
function scriptFor(id, record) {
  const list = areaFiles(record.area);
  if (named[id]) return list.includes(named[id]) ? named[id] : null;
  const evidence = record.evidence || '';
  for (const match of evidence.matchAll(/([A-Za-z0-9_-]+)\.(?:mjs|cjs)/g)) {
    const file = list.find(name => name.replace(/\.(mjs|cjs)$/, '') === match[1]);
    if (file && file !== 'lib.mjs') return file;
  }
  // "s07 passo 3", "16.log", "15c.log": o prefixo do script.
  for (const match of evidence.matchAll(/(?<![\w.,])([a-z]?\d{2}[a-z]?)(?![\w,]|\.\d)/g)) {
    const file = list.find(name => name.split('-')[0] === match[1]);
    if (file) return file;
  }
  return null;
}

const plan = new Map();
const withoutScript = [];
for (const [id, entry] of Object.entries(state)) {
  if (entry.status !== 'corrigido') continue;
  const record = records.get(id);
  const script = record && scriptFor(id, record);
  if (!script) {
    withoutScript.push({ id, motivo: record ? 'evidência sem script' : 'sem registro na auditoria' });
    continue;
  }
  const key = `${record.area}/${script}`;
  if (!plan.has(key)) plan.set(key, { area: record.area, script, defeitos: [] });
  plan.get(key).defeitos.push(id);
}
const selected = [...plan.values()].filter(item => !only || only.test(`${item.area}/${item.script}`));

if (options.list) {
  for (const item of selected) console.log(`${item.area}/${item.script}  ${item.defeitos.join(', ')}`);
  console.log(`\n${selected.length} scripts; sem script: ${withoutScript.map(item => item.id).join(', ')}`);
  process.exit(0);
}

const variants = text => [text.replace(/\\/g, '\\\\'), text.replace(/\\/g, '/'), text];
function copyArea(area) {
  const source = path.join(from, area);
  const target = path.join(destination, area);
  if (path.resolve(source) === path.resolve(target)) return;
  const originRoot = path.resolve(from, '..', '..');
  const replacements = variants(originRoot).map((old, index) => [old, variants(repo)[index]]);
  fs.cpSync(source, target, {
    recursive: true,
    filter: file => {
      const relative = path.relative(source, file);
      if (!relative) return true;
      const [first, ...rest] = relative.split(path.sep);
      if (!rest.length) return fs.statSync(file).isDirectory() ? !outputFolders.has(first) : /\.(mjs|cjs|js|exe|cs)$/.test(first); // .exe e .cs: editor externo falso dos scripts de texturas
      return true;
    },
  });
  // Alguns scripts guardavam perfil e pack de teste na pasta temporária da sessão da auditoria (SCR='...').
  // Perfil reaproveitado traria rascunhos da rodada antiga, então cada área ganha uma pasta nova em <out>,
  // com cópia só do que os scripts leem de lá (packs de teste), nunca dos perfis.
  const scripts = fs.readdirSync(target).filter(name => /\.(mjs|cjs|js)$/.test(name));
  const scratch = new Map();
  for (const name of scripts) {
    const text = fs.readFileSync(path.join(target, name), 'utf8');
    for (const [, old] of text.matchAll(/\bSCR\s*=\s*'([^']+)'/g)) scratch.set(old, path.join(out, `${area}-scratch`));
  }
  for (const [old, fresh] of scratch) {
    fs.mkdirSync(fresh, { recursive: true });
    for (const entry of fs.readdirSync(fresh))
      if (entry.startsWith('profile')) fs.rmSync(path.join(fresh, entry), { recursive: true, force: true });
    const used = new Set();
    for (const name of scripts)
      for (const [, entry] of fs.readFileSync(path.join(target, name), 'utf8').matchAll(/SCR\s*\+\s*'\/([\w-]+)/g))
        used.add(entry);
    for (const entry of used)
      if (!entry.startsWith('profile') && fs.existsSync(path.join(old, entry)) && !fs.existsSync(path.join(fresh, entry)))
        fs.cpSync(path.join(old, entry), path.join(fresh, entry), { recursive: true });
  }
  for (const name of scripts) {
    const file = path.join(target, name);
    let text = fs.readFileSync(file, 'utf8');
    // A pasta nova fica dentro desta pasta: trocar o caminho da raiz antes, para não trocá-lo duas vezes.
    for (const [old, fresh] of replacements) text = text.split(old).join(fresh);
    for (const [old, fresh] of scratch) text = text.split(old).join(fresh.replace(/\\/g, '/'));
    for (const change of adaptations)
      if (
        (change.area === '*' || change.area === area) &&
        (!change.file || (change.file instanceof RegExp ? change.file.test(name) : change.file === name))
      )
        text = text.replace(change.pattern, change.replacement);
    fs.writeFileSync(file, text);
  }
}

function run(area, script) {
  const file = path.join(destination, area, script);
  const log = path.join(out, area, `${script}.log`);
  fs.mkdirSync(path.dirname(log), { recursive: true });
  if (unsafe.test(fs.readFileSync(file, 'utf8')))
    return Promise.resolve({ saida: null, ms: 0, recusado: 'lê a instalação do Minecraft' });
  const args = options.fila ? [path.resolve(options.fila), 'node', file] : [file];
  const started = Date.now();
  return new Promise(resolve => {
    const stream = fs.createWriteStream(log);
    const child = spawn(process.execPath, args, { cwd: repo, windowsHide: true });
    child.stdout.pipe(stream, { end: false });
    child.stderr.pipe(stream, { end: false });
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      // Encerra só a árvore deste processo, pelo PID.
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true });
    }, timeoutMs);
    child.on('exit', code => {
      clearTimeout(timer);
      stream.end();
      resolve({ saida: code, ms: Date.now() - started, ...(timedOut ? { estourou: true } : {}) });
    });
  });
}

fs.mkdirSync(out, { recursive: true });
const areas = [...new Set(selected.map(item => item.area))];
for (const area of areas) copyArea(area);
const results = { inicio: new Date().toISOString(), semScript: withoutScript, scripts: [] };
const save = () => fs.writeFileSync(path.join(out, 'resultados.json'), JSON.stringify(results, null, 1));
for (const area of areas)
  for (const script of setup[area] || []) {
    const result = await run(area, script);
    console.log(`preparação ${area}/${script}: saída ${result.saida}`);
  }
for (const item of selected) {
  const result = await run(item.area, item.script);
  results.scripts.push({ ...item, ...result });
  save();
  console.log(
    `${item.area}/${item.script} [${item.defeitos.join(', ')}]: saída ${result.saida}, ${Math.round(result.ms / 1000)} s${result.estourou ? ', estourou o tempo' : ''}${result.recusado ? `, não rodou: ${result.recusado}` : ''}`,
  );
}
results.fim = new Date().toISOString();
save();
