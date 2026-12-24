const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),recovered=path.join(root,'artifacts/rust-migration/recovered-app');
(async()=>{
 const out=path.join(root,'artifacts/rust-migration/legacy-fixture-source');fs.mkdirSync(path.join(out,'ui'),{recursive:true});fs.mkdirSync(path.join(out,'texts'),{recursive:true});
 fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({format_version:2,header:{name:'Compatibilidade 0.7.14-beta.3',uuid:'6384c60b-7133-4100-9d5f-540dd934ba75',version:[1,0,0],min_engine_version:[1,21,0]},modules:[{type:'resources',uuid:'8156b20e-c2ac-4c5e-a70a-c919dbff97f9',version:[1,0,0]}]},null,2));
 const text='// UI exportada pelo backend distribuído\r\n{"namespace":"legado_ação","main":{"type":"label","text":"Olá, mundo 🐟",},}\r\n';
 fs.writeFileSync(path.join(out,'ui/legacy.json'),Buffer.concat([Buffer.from([255,254]),Buffer.from(text,'utf16le')]));
 fs.writeFileSync(path.join(out,'texts/pt_BR.lang'),'# localização\nlegacy.message=Olá, mundo!\n');
 const bytes=await require(path.join(recovered,'archive.cjs')).exportZip(out,[],{title:'Compatibilidade'});
 const fixtures=path.join(root,'rust-app/tests/fixtures');fs.mkdirSync(fixtures,{recursive:true});fs.writeFileSync(path.join(fixtures,'distributed-0714.mcpack'),bytes);
 console.log('Fixture criada pelo exportador recuperado; '+bytes.length+' bytes.');
})().catch(e=>{console.error(e);process.exitCode=1});
