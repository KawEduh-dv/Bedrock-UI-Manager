const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts/ore-ui'),profile=fs.mkdtempSync(path.join(os.tmpdir(),'bui-ore-')),pack=path.join(profile,'pack');
fs.mkdirSync(path.join(pack,'ui'),{recursive:true});fs.mkdirSync(out,{recursive:true});
const file=path.join(pack,'ui/ore-audit.json');
fs.writeFileSync(file,JSON.stringify({namespace:'ore_audit',main:{type:'panel',size:[320,180],controls:[{title:{type:'label',text:'Minha interface',size:[240,30],offset:[0,-45],text_alignment:'center'}},{description:{type:'label',text:'Texto e layout preservados',size:[250,40],text_alignment:'left'}}]}}));
fs.writeFileSync(path.join(pack,'manifest.json'),JSON.stringify({format_version:2,header:{name:'Ore UI isolated fixture',uuid:'f7380bad-6d49-4d9f-b672-4efb9f163ba9',version:[1,0,0]},modules:[{type:'resources',uuid:'1fd236a9-5832-4d21-9304-d5b39935fa60',version:[1,0,0]}]}));
const executable=process.argv.find(x=>x.startsWith('--exe='))?.slice(6)||path.join(root,'builds-prontas/0.7.15-beta.9/Bedrock UI Manager Rust.exe');
const css=process.argv.find(x=>x.startsWith('--css='))?.slice(6),variant=process.argv.find(x=>x.startsWith('--variant='))?.slice(10)||(css?'after-preview':'before'),shots=path.join(out,variant);fs.mkdirSync(shots,{recursive:true});
let child,browser;const errors=[];
(async()=>{try{
 const port=await new Promise(resolve=>{const s=require('node:net').createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
 child=cp.spawn(executable,[file],{env:{...process.env,BUI_RUST_DATA:path.join(profile,'data'),BUI_RUST_TEST:'1',BUI_RUST_TEST_PORT:String(port),BUI_RUST_TEST_ROOT:pack},windowsHide:true,stdio:'ignore'});
 let endpoint;for(let i=0;i<300;i++){try{endpoint=(await(await fetch('http://127.0.0.1:'+port+'/json/version')).json()).webSocketDebuggerUrl;if(endpoint)break;}catch{}await new Promise(r=>setTimeout(r,100));}assert(endpoint);
 browser=await chromium.connectOverCDP(endpoint);const page=browser.contexts()[0].pages()[0];page.setDefaultTimeout(30000);page.on('pageerror',e=>errors.push(e.message));
 await page.waitForFunction(()=>window.studioTest?.ready&&window.studioTest.getDocument().path?.endsWith('ore-audit.json'),null,{timeout:60000});await page.bringToFront();
 const dismiss=page.getByRole('button',{name:'Agora não',exact:true});if(await dismiss.isVisible())await dismiss.click();
 if(css)await page.addStyleTag({path:path.resolve(css)});
 if(process.argv.includes('--expect-ore'))assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--ore-bg').trim()),'#252525','native build loads the central design system');
 if(process.argv.includes('--text-probe')){
   await page.waitForFunction(()=>[...document.fonts].some(f=>f.family==='MinecraftSeven'&&f.status==='loaded'));
   const textProbe=await page.evaluate(async()=>{
     await document.fonts.ready;
     const t=window.studioTest,ctx=t.getPreview().canvas.getContext('2d');
     function record(){const calls=[],original=ctx.fillText;ctx.fillText=function(text,x,y,...args){calls.push({text,x,y,font:this.font,measured:this.measureText(text).width});return original.call(this,text,x,y,...args);};try{t.draw();}finally{ctx.fillText=original;}return calls.filter(c=>c.text.trim()||/^ +$/.test(c.text)).map((c,i,all)=>({...c,nextAdvance:i+1<all.length&&all[i+1].y===c.y?all[i+1].x-c.x:null}));}
     const initial=record();
     t.addDocument({name:'spacing-probe.json',text:JSON.stringify({namespace:'spacing_probe',main:{type:'panel',size:[440,260],controls:['default','MinecraftFive','MinecraftTen'].flatMap((font,i)=>[{['spacing_'+i]:{type:'label',font_type:font,text:'Bedrock UI Manager A B  C   D',size:[420,35],offset:[0,-80+i*70],text_wrapping:false}},{['colored_'+i]:{type:'label',font_type:font,text:'Sua próxima interface começa aqui.',size:[420,25],offset:[0,-45+i*70],text_wrapping:false}}])}})});
     const added=record();
     t.addDocument({name:'formatted-spacing-probe.json',text:JSON.stringify({namespace:'formatted_spacing_probe',main:{type:'panel',size:[440,260],controls:['default','MinecraftFive','MinecraftTen'].map((font,i)=>({['formatted_'+i]:{type:'label',font_type:font,text:'A §aB  §lC   D§r E\n  F G',size:[420,55],offset:[0,-70+i*70],text_wrapping:false}}))}})});
     const formatted=record();return{initial,added,formatted,fonts:[...document.fonts].map(f=>({family:f.family,status:f.status}))};
   });
   fs.writeFileSync(path.join(out,'text-probe.json'),JSON.stringify(textProbe,null,2));
   if(process.argv.includes('--assert-text'))for(const call of [...textProbe.initial,...textProbe.added,...textProbe.formatted]){
     if(call.nextAdvance!==null)assert(Math.abs(call.nextAdvance-call.measured)<.01,'painted advance matches the loaded font: '+JSON.stringify(call));
   }
 }
 await page.screenshot({animations:'disabled',path:path.join(shots,'editor.png')});
 const inventory=await page.evaluate(()=>({title:document.title,htmlAttributes:[...document.documentElement.attributes].map(a=>[a.name,a.value]),bodyClasses:document.body.className,buttons:[...document.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().width&&getComputedStyle(b).visibility!=='hidden').map(b=>({id:b.id,text:b.textContent.trim().slice(0,80),label:b.getAttribute('aria-label'),title:b.title,classes:b.className})),tools:Object.fromEntries(['settings','workspaceHome','textureBrowser','textureEditor','vanillaElements','editorLibrary','variableStudio','learningCenter','entityStudio','animationTools'].filter(k=>window.studioTest[k]).map(k=>[k,Object.getOwnPropertyNames(Object.getPrototypeOf(window.studioTest[k]))])),variables:Object.fromEntries(['--bg','--panel','--text','--border','--accent'].map(k=>[k,getComputedStyle(document.body).getPropertyValue(k)]))}));
 const menuButtons=page.locator('.studio-menubar > details > summary');
 for(let i=0;i<await menuButtons.count();i++){const button=menuButtons.nth(i);await button.click();inventory.menus??=[];inventory.menus.push({name:await button.textContent(),items:await button.locator('..').getByRole('menuitem').allTextContents()});await page.screenshot({animations:'disabled',path:path.join(shots,'menu-'+i+'.png')});await page.keyboard.press('Escape');}
 if(process.argv.includes('--atlas')){
   const screens=[];
   async function modal(name,open){await open();await page.locator('dialog[open]').last().waitFor();await page.screenshot({animations:'disabled',path:path.join(shots,name+'.png')});screens.push(name);await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('dialog[open]'));}
   await modal('settings',()=>page.locator('#settings').click());
   await modal('code-structure',()=>page.getByRole('button',{name:'Estrutura do arquivo',exact:true}).click());
   await modal('textures',()=>page.evaluate(()=>window.studioTest.textureBrowser.open({reference:'',apply:()=>{}})));
   await modal('resources',async()=>{await page.locator('#studio-menu-resources > summary').click();await page.getByRole('menu',{name:'Recursos',exact:true}).getByRole('menuitem',{name:'Recursos e caminhos',exact:true}).click();});
   if(process.argv.includes('--full-atlas')){
     for(const [name,tool]of [['variables','variableStudio'],['library','editorLibrary'],['learning','learningCenter'],['entities','entityStudio'],['animation','animationTools']]){
       await page.evaluate(key=>window.studioTest[key].open(),tool);await page.waitForTimeout(200);await page.screenshot({animations:'disabled',path:path.join(shots,name+'.png')});screens.push(name);await page.keyboard.press('Escape');await page.evaluate(key=>{const t=window.studioTest[key];if(t.active&&typeof t.close==='function')t.close();},tool);
     }
   }
   inventory.capturedScreens=screens;
 }
 if(process.argv.includes('--matrix')){
   const cdp=await page.context().newCDPSession(page),cases=[];
   await page.emulateMedia({reducedMotion:'reduce'});
   for(const [width,height]of [[1280,720],[1366,768],[1600,900],[1920,1080],[2560,1440]])for(const scale of [1,1.25,1.5,2]){
     await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:scale,mobile:false});
     await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
     const layout=await page.evaluate(()=>({width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth-innerWidth,background:getComputedStyle(document.body).backgroundColor}));
     assert(layout.overflow<=1,'workspace horizontal overflow: '+JSON.stringify({width,height,scale,...layout}));
     await page.locator('#settings').click();
     const dialog=await page.locator('dialog[open]').last().boundingBox();
     assert(dialog.x>=-1&&dialog.y>=-1&&dialog.x+dialog.width<=width+1&&dialog.y+dialog.height<=height+1,'settings dialog must fit the viewport');
     await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
     cases.push({width,height,scale,layout,settingsBounds:dialog});
     if(scale===1)await page.screenshot({animations:'disabled',path:path.join(shots,'layout-'+width+'x'+height+'.png')});
   }
   await cdp.send('Emulation.clearDeviceMetricsOverride');inventory.layoutMatrix={kind:'CDP logical viewport and device scale emulation; does not switch Windows desktop DPI',cases};
 }
 fs.writeFileSync(path.join(out,variant+'-inventory.json'),JSON.stringify({profile,executable,inventory,errors},null,2));assert.deepEqual(errors,[]);
 console.log(JSON.stringify({variant,visibleButtons:inventory.buttons.length,menuCount:await menuButtons.count(),errors}));
}finally{await browser?.close();if(child)cp.spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true});}})().catch(error=>{console.error(error.stack);process.exitCode=1;});
