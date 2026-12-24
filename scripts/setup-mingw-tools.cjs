const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const out=path.join(process.env.LOCALAPPDATA,'CodexDev/rust/binutils');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const base='https://repo.msys2.org/mingw/mingw64/';
 const index=await(await fetch(base)).text();
 const seen=new Set();
 async function install(name){
  if(['mingw-w64-x86_64-libstdc++','mingw-w64-x86_64-libgcc'].includes(name))name='mingw-w64-x86_64-gcc-libs';
  if(seen.has(name))return;seen.add(name);
  const candidates=[...index.matchAll(/href="([^"]+\.pkg\.tar\.zst)"/g)].map(m=>m[1]).filter(n=>n.startsWith(name+'-')&&/^\d/.test(n.slice(name.length+1))).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  const filename=candidates.at(-1);if(!filename)throw Error('Pacote indisponível: '+name);
  const archive=path.join(out,filename);
  if(!fs.existsSync(archive)){
   const response=await fetch(base+filename);if(!response.ok)throw Error('Download MSYS2: '+response.status);
   fs.writeFileSync(archive,Buffer.from(await response.arrayBuffer()));
  }
  for(const file of [archive,archive.slice(0,-4)]){
   const r=cp.spawnSync('C:/Program Files/7-Zip/7z.exe',['x',file,'-o'+out,'-y'],{encoding:'utf8',windowsHide:true});
   if(r.status)throw Error(r.stderr);
  }
  const info=fs.readFileSync(path.join(out,'.PKGINFO'),'utf8');
  fs.writeFileSync(path.join(out,name+'.PKGINFO'),info);
  for(const match of info.matchAll(/^depend = ([^\s<>=]+)/gm))await install(match[1]);
 }
 await install('mingw-w64-x86_64-binutils');
 if(process.argv.includes('--gcc'))await install('mingw-w64-x86_64-gcc');
 console.log(path.join(out,'mingw64/bin'));
})().catch(e=>{console.error(e.message);process.exitCode=1});
