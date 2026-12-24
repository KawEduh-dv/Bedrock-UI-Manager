import {requireVanillaBase} from '../test/environment.js';
import {launchTestApp} from '../test/launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';

const hash=rows=>createHash('sha256').update(JSON.stringify(rows)).digest('hex');
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-release-inputs-'));
const app=await launchTestApp({temp,env:{...process.env,STUDIO_TEST:'1'}});
try{
 const page=await app.firstWindow();
 await page.waitForFunction(()=>window.studioTest?.ready,null,{timeout:90000});
 const sources=await page.evaluate(()=>[...window.studioTest.assets.sources.values()].map(source=>({root:source.root,label:source.label,role:source.role,version:source.version||source.manifest?.header?.version||null,files:source.files.length,rows:source.texts.map(row=>({relative:source.files.find(file=>file.path===row.path)?.relative,text:row.text})).filter(row=>row.relative&&/\.jsonc?$/i.test(row.relative)&&(row.relative.startsWith('ui/')||row.relative.startsWith('poke_ui/'))).sort((a,b)=>a.relative.localeCompare(b.relative))})));
 const result={at:new Date().toISOString(),note:'Input identity captured after the measurements; sources were not edited between benchmark runs.',electron:sources.map(({rows,...source})=>({...source,indexedUIJSON:rows.length,uiTextSHA256:hash(rows)}))};
 const directory=path.join(await requireVanillaBase(),'ui');
 const rows=await Promise.all((await fs.readdir(directory)).filter(name=>name.endsWith('.json')).sort().map(async name=>({relative:'ui/'+name,text:await fs.readFile(path.join(directory,name),'utf8')})));
 result.node={root:path.dirname(directory),uiFiles:rows.length,uiTextSHA256:hash(rows)};
 await fs.mkdir('artifacts/performance',{recursive:true});
 await fs.writeFile('artifacts/performance/input-sources.json',JSON.stringify(result,null,2));
 console.log(JSON.stringify(result,null,2));
}finally{
 await app.close();
 if(path.dirname(temp)===os.tmpdir()&&path.basename(temp).startsWith('studio-release-inputs-'))await fs.rm(temp,{recursive:true,force:true,maxRetries:5});
}
