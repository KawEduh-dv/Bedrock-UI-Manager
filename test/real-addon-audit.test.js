import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import {execFile} from 'node:child_process';import {promisify} from 'node:util';
test('real pack scanner inventories namespace-less overrides and keeps raw copies, arrays, BOM and static scripts safe',async()=>{
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-addon-audit-'));try{
  const write=async(relative,text)=>{const file=path.join(temp,relative);await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,text);};
  await write('base/ui/hud_screen.json',JSON.stringify({namespace:'native',main:{type:'panel',size:[100,50]}}));
  const source='\uFEFF{\n// raw override without namespace\n"main": {"type":"label", "text":"Preserved"}\n}';await write('renamed_rp/ui/hud_screen.json',source);await write('renamed_rp/texts/languages.json','["en_US"]');await write('renamed_rp/ui/_ui_defs.json','{"ui_defs":["ui/hud_screen.json"]}');
  await write('renamed_bp/scripts/main.js','throw Error("NO EXECUTION"); player.onScreenDisplay.setTitle("payload:75");');await write('other/ui/unmapped.json','{"main":{"type":"panel"}}');
  const config=path.join(temp,'config.json'),output=path.join(temp,'output');await fs.writeFile(config,JSON.stringify({vanilla:path.join(temp,'base'),output,report:path.join(temp,'report.md'),sources:[{name:'renamed-rp',root:path.join(temp,'renamed_rp')},{name:'renamed-bp',root:path.join(temp,'renamed_bp')},{name:'other',root:path.join(temp,'other')}]}));
  await promisify(execFile)(process.execPath,['scripts/real-addon-audit.mjs',config]);const report=JSON.parse(await fs.readFile(path.join(output,'index.json'),'utf8')),rp=report.packs[0];
  assert.equal(rp.ui.length,1);assert.equal(rp.ui[0].namespace,'native');assert.equal(rp.ui[0].namespaceOrigin,'vanilla:ui/hud_screen.json');assert.equal(rp.errors.length,0);assert.equal(rp.ui[0].preservation,true);assert.equal(await fs.readFile(path.join(output,'copies','renamed-rp','ui','hud_screen.json'),'utf8'),source);assert.equal(await fs.readFile(path.join(temp,'renamed_rp','ui','hud_screen.json'),'utf8'),source);
  assert.equal(report.packs[1].producers[0].message,'payload:75');assert.equal(report.packs[2].ui[0].namespace,null);assert.equal(report.packs[2].ui[0].namespaceOrigin,'unresolved');
 }finally{await fs.rm(temp,{recursive:true,force:true});}
});
