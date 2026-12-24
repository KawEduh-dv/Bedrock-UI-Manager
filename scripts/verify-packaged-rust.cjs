const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts/rust-migration');
const version=fs.readFileSync(path.join(root,'rust-app/Cargo.toml'),'utf8').match(/^version = "([^"]+)"/m)[1];
const delivery=process.argv[2]?path.resolve(process.argv[2]):path.join(out,'delivery',version);
const verification=path.join(delivery,'verification');fs.mkdirSync(verification,{recursive:true});
const reportPath=path.join(verification,"packaged-verification.json"),startedAt=new Date().toISOString();
fs.writeFileSync(reportPath,JSON.stringify({status:"running",startedAt,uiExit:null},null,2));
try {
const seven='C:/Program Files/7-Zip/7z.exe';
const checks=JSON.parse(fs.readFileSync(path.join(delivery,'CHECKSUMS.json'),'utf8'));
for(const check of checks){const bytes=fs.readFileSync(path.join(delivery,check.file));if(crypto.createHash('sha256').update(bytes).digest('hex')!==check.sha256)throw Error('Hash incorreto: '+check.file);}
for(const name of ['Bedrock-UI-Manager-Rust-Windows.zip','Bedrock-UI-Manager-Rust-Source.zip']){
 const result=cp.spawnSync(seven,['t',path.join(delivery,name)],{encoding:'utf8',windowsHide:true});fs.writeFileSync(path.join(verification,name+'.verify.log'),(result.stdout||'')+(result.stderr||''));if(result.status!==0)throw Error('ZIP inválido: '+name+': '+(result.error?.message||result.signal||result.status));
}
const extracted=fs.mkdtempSync(path.join(os.tmpdir(),'bedrock-rust-release-'));
const result=cp.spawnSync(seven,['x',path.join(delivery,'Bedrock-UI-Manager-Rust-Windows.zip'),'-o'+extracted,'-y'],{encoding:'utf8',windowsHide:true});
fs.writeFileSync(path.join(verification,'portable-extract-check.log'),(result.stdout||'')+(result.stderr||''));if(result.status!==0)throw Error('Falha ao extrair a distribuição Windows: '+(result.error?.message||result.signal||result.status));
const executable=path.join(extracted,'Bedrock UI Manager Rust/Bedrock UI Manager Rust.exe');
const extractedRoot=path.dirname(executable);
const policy=require('./distribution-notices.cjs');
const extractedPolicies=policy.readNotices(path.join(extractedRoot,'documentos'));
const sourcePolicies=policy.readNotices(path.join(root,'docs/distribution'));
if(JSON.stringify(extractedPolicies)!==JSON.stringify(sourcePolicies))throw Error('Packaged policies differ from source');
const bom=JSON.parse(fs.readFileSync(path.join(extractedRoot,'SBOM.json'),'utf8'));
if(bom.metadata?.component?.version!==version||bom.components?.length<2)throw Error('Packaged SBOM is missing or incompatible');
const buildInfo=JSON.parse(fs.readFileSync(path.join(extractedRoot,'BUILD-INFO.json'),'utf8'));
if(!buildInfo.build?.target||bom.metadata?.properties?.find(item=>item.name==='bui:native-target')?.value!==buildInfo.build.target)throw Error('Packaged SBOM target differs from the build receipt');
const loaderComponent=bom.components.find(item=>item.name==='WebView2Loader.dll');
const loaderHash=crypto.createHash('sha256').update(fs.readFileSync(path.join(extractedRoot,'WebView2Loader.dll'))).digest('hex');
if(loaderComponent?.hashes?.find(item=>item.alg==='SHA-256')?.content!==loaderHash)throw Error('SBOM loader digest differs from extracted binary');
const noticeDir=path.join(root,'docs/distribution/third-party');
const packagedLicenses=path.join(extractedRoot,'licenses');
for(const [source,destination] of [
 ['WEBVIEW2-SDK-LICENSE.txt','WEBVIEW2-SDK-LICENSE.txt'],
 ['PROVENANCE.md','UPSTREAM-PROVENANCE.md'],
 ['DROPBOX-ALLOC-LICENSE.txt','native/alloc-stdlib-0.3.0/DROPBOX-ALLOC-LICENSE.txt'],
 ['MPL-2.0.txt','native/selectors-0.38.0/MPL-2.0.txt'],
 ['WEBVIEW2-RS-LICENSE.txt','native/webview2-com-0.39.1/WEBVIEW2-RS-LICENSE.txt'],
 ['WEBVIEW2-RS-LICENSE.txt','native/webview2-com-macros-0.8.1/WEBVIEW2-RS-LICENSE.txt'],
 ['WEBVIEW2-RS-LICENSE.txt','native/webview2-com-sys-0.39.1/WEBVIEW2-RS-LICENSE.txt'],
]){
 if(!fs.readFileSync(path.join(noticeDir,source)).equals(fs.readFileSync(path.join(packagedLicenses,destination))))throw Error('Packaged third-party notice differs from source: '+destination);
}
const refs=new Set([bom.metadata.component,...bom.components].map(item=>item['bom-ref']));
if(refs.size!==bom.components.length+1||bom.dependencies.some(item=>!refs.has(item.ref)||item.dependsOn.some(ref=>!refs.has(ref))))throw Error('Packaged SBOM has duplicate or unresolved components');
const ui=cp.spawnSync(process.execPath,[path.join(root,'scripts/test-rust-ui.cjs'),executable],{stdio:'inherit',windowsHide:true});
fs.writeFileSync(path.join(verification,'packaged-verification.json'),JSON.stringify({status:ui.status===0?"passed":"failed",startedAt,checksumsSha256:crypto.createHash("sha256").update(fs.readFileSync(path.join(delivery,"CHECKSUMS.json"))).digest("hex"),extracted,executable,hashes:checks.length,zipIntegrity:'passed',uiExit:ui.status},null,2));
if(ui.status!==0){console.error(ui.error?.message||'UI verification failed.');process.exitCode=ui.status??1;}else console.log('ZIPs íntegros; hashes conferidos; distribuição Windows executada fora da árvore fonte.');

}catch(error){fs.writeFileSync(reportPath,JSON.stringify({status:"failed",startedAt,uiExit:null,error:error.message},null,2));console.error(error.message);process.exitCode=1;}
