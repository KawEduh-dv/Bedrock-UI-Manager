const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts/rust-migration');
const summary=JSON.parse(fs.readFileSync(path.join(out,'benchmark-summary.json'),'utf8'));
const raw=JSON.parse(fs.readFileSync(path.join(out,'benchmark-raw.json'),'utf8'));
if(raw.results.length!==6)throw Error('Faltam amostras.');
const fmt=(n,d=1)=>n.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const mib=n=>fmt(n/1048576);
const gain=n=>Number.isFinite(n)?fmt(n)+'%':'não estimável';
const size=summary.size;
const rows=[['Executável e DLL necessária',mib(size.originalExeBytes)+' MiB',mib(size.rustExeBytes+size.rustLoaderBytes)+' MiB',gain(summary.gainPercent.packageSize)+' menor'],['Até abrir o arquivo',fmt(summary.original.startupMs/1000,2)+' s',fmt(summary.rust.startupMs/1000,2)+' s',gain(summary.gainPercent.startupMs)+' menos tempo'],['RAM residente agregada',mib(summary.original.workingSetBytes)+' MiB',mib(summary.rust.workingSetBytes)+' MiB',gain(summary.gainPercent.workingSetBytes)+' de redução'],['Memória privada comprometida',mib(summary.original.privateBytes)+' MiB',mib(summary.rust.privateBytes)+' MiB',gain(summary.gainPercent.privateBytes)+' de redução'],['CPU em 20 ciclos JSON/Visual',fmt(summary.original.workloadCpuMs/1000,3)+' s',fmt(summary.rust.workloadCpuMs/1000,3)+' s',gain(summary.gainPercent.workloadCpuMs)+' de redução']];
const text=`# Comparação medida no Windows — 11/11/2026

Comparação do executável portátil original fornecido com a build Rust release ${summary.build?.version||'anterior'}, já com aquisição automática das fontes. São medianas de três execuções por versão; valores negativos na coluna de redução indicam piora. Medição registrada em ${summary.build?.measuredAt||'11/11/2026'}.

| Medida | Electron original | Rust + WebView2 | Diferença medida |
|---|---:|---:|---|
${rows.map(r=>'| '+r.join(' | ')+' |').join('\n')}

## Condições

- Mesmo pack de 28.925 bytes e 120 controles, mesma base vanilla mínima, mesmas três fontes e viewport 1534 × 941.
- Perfis novos e ordem alternada. O cache de disco do Windows não foi limpo; isto não é um teste de boot frio do sistema.
- Inicialização: lançamento até a aba e namespace do arquivo aparecerem. O original inclui sua extração portátil NSIS; a versão Rust já é um executável direto.
- RAM: soma dos working sets da árvore de processos, incluindo renderers, GPU e utilitários. Páginas compartilhadas podem ser contadas mais de uma vez. Memória privada é memória comprometida privada, não RAM residente.
- CPU: tempo acumulado nos processos durante 20 ciclos JSON/Visual, após carregar Monaco e aguardar 10 segundos. Não é percentual global de CPU do computador.
- CPU em repouso teve mediana de ${fmt(summary.original.idleCpuMs,3)} ms no original e ${fmt(summary.rust.idleCpuMs,3)} ms no Rust em janelas próximas de dois segundos; essa amostragem curta não demonstra consumo ocioso zero.

## Tamanho e dependências

O original tem ${size.originalExeBytes} bytes. O Rust tem ${size.rustExeBytes} bytes mais ${size.rustLoaderBytes} bytes de WebView2Loader.dll. O runtime WebView2 instalado no sistema não entra nesse tamanho e continua sendo necessário. O cache das 21 fontes obtidas do jogo ocupa aproximadamente 29,8 MiB separadamente do executável; os arquivos de fonte não são embutidos no pacote.

## Limites da conclusão

A migração é parcial. Estes resultados não provam equivalência de todas as funções, desempenho em packs grandes nem que uma UI nativa Rust teria estes mesmos números. Três amostras e diferenças pequenas de RAM/CPU exigem cautela; processos externos, cache e tarefas do WebView podem influenciar o resultado. A redução de tamanho e do tempo de abertura é o ganho mais claro deste cenário.

## Amostras

| Versão | Rodada | Abertura (s) | RAM (MiB) | CPU no teste (ms) |
|---|---:|---:|---:|---:|
${raw.results.map(r=>`| ${r.kind} | ${r.round} | ${fmt(r.startupMs/1000,2)} | ${mib(r.workingSetBytes)} | ${fmt(r.workloadCpuMs,3)} |`).join('\n')}

Dados brutos e processos individuais: artifacts/rust-migration/benchmark-raw.json. Resumo numérico: artifacts/rust-migration/benchmark-summary.json. As capturas benchmark-original.png e benchmark-rust.png registram o cenário.

Reprodução: rtk proxy node scripts/benchmark-rust-migration.cjs depois de preparar a interface, compilar release e executar o teste real de UI com fontes.
`;
fs.writeFileSync(path.join(root,'rust-app/BENCHMARK.md'),text);
console.log(rows.map(r=>r.join(' | ')).join('\n'));
