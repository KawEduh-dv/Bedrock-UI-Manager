const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..');
const {env,cargo}=require('./rust-environment.cjs').rustEnvironment(root);
const task=process.argv[2]||'test',flags=process.argv.slice(3);
const releaseBuild=task==='build'&&flags.includes('--release')&&!flags.includes('--no-default-features');
const evidence=require('./rust-build-evidence.cjs');
let before;
if(releaseBuild){
 const prepared=cp.spawnSync(process.execPath,[path.join(__dirname,'prepare-rust-frontend.cjs')],{cwd:root,stdio:'inherit',windowsHide:true});
 if(prepared.status!==0)process.exit(prepared.status??1);
 before=evidence.sourceState(root,true);
 if(before)before.frontendSha256=evidence.treeHash(root,['rust-app/frontend']);
 const oldReceipt=path.join(require('./rust-environment.cjs').rustEnvironment(root).releaseDirectory,'bedrock-ui-manager-build.json');
 fs.rmSync(oldReceipt,{force:true});
}
const args=[task,'--manifest-path',path.join(root,'rust-app/Cargo.toml'),...flags];
if(releaseBuild)args.push('--message-format=json-render-diagnostics');
const log=path.join(root,'artifacts/rust-migration',task+(flags.includes('--release')?'-release':flags.includes('--no-default-features')?'-core':'-desktop')+'.log');
fs.mkdirSync(path.dirname(log),{recursive:true});
const fd=fs.openSync(log,'w');
const r=cp.spawnSync(cargo,args,{env,cwd:root,stdio:['ignore',fd,fd],windowsHide:true});
fs.closeSync(fd);
const output=fs.readFileSync(log,'utf8');
console.log(output.split('\n').filter(line=>!releaseBuild||!line.startsWith('{')).slice(-28).join('\n'));
if(r.error)console.error(r.error.message);
if(releaseBuild&&r.status===0&&before){
 const after=evidence.sourceState(root);
 if(JSON.stringify(after)!==JSON.stringify({commit:before.commit,dirty:before.dirty,inputsSha256:before.inputsSha256})||evidence.treeHash(root,['rust-app/frontend'])!==before.frontendSha256)throw Error('Build inputs changed during compilation.');
 const executable=evidence.binaryArtifact(output);
 if(executable){
  const directory=path.dirname(executable);
  const layout=path.relative(path.resolve(root,env.CARGO_TARGET_DIR),executable).split(path.sep);
  if(layout[0]==='..'||layout.at(-2)!=='release'||![2,3].includes(layout.length))throw Error('Unexpected Cargo output layout: cannot identify the release target');
  const host=layout.length===2?cp.spawnSync(cargo,['-vV'],{env,cwd:root,encoding:'utf8',windowsHide:true}):null;
  const target=host?.status===0?host.stdout.match(/^host: (\S+)$/m)?.[1]:layout.length===3?layout[0]:null;
  if(!target)throw Error('Could not identify the build target');
  fs.writeFileSync(path.join(directory,'bedrock-ui-manager-build.json'),JSON.stringify({schemaVersion:1,...before,target,executableSha256:evidence.sha256(fs.readFileSync(executable)),loaderSha256:evidence.sha256(fs.readFileSync(path.join(directory,'WebView2Loader.dll'))),builtAt:new Date().toISOString()},null,2));
 }else console.log('No application executable emitted by Cargo; no release receipt created.');
}
process.exitCode=r.status??1;
