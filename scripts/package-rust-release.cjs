const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const version=fs.readFileSync(path.join(root,'rust-app/Cargo.toml'),'utf8').match(/^version = "([^"]+)"/m)[1];
const suffix=process.argv.find(arg=>arg.startsWith('--artifact-suffix='))?.slice('--artifact-suffix='.length)||'';
if(suffix&&!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,31}$/.test(suffix))throw Error('Invalid artifact suffix');
const out=path.join(root,'artifacts/rust-migration/delivery',version+(suffix?'-'+suffix:''));
const built=require('./rust-environment.cjs').rustEnvironment(root).releaseDirectory;
const ready=path.join(root,'builds-prontas',version+(suffix?'-'+suffix:''));
if(fs.existsSync(ready))throw Error('Ready build already exists; preserve it and use another version or artifact suffix.');
if(fs.existsSync(out))throw Error("Delivery directory already exists; preserve it or choose a new artifact suffix.");
const state=cp.spawnSync("git",["status","--porcelain"],{cwd:root,encoding:"utf8",windowsHide:true});
if(state.status!==0||state.stdout.trim())throw Error("Package a clean committed checkout so source and binary inputs are identifiable.");
const evidence=require('./rust-build-evidence.cjs');
const exe=path.join(built,'bedrock-ui-manager-rust.exe');
const executableBytes=fs.readFileSync(exe);
const receipt=evidence.verifyBuildEvidence(JSON.parse(fs.readFileSync(path.join(built,'bedrock-ui-manager-build.json'),'utf8')),evidence.sourceState(root),evidence.treeHash(root,['rust-app/frontend']),executableBytes);
const commit=receipt.commit;
const loader=path.join(built,'WebView2Loader.dll');
const loaderBytes=fs.readFileSync(loader);
if(receipt.loaderSha256!==evidence.sha256(loaderBytes))throw Error('Missing or mismatched WebView2 loader; rebuild this commit.');
fs.mkdirSync(path.dirname(out),{recursive:true});
fs.mkdirSync(out);
const portable=path.join(out,'Bedrock UI Manager Rust');fs.mkdirSync(portable,{recursive:true});
fs.writeFileSync(path.join(portable,'Bedrock UI Manager Rust.exe'),executableBytes);
fs.writeFileSync(path.join(portable,'WebView2Loader.dll'),loaderBytes);
for(const name of ['CHANGELOG.md','RELEASE-NOTES.md','README.md','ARQUITETURA.md','PROGRESSO.md','FONTES.md','BENCHMARK.md','MATRIZ.json','TESTE-ADDON-PC.md','ORE_UI_DESIGN_SYSTEM.md','ORE_UI_SUPPORT_MATRIX.md','CRAFTING_PREVIEW.md','TAG_REFERENCE.md'])fs.copyFileSync(path.join(root,'rust-app',name),path.join(portable,name));
const notices=path.join(root,'rust-app/frontend-base/licenses');
const policyDirectory=path.join(root,'docs/distribution');
const policy=require('./distribution-notices.cjs');
policy.readNotices(policyDirectory);
const documentDirectory=path.join(portable,'documentos');
fs.mkdirSync(documentDirectory);
for(const name of policy.names)fs.copyFileSync(path.join(policyDirectory,name+'.md'),path.join(documentDirectory,name+'.md'));
fs.cpSync(notices,path.join(portable,'licenses/frontend'),{recursive:true});
const frontendNotices=fs.readFileSync(path.join(notices,'THIRD_PARTY_NOTICES.txt'),'utf8');
const frontendList=frontendNotices.indexOf('- @codemirror/');
if(frontendList===-1)throw Error('Frontend notice inventory missing');
const desktopNotices='Bedrock UI Manager — declared frontend component notices\n\n'+
 'These notices come from the verified frontend snapshot. This Windows edition uses Tauri and the separately installed WebView2 runtime. See SBOM.json and licenses/NATIVE-NOTICES.txt for the native inventory.\n\n'+frontendNotices.slice(frontendList);
let fontNotices='\n';
for(const [name,file] of [['Pixelify Sans','PixelifySans-OFL.txt'],['Jersey 10','Jersey10-OFL.txt']]) {
 const license=path.join(root,'public/licenses',file);
 fs.copyFileSync(license,path.join(portable,'licenses/frontend',file));
 fontNotices+=`\n- ${name} (OFL-1.1)\n${fs.readFileSync(license,'utf8')}\n`;
}
fs.writeFileSync(path.join(portable,'THIRD_PARTY_NOTICES.txt'),desktopNotices+fontNotices);
fs.writeFileSync(path.join(portable,'licenses/frontend/THIRD_PARTY_NOTICES.txt'),desktopNotices+fontNotices);
fs.copyFileSync(path.join(root,'LICENSE'),path.join(portable,'LICENSE'));
fs.cpSync(path.join(root,'rust-app/minecraft-api-types'),path.join(portable,'licenses/minecraft-api-types'),{recursive:true,filter:p=>!p.endsWith('.d.ts')});
const inventory=require('./windows-sbom.cjs').writeWindowsSbom(root,portable,version,receipt.target);
console.log(`SBOM: ${inventory.components} components; ${inventory.review} native entries need further notice review.`);
fs.writeFileSync(path.join(portable,"BUILD-INFO.json"),JSON.stringify({version,commit,architecture:"x86_64",generatedAt:new Date().toISOString(),build:receipt,frontendInputManifestSha256:crypto.createHash("sha256").update(fs.readFileSync(path.join(root,"rust-app/frontend-base-manifest.json"))).digest("hex"),signed:false,installer:false},null,2));
const seven='C:/Program Files/7-Zip/7z.exe';
function archive(filename,args,cwd){const r=cp.spawnSync(seven,['a','-tzip','-mx=5',path.join(out,filename),...args],{cwd,encoding:'utf8',windowsHide:true});fs.writeFileSync(path.join(out,filename+'.log'),r.stdout+r.stderr);if(r.status!==0)throw Error(r.error?.message||r.stderr||String(r.status));}
archive('Bedrock-UI-Manager-Rust-Windows.zip',['Bedrock UI Manager Rust'],out);
const sourceArchive=cp.spawnSync("git",["archive","--format=zip","--output="+path.join(out,"Bedrock-UI-Manager-Rust-Source.zip"),commit],{cwd:root,encoding:"utf8",windowsHide:true});
if(sourceArchive.status!==0)throw Error(sourceArchive.stderr||"Cannot archive committed source.");
const checks=[];
for(const file of ['Bedrock-UI-Manager-Rust-Windows.zip','Bedrock-UI-Manager-Rust-Source.zip',...fs.readdirSync(portable).filter(n=>/\.(exe|dll)$/i.test(n)).map(n=>'Bedrock UI Manager Rust/'+n)]){
 const p=path.join(out,file),bytes=fs.readFileSync(p);checks.push({file,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')});
}
fs.writeFileSync(path.join(out,'CHECKSUMS.json'),JSON.stringify(checks,null,2));console.log(JSON.stringify(checks,null,2));
if(process.argv.includes('--stage-only')){console.log('Pacote preparado para validação; build atual preservada.');process.exit(0);}
fs.mkdirSync(path.dirname(ready),{recursive:true});
fs.mkdirSync(ready);
fs.cpSync(portable,ready,{recursive:true});
fs.copyFileSync(path.join(out,'Bedrock-UI-Manager-Rust-Windows.zip'),path.join(ready,'Windows.zip'));
fs.copyFileSync(path.join(out,'Bedrock-UI-Manager-Rust-Source.zip'),path.join(ready,'Codigo-fonte.zip'));
const readyChecks=['Windows.zip','Codigo-fonte.zip','Bedrock UI Manager Rust.exe','WebView2Loader.dll'].map(file=>{const bytes=fs.readFileSync(path.join(ready,file));return{file,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')}});
fs.writeFileSync(path.join(ready,'CHECKSUMS.json'),JSON.stringify(readyChecks,null,2));
fs.writeFileSync(path.join(root,'builds-prontas/LEIA-ME.md'),'# Builds prontas\n\nBuild atual: '+version+(suffix?'-'+suffix:'')+'\n\nAbra `'+path.basename(ready)+'/Bedrock UI Manager Rust.exe`.\n\n`Windows.zip` é a distribuição Windows; `Codigo-fonte.zip` contém o projeto para compilar. Mantenha WebView2Loader.dll junto do EXE.\n\nLeia PROGRESSO.md: o port ainda tem limitações documentadas.\n');
