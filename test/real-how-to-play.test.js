import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {parseUI,Registry,chooseRoot} from '../src/model.js';
import {layout} from '../src/layout.js';
import {parseLang} from '../src/resources.js';
import {vanillaBase,skipUnlessVanillaBase} from './environment.js';

const sampleRoot=await vanillaBase(),noVanilla=await skipUnlessVanillaBase();
let uiFiles=[],documents=[],screenText,globalData={},rootName,registry;
try{
 const scan=createRequire(import.meta.url)('../io.cjs').scan;
 uiFiles=await scan(path.join(sampleRoot,'ui'));
 for(const file of uiFiles.filter(file=>/\.jsonc?$/i.test(file.relative))){const parsed=parseUI(await fs.readFile(file.path,'utf8'));if(parsed.data?.namespace&&!parsed.issues.some(issue=>issue.severity==='error'))documents.push(parsed.data);}
 const screen=documents.find(document=>document.namespace==='how_to_play');
 screenText=await fs.readFile(path.join(sampleRoot,'ui/how_to_play_screen.json'),'utf8');
 globalData=parseUI(await fs.readFile(path.join(sampleRoot,'ui/_global_variables.json'),'utf8')).data;
 registry=new Registry();registry.set(documents);rootName=chooseRoot(screen,'how_to_play_screen.json',registry);
}catch{}

test('real vanilla How to Play resolves translated paragraph size across locales and responsive viewports',{skip:noVanilla||(!screenText||!rootName)&&'Tela How to Play não encontrada na base vanilla.'},async()=>{
 const before=createHash('sha256').update(screenText).digest('hex'),states=[];
 for(const locale of ['en_US','pt_BR','de_DE','ja_JP']){
  const dictionary=parseLang(await fs.readFile(path.join(sampleRoot,'texts',locale+'.lang'),'utf8'));
  for(const [width,height] of [[480,270],[360,640],[1280,720]]){
   const scene=layout(documents.find(document=>document.namespace==='how_to_play'),rootName,registry,width,height,globalData,{translate:key=>dictionary[key]??key});
   const paragraph=scene.items.find(node=>node.value.type==='label'&&!node.hidden&&node.alpha>0&&node.raw.text==='$text'&&typeof node.value.text==='string'&&node.value.text.length>0);
   assert(paragraph,`${locale} ${width}x${height}: a resolved body paragraph is visible`);
   assert.notEqual(paragraph.value.text,'$text');assert(!paragraph.value.text.startsWith('howtoplay.'),`${locale}: translation key must resolve`);
   assert(paragraph.clip,`${locale}: paragraph retains the real scroll clipping region`);
   assert(paragraph.x>=paragraph.clip.x-2&&paragraph.y>=paragraph.clip.y-2);
   assert(paragraph.x+paragraph.w<=paragraph.clip.x+paragraph.clip.w+2);
   assert(paragraph.y+paragraph.h<=paragraph.clip.y+paragraph.clip.h+2);
   states.push({locale,viewport:[width,height],text:paragraph.value.text,box:[paragraph.x,paragraph.y,paragraph.w,paragraph.h],clip:[paragraph.clip.x,paragraph.clip.y,paragraph.clip.w,paragraph.clip.h]});
  }
 }
 const get=(locale,width)=>states.find(state=>state.locale===locale&&state.viewport[0]===width);
 assert(get('pt_BR',480).box[3]>get('en_US',480).box[3],'longer Portuguese copy needs additional wrapped height');
 assert(get('ja_JP',480).box[3]<get('en_US',480).box[3],'shorter Japanese copy uses less wrapped height');
 assert(get('en_US',360).box[3]>=get('en_US',480).box[3],'narrow viewport must account for additional wrapping');
 assert(get('en_US',1280).box[3]<=get('en_US',480).box[3],'wide viewport must release excess wrapped height');
 assert.equal(createHash('sha256').update(await fs.readFile(path.join(sampleRoot,'ui/how_to_play_screen.json'))).digest('hex'),before,'sample files remain unchanged');
});
