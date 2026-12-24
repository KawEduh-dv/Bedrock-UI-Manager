import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Resources} from '../src/resources.js';
import {Settings,settingDefaults} from '../src/settings.js';

test('clearing images discards stale loads without losing sources or a newer pending load',async()=>{
 const oldWindow=globalThis.window,oldImage=globalThis.Image,requests=[];
 globalThis.window={studio:{image:()=>new Promise(resolve=>requests.push(resolve))}};
 globalThis.Image=class{complete=true;naturalWidth=8;naturalHeight=8;async decode(){}};
 try{
  const resources=new Resources();resources.paths.set('textures/icon','icon.png');resources.sources.set('pack',{root:'pack'});resources.documents.push({namespace:'test'});
  const documents=resources.documents,sources=resources.sources,turn=()=>new Promise(resolve=>setTimeout(resolve));let notices=0;resources.onImageChange(()=>notices++);
  const old=resources.load('textures/icon');resources.clearImageCache();
  const current=resources.load('textures/icon'),pending=resources.imageLoads.get('textures/icon');
  requests[0]('old');await turn();assert.equal(resources.imageLoads.get('textures/icon'),pending);assert.ok(!resources.images.get('textures/icon'),'stale bytes became the image');
  notices=0;requests[1]('current');const image=await current;assert.equal(image.src,'current');assert.equal(resources.images.get('textures/icon'),image);assert.equal(await old,image,'whoever waited for the stale load gets the newer one');await turn();assert.equal(notices,1);
  resources.clearImageCache();assert.equal(resources.images.size,0);assert.equal(resources.imageStatus.size,0);assert.equal(resources.decodedBytes,0);assert.equal(resources.sources,sources);assert.equal(resources.documents,documents);assert.equal(resources.texturePath('textures/icon'),'icon.png');
 }finally{globalThis.window=oldWindow;globalThis.Image=oldImage;}
});

test('preference reset preserves unrelated recovery, Undo and palette storage',()=>{
 const previous=globalThis.localStorage,store=new Map([['bedrock-settings-v2',JSON.stringify({theme:'light',editorFont:22,layerInvertY:true})],['bedrock-ui-recovery','draft'],['history-sentinel','undo'],['palette-sentinel','colors']]);globalThis.localStorage={getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)};
 try{const settings=new Settings();let changed;settings.listeners.add((value,key)=>changed={value,key});settings.reset();assert.deepEqual(settings.values,settingDefaults);assert.equal(changed.key,'reset');assert.equal(store.get('bedrock-ui-recovery'),'draft');assert.equal(store.get('history-sentinel'),'undo');assert.equal(store.get('palette-sentinel'),'colors');assert.deepEqual(JSON.parse(store.get('bedrock-settings-v2')),settingDefaults);}finally{globalThis.localStorage=previous;}
});
