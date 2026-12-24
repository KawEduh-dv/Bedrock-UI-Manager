// Executa os testes de interface (test/*-ui.js e afins) em processos separados,
// com limite de tempo e concorrência, e grava um relatório retomável.
//
//   node scripts/run-all-ui-tests.mjs [--concurrency=2] [--timeout=180000] [--max-time=600000]
//        [--filter=regex] [--out=artifacts/ui-all] [--resume] [--retry-failed] [--help]
//
// Cada teste abre o próprio Electron com perfil temporário. O resultado de cada
// teste fica em <out>/<nome>.log e o resumo em <out>/results.json, atualizado a
// cada teste concluído para que uma execução interrompida não perca o que já rodou.
// Toda execução começa do zero (BLD-25): resultado velho da mesma pasta não conta. Para retomar
// uma execução interrompida, --resume reaproveita o que já está no resumo, e --retry-failed
// (que também retoma) roda de novo só o que não passou. Nos dois casos, o resumo conta só os
// testes que o --filter escolhe. --fresh continua aceito, é o normal e vence --resume.
//
// Opção desconhecida, ou --help, mostra o uso e sai sem rodar nada (BLD-23): um erro de
// digitação não pode virar a suíte inteira.
//
// Quatro resultados: pass, fail, timeout e blocked. Teste que sai com o código 77
// (test/environment.js) foi bloqueado pelo ambiente: não conta como reprovado, e o
// motivo fica em reason. Só fail e timeout tornam a execução vermelha.
//
// --timeout conta o tempo sem nenhuma saída do teste, não o tempo total: com a máquina cheia, um
// teste longo que segue imprimindo cenário aprovado não está travado (BLD-28). --max-time é o teto
// total, para o teste que imprime e nunca termina.
import {spawn,execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const usage=`Uso: node scripts/run-all-ui-tests.mjs [opções]
  --concurrency=N    testes ao mesmo tempo (padrão 2)
  --timeout=MS       tempo máximo sem nenhuma saída do teste (padrão 180000)
  --max-time=MS      tempo máximo total de cada teste (padrão 600000)
  --filter=REGEX     só os arquivos de test/ cujo nome casa com a expressão
  --out=PASTA        onde ficam os logs e o results.json (padrão artifacts/ui-all)
  --resume           retoma: não roda de novo o que já está no results.json da pasta
  --retry-failed     retoma e roda de novo só o que não passou
  --fresh            começa do zero (já é o padrão e vence --resume)
  --help             mostra este uso e sai`;
const valued=new Set(['concurrency','timeout','max-time','filter','out']),flags=new Set(['resume','retry-failed','fresh','help']);
// "--" só separa as opções do script: `pnpm test:ui:all -- --filter=x` chega com ele, e sem ele o
// pnpm tomaria --filter para si. O script do package.json já traz --out, então o valor dado
// depois vence o de antes.
const args=process.argv.slice(2).filter(arg=>arg!=='--'),wrong=args.filter(arg=>{
 const match=/^--([a-z-]+)(=.*)?$/.exec(arg);
 if(arg==='-h')return false;
 return !match||(match[2]===undefined?!flags.has(match[1]):!valued.has(match[1]));
});
if(args.includes('--help')||args.includes('-h')){console.log(usage);process.exit(0);}
if(wrong.length){console.error('Opção desconhecida: '+wrong.join(' ')+'\nNada foi executado.\n\n'+usage);process.exit(2);}
const option=(name,fallback)=>{
 const hit=args.findLast(arg=>arg.startsWith('--'+name+'='));
 return hit?hit.slice(name.length+3):fallback;
};
// Número que não é inteiro virava NaN: --max-time=abc matava todo teste na hora, e
// --concurrency=abc não rodava nenhum e saía verde. Valor inválido para tudo antes de rodar.
const invalid=[];
const whole=(name,fallback)=>{
 const text=option(name,String(fallback));
 if(!/^\d+$/.test(text))invalid.push('--'+name+'='+text+' (precisa ser um número inteiro)');
 return Number(text);
};
const concurrency=Math.max(1,whole('concurrency',2));
const timeoutMs=Math.max(10000,whole('timeout',180000));
const maxTimeMs=Math.max(timeoutMs,whole('max-time',600000));
let filter;
try{filter=new RegExp(option('filter','.'));}catch(error){invalid.push('--filter='+option('filter')+' ('+error.message+')');}
if(invalid.length){console.error('Valor inválido: '+invalid.join('; ')+'\nNada foi executado.\n\n'+usage);process.exit(2);}
const out=option('out','artifacts/ui-all');
const retryFailed=args.includes('--retry-failed');
const resume=!args.includes('--fresh')&&(retryFailed||args.includes('--resume'));
const resultsFile=path.join(out,'results.json');

// Scripts em test/ que são bibliotecas, auditorias longas ou dependem de uma
// sessão manual; não são testes independentes de aprovado/reprovado.
const notTests=/^(all-provided-ui-visual-audit|audit-.*|beacon-photo|.*-helper|.*-helpers|.*-fixture|.*-fixtures)\.js$/;
const BLOCKED_EXIT_CODE=77,BLOCKED_PREFIX='BLOQUEADO PELO AMBIENTE: ';

await fs.mkdir(out,{recursive:true});
const names=(await fs.readdir('test'))
 .filter(name=>/(-ui|^ui-smoke|^features-ui)\.js$/.test(name)&&!notTests.test(name)&&filter.test(name))
 .sort();

// Só retomando o resumo velho conta, e só para os testes escolhidos agora: outro --filter na
// mesma pasta não soma linhas de fora do total.
let previous=[];
if(resume)try{previous=JSON.parse(await fs.readFile(resultsFile,'utf8')).results||[];}catch{}
const selected=new Set(names);
const done=new Map(previous.filter(row=>selected.has(row.name)).map(row=>[row.name,row]));
if(resume)console.log('Retomando: '+done.size+' de '+names.length+' resultados vêm de '+resultsFile+'.');
const queue=names.filter(name=>{
 const row=done.get(name);
 if(!row)return true;
 return retryFailed&&row.status!=='pass';
});

const results=new Map(done);
const count=(rows,status)=>rows.filter(row=>row.status===status).length;
let writing=Promise.resolve();
function persist(){
 const rows=[...results.values()].sort((a,b)=>a.name.localeCompare(b.name));
 const summary={total:names.length,finished:rows.length,pass:count(rows,'pass'),fail:count(rows,'fail'),timeout:count(rows,'timeout'),blocked:count(rows,'blocked')};
 writing=writing.then(()=>fs.writeFile(resultsFile,JSON.stringify({summary,results:rows},null,1)));
 return writing;
}

function runOne(name){
 return new Promise(resolve=>{
  const started=performance.now(),chunks=[];
  const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
  const child=spawn(process.execPath,[path.join('test',name)],{cwd:process.cwd(),env,windowsHide:true,stdio:['ignore','pipe','pipe']});
  let timedOut='';
  const stop=reason=>{
   if(timedOut)return;
   timedOut=reason;
   try{execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true});}catch{}
  };
  const seconds=ms=>Math.round(ms/1000)+' s';
  let silence;
  const listen=()=>{clearTimeout(silence);silence=setTimeout(()=>stop('Tempo esgotado: sem nenhuma saída por '+seconds(timeoutMs)+'.'),timeoutMs);};
  const ceiling=setTimeout(()=>stop('Tempo esgotado: passou de '+seconds(maxTimeMs)+' no total.'),maxTimeMs);
  listen();
  const receive=data=>{chunks.push(data);listen();};
  child.stdout.on('data',receive);
  child.stderr.on('data',receive);
  child.on('close',async code=>{
   clearTimeout(silence);clearTimeout(ceiling);
   const text=Buffer.concat(chunks).toString('utf8');
   await fs.writeFile(path.join(out,name.replace(/\.js$/,'.log')),text);
   const lines=text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
   const firstError=lines.find(line=>/Error|Timeout|ENOENT|AssertionError|FAIL/.test(line))||'';
   const blocked=!timedOut&&code===BLOCKED_EXIT_CODE;
   const reason=blocked?(lines.find(line=>line.startsWith(BLOCKED_PREFIX))?.slice(BLOCKED_PREFIX.length)||'O teste saiu com o código 77 sem informar o motivo.'):undefined;
   resolve({name,status:timedOut?'timeout':blocked?'blocked':code===0?'pass':'fail',code,elapsedMs:Math.round(performance.now()-started),firstError:blocked?'':(timedOut||firstError).slice(0,300),...(blocked?{reason}:{})});
  });
 });
}

let next=0;
async function worker(){
 while(next<queue.length){
  const name=queue[next++];
  const row=await runOne(name);
  results.set(name,row);
  await persist();
  console.log(`${row.status.toUpperCase().padEnd(7)} ${name} ${row.elapsedMs}ms ${row.reason||row.firstError}`);
 }
}
await Promise.all(Array.from({length:concurrency},worker));
await persist();
const rows=[...results.values()];
console.log(`\nTOTAL ${names.length} | APROVADOS ${count(rows,'pass')} | REPROVADOS ${count(rows,'fail')} | TEMPO ESGOTADO ${count(rows,'timeout')} | BLOQUEADOS ${count(rows,'blocked')}`);
process.exitCode=rows.some(r=>r.status==='fail'||r.status==='timeout')?1:0;
