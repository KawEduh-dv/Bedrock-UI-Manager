import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {Registry,parseUI} from '../src/model.js';
import {layout} from '../src/layout.js';
import {addonPath,skipUnlessAddon} from './environment.js';
import {evaluate} from '../src/expression.js';

const pack='Bedrock Ui+ Beta V0.5',root=addonPath(pack),missing=skipUnlessAddon(pack+'/ui/.ui_assets/.screens/.hud/bossbar.json');
const filename=root&&path.join(root,'ui/.ui_assets/.screens/.hud/bossbar.json');
let text;try{text=await fs.readFile(filename,'utf8');}catch{}
test('real Ui+ Raid component preserves native collection clipping and resources at empty/partial/full progress',{skip:missing},async()=>{
 const data=parseUI(text).data,before=JSON.stringify(data),registry=new Registry();registry.set([data]);
 // Exercise the declared component, not the pack-specific HUD conditions that
 // select it. This deliberately does not prove Raid activation in Minecraft.
 for(const ratio of [1,.65,0]){
  const scene=layout(data,'raid_progress_bar_for_collections',registry,480,270,{'$progress_bar_collection':'boss_bars','#boss_bars':[{'#progress_percentage':ratio}]});
  const empty=scene.items.find(n=>n.value.texture?.endsWith('/raid_empty_progress_bar'));
  const filled=scene.items.find(n=>n.value.texture?.endsWith('/raid_filled_progress_bar'));
  const overlay=scene.items.find(n=>n.value.texture?.endsWith('/raidoverlay'));
  assert(empty&&filled&&overlay);assert.equal(filled.value.clip_ratio,ratio);
  assert.deepEqual([filled.w,filled.h],[183,9]);assert.equal(filled.value.clip_direction,'left');
  for(const node of [empty,filled,overlay])assert((await fs.stat(path.join(root,node.value.texture+'.png'))).isFile());
 }
 assert.equal(JSON.stringify(data),before);assert.equal(await fs.readFile(filename,'utf8'),text);
});

test('real Ui+ boss HUD selects Raid, Dragon and Wither branches from formatted boss collection rows',{skip:missing},async()=>{
 const uiRoot=path.join(root,'ui'),screenPath=path.join(uiRoot,'hud_screen.json');let screenText;try{screenText=await fs.readFile(screenPath,'utf8');}catch{return;}
 const files=await fs.readdir(uiRoot,{recursive:true}),documents=[];
 for(const relative of files.filter(file=>/\.json$/i.test(file))){try{documents.push(parseUI(await fs.readFile(path.join(uiRoot,relative),'utf8')).data);}catch{}}
 const screen=parseUI(screenText).data,before=JSON.stringify(screen),registry=new Registry();registry.set(documents);
 for(const [formattedName,expected] of [['§2§rRaid','raid'],['§1§rDragon','ender_dragon'],['§0§rWither','wither']]){
  const scene=layout(screen,'boss_health_panel',registry,480,270,{'$progress_bar_collection':'boss_bars','#boss_bars':[{'#bossName':formattedName,'#progress_percentage':.65}]});
  const branches=['raid','ender_dragon','wither'].map(name=>({name,node:scene.items.find(item=>item.runtimeName===name+'_progress_bar_for_collections')}));
  assert(branches.find(branch=>branch.name===expected)?.node,'expected HUD component branch resolves');
  assert.deepEqual(branches.filter(branch=>branch.node).map(branch=>branch.name),[expected]);
  const fill=scene.items.find(item=>item.runtimeName===expected+'_filled_progress_bar_for_collections');assert(fill&&!fill.hidden);assert.equal(fill.value.clip_ratio,.65);
 }
 assert.equal(JSON.stringify(screen),before);assert.equal(await fs.readFile(screenPath,'utf8'),screenText);
});
test('unquoted formatting marker in the real Raid condition strips codes for comparison',()=>{
 const expression='(not((#bossName-§2§r)=#bossName))';
 assert.equal(evaluate(expression,{'#bossName':'§2§rRaid'}),true);
 assert.equal(evaluate("(not((#bossName-'§2§r')=#bossName))",{'#bossName':'§2§rRaid'}),true);
});
