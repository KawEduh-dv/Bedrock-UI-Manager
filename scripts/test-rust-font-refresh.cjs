const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const test=require('node:test'),assert=require('node:assert/strict');
const dir=path.join(__dirname,'../rust-app/frontend/assets');
const code=fs.readFileSync(path.join(dir,fs.readdirSync(dir).find(n=>/^index-.*\.js$/.test(n))),'utf8');

test('font installation invalidates widths measured before the game font was loaded',async()=>{
  const begin=code.indexOf('async install(e){'),end=code.indexOf('remember(e){',begin);
  const cache=new Map([['A B',17]]),faces=new Set();
  const install=vm.runInNewContext('({'+code.slice(begin,end)+'}).install',{
    FontFace:class{constructor(family){this.family=family;}async load(){return this;}},
    document:{fonts:faces},EA:f=>f,TP:new Map(),vE:()=>cache.clear()
  });
  await install.call({problems:[],origins:new Map(),missing:[],t:x=>x},[{family:'MinecraftSeven',data:new ArrayBuffer(1)}]);
  assert.equal(faces.size,1);
  assert.equal(cache.size,0,'stale run widths must not survive installation');
});

test('background measurement receives one face per family, preferring installed game fonts',()=>{
  const begin=code.indexOf('fonts(){',code.indexOf('class xG')),end=code.indexOf('async layout(',begin);
  const fonts=vm.runInNewContext('({'+code.slice(begin,end)+'}).fonts',{
    document:{styleSheets:[{cssRules:[{type:5,style:{getPropertyValue:k=>k==='font-family'?'MinecraftSeven':'url("fallback.woff2")'}}]}]},
    CSSRule:{FONT_FACE_RULE:5},URL,location:{href:'http://localhost/'},
    _G:()=>[{family:'MinecraftSeven',data:new ArrayBuffer(1)}]
  })();
  assert.equal(fonts.length,1,'parallel registration of duplicate families makes face selection inconsistent');
  assert(fonts[0].data instanceof ArrayBuffer);
});
