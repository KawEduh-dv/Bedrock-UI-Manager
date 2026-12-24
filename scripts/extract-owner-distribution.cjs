// Read-only recovery of the owner's distributed Electron package.
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'artifacts/rust-migration');
fs.mkdirSync(out, {recursive:true});
const exe = path.join(root, 'Bedrock UI Manager 0.7.14-beta.3.exe');
const seven = 'C:/Program Files/7-Zip/7z.exe';
const hash = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
function run(args, log) {
  const r = cp.spawnSync(seven, args, {encoding:'utf8', windowsHide:true});
  fs.writeFileSync(path.join(out, log), r.stdout + r.stderr);
  if(r.status) throw Error(`7-Zip exit ${r.status}; see ${log}`);
}
run(['x',exe,`-o${out}/portable`,'-y'], 'extract-portable.log');
const payload = path.join(out, 'portable/$PLUGINSDIR/app-64.7z');
run(['x',payload,`-o${out}/distributed`,'-y'], 'extract-app.log');
function walk(dir, prefix='') {
  return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name),prefix+e.name+'/'):[prefix+e.name]);
}
const files = walk(path.join(out,'distributed'));
const asar = require(require.resolve('@electron/asar',{paths:[require.resolve('electron-builder')]}));
const appRoot = path.join(out,'recovered-app');
asar.extractAll(path.join(out,'distributed/resources/app.asar'),appRoot);
const recovered = walk(appRoot);
const comparisons = recovered.filter(p=>!p.startsWith('node_modules/')).map(p=>{
  const local=path.join(root,p), recoveredFile=path.join(appRoot,p);
  const digest=hash(recoveredFile);
  return {file:p,size:fs.statSync(recoveredFile).size,sha256:digest,local:fs.existsSync(local)?hash(local)===digest?'identical':'different':'absent'};
});
fs.writeFileSync(path.join(out,'comparison.json'),JSON.stringify(comparisons,null,2));
const report = {exe:{path:exe,size:fs.statSync(exe).size,sha256:hash(exe)},files};
fs.writeFileSync(path.join(out,'recovery.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({exe:report.exe,files:files.length,recoveredFiles:recovered.length,comparison:comparisons.reduce((s,v)=>(s[v.local]=(s[v.local]||0)+1,s),{}),differences:comparisons.filter(p=>p.local==='different').map(p=>p.file)},null,2));
