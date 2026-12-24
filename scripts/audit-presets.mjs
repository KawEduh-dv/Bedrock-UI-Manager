import {requireVanillaBase} from '../test/environment.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import {Registry} from '../src/model.js';
import {parseUI} from '../src/model.js';
import {layout} from '../src/layout.js';
import {vanillaPresets} from '../src/vanilla-elements.js';
import {missingTemplateVariables} from '../src/export-validation.js';
const root=await requireVanillaBase();
const entries=await fs.readdir(path.join(root,'ui'));
const docs=(await Promise.all(entries.filter(n=>n.endsWith('.json')).map(async n=>parseUI(await fs.readFile(path.join(root,'ui',n),'utf8')).data))).filter(Boolean);
const registry=new Registry();registry.set(docs);
const rows=[];
for(const preset of vanillaPresets(registry)){
 const data={namespace:'preset_audit',['root@'+preset.ref]:preset.value};
 registry.set([data,...docs]);
 const globals=docs.find(d=>!d.namespace&&Object.keys(d).some(k=>k.startsWith('$light_button'))) || parseUI(await fs.readFile(path.join(root,'ui/_global_variables.json'),'utf8')).data;
 const scene=layout(data,Object.keys(data)[1],registry,480,270,globals);
 rows.push({name:preset.name,ref:preset.ref,available:preset.available,classification:preset.classification,parameters:preset.value,missing:[...new Set(missingTemplateVariables(scene.items).map(i=>i.name))],warnings:scene.warnings,textures:[...new Set(scene.items.map(n=>n.value.texture).filter(t=>typeof t==='string'))]});
}
await fs.mkdir('artifacts',{recursive:true});await fs.writeFile('artifacts/preset-audit.json',JSON.stringify(rows,null,2));
for(const r of rows)console.log(r.name+': '+(r.missing.length?r.missing.join(', '):'no missing parameters')+'; '+r.warnings.filter(w=>w.startsWith('Referência')).join('; '));
