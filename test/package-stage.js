// Monta o conteúdo do app.asar como o electron-builder monta: só o que está em build.files e os pacotes
// de dependencies. Assim um teste exercita o aplicativo sem src/, sem test/ e sem as dependências de build.
import fs from 'node:fs/promises';
import path from 'node:path';

async function copyPackage(name,target,seen){
 if(seen.has(name))return;seen.add(name);
 const real=await fs.realpath(path.join('node_modules',name));
 await fs.cp(real,path.join(target,'node_modules',name),{recursive:true,dereference:true});
 const manifest=JSON.parse(await fs.readFile(path.join(real,'package.json'),'utf8'));
 for(const dependency of Object.keys(manifest.dependencies||{}))await copyPackage(dependency,target,seen);
}

export async function stageApp(target,{dist='dist'}={}){
 const manifest=JSON.parse(await fs.readFile('package.json','utf8'));
 await fs.rm(target,{recursive:true,force:true,maxRetries:3});
 await fs.mkdir(target,{recursive:true});
 for(const entry of manifest.build.files){
  if(entry==='dist/**')await fs.cp(dist,path.join(target,'dist'),{recursive:true});
  else await fs.copyFile(entry,path.join(target,entry));
 }
 const seen=new Set();
 for(const name of Object.keys(manifest.dependencies))await copyPackage(name,target,seen);
 return [...seen];
}
