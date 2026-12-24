// UX-29: o README abre por início rápido, sem link quebrado. A conferência cobre o que a pessoa lê; relatórios
// e documentos de docs/development são histórico e ficam como foram escritos.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const slug=heading=>heading.toLowerCase().replace(/[^\p{L}\p{N} -]/gu,'').trim().replaceAll(' ','-');
const documents=['README.md','CHANGELOG.md','DESIGN.md',...(await fs.readdir('docs')).filter(name=>name.endsWith('.md')).map(name=>'docs/'+name)];

async function brokenLinks(file){
 const text=await fs.readFile(file,'utf8'),broken=[];
 for(const [,target] of text.matchAll(/\]\(([^)\s]+)\)/g)){
  if(/^[a-z][a-z0-9+.-]*:/i.test(target))continue;
  const [address,anchor]=target.split('#');
  const destination=address?path.join(path.dirname(file),decodeURI(address)):file;
  const body=await fs.readFile(destination,'utf8').catch(()=>null);
  if(body===null){broken.push(target);continue;}
  if(anchor&&/\.md$/.test(destination)&&![...body.matchAll(/^#{1,6}\s+(.+)$/gm)].some(row=>slug(row[1])===anchor))broken.push(target);
 }
 return broken;
}

test('nenhum link interno quebrado no que a pessoa lê',async()=>{
 const report={};
 for(const file of documents){
  const broken=await brokenLinks(file);
  if(broken.length)report[file]=broken;
 }
 assert.deepEqual(report,{});
});

test('o conferidor acha link e âncora que não existem',async t=>{
 const file=path.join('artifacts','test-results','links-'+process.pid+'.md');
 await fs.mkdir(path.dirname(file),{recursive:true});
 t.after(()=>fs.rm(file,{force:true}));
 await fs.writeFile(file,'# Título\n[a](nada.md) [b](#título) [c](#outro) [d](https://exemplo.com/x.md)\n');
 assert.deepEqual(await brokenLinks(file),['nada.md','#outro']);
});

test('o README explica o que é e como começar antes de qualquer outra coisa',async()=>{
 const text=await fs.readFile('README.md','utf8');
 const headings=[...text.matchAll(/^#{1,2} (.+)$/gm)].map(row=>row[1]);
 assert.equal(headings[0],'Bedrock UI Manager');
 assert.equal(headings[1],'Início rápido');
 for(const required of ['Limitações','Testes'])assert(headings.includes(required),required);
 assert.doesNotMatch(text,/^## (Hotfix|Novidades|Correções|Atualização)/m,'o histórico fica no CHANGELOG');
 for(const command of ['pnpm install','pnpm build','pnpm start','pnpm verify','pnpm portable'])assert(text.includes(command),command);
});

test('todo comando do README existe em package.json',async()=>{
 const {scripts}=JSON.parse(await fs.readFile('package.json','utf8'));
 const text=await fs.readFile('README.md','utf8');
 const used=[...text.matchAll(/`?pnpm ([a-z][\w:-]*)/g)].map(row=>row[1]).filter(name=>name!=='install');
 for(const name of new Set(used))assert(scripts[name],'pnpm '+name);
});

test('o histórico guardou o que saiu do README',async()=>{
 const text=await fs.readFile('CHANGELOG.md','utf8');
 for(const version of ['0.7.14','0.7.13','0.7.5','0.7.4','0.7.3','0.7.2','0.7.0','0.6.0','0.5.3','0.5.2'])assert(text.includes('## '+version),version);
 for(const file of (await fs.readdir('.')).filter(name=>/^RELATORIO-.+\.md$/.test(name)))assert(text.includes('('+file+')'),file);
});
