const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const acorn=require(path.join(root,'node_modules/acorn'));
const version=fs.readFileSync(path.join(root,'rust-app/Cargo.toml'),'utf8').match(/^version = "([^"]+)"/m)[1];
const source=path.join(root,'rust-app/frontend-base');
const target=path.join(root,'rust-app/frontend');
const input=require('./frontend-input.cjs').verifyFrontendInput(source,path.join(root,'rust-app/frontend-base-manifest.json'));
require('./frontend-input.cjs').recreateFrontendOutput(root);
fs.cpSync(source,target,{recursive:true});
const entry=path.join(target,'index.html');
// The runtime bridge is injected before page scripts by Rust. Tauri owns CSP.
const html=fs.readFileSync(entry,'utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/,'').replace(/0\.7\.\d+-beta\.\d+/g,version).replace(/(<select id="zoom">)([\s\S]*?)(<\/select>)/,(_,open,options,close)=>open+options.replace(/\sselected(?=>)/g,'').replace('<option value="2">200%</option>','<option value="2" selected>200%</option>')+close).replace('<input id="grid" type="checkbox" checked> Grade','<input id="grid" type="checkbox"> Grade').replace('</head>','<link rel="stylesheet" href="./ore-design-system.css"><link rel="stylesheet" href="./crafting-studio.css"><link rel="stylesheet" href="./mobile-layout.css"><link rel="stylesheet" href="./addon-flow.css"></head>').replace('</body>','<script src="./acorn.js"></script><script src="./minecraft-api-completions.js" defer></script><script src="./addon-flow.js" defer></script><script type="module" src="./mobile-shell.js"></script></body>');
fs.writeFileSync(entry,html);
let paletteHtml=fs.readFileSync(entry,'utf8');
paletteHtml=paletteHtml.replace('</head>','<link rel="stylesheet" href="./command-palette.css"><link rel="stylesheet" href="./menu-organization.css"></head>')
 .replace('</body>','<script type="module" src="./command-palette.js"></script><script src="./menu-organization.js" defer></script></body>');
fs.writeFileSync(entry,paletteHtml);
fs.copyFileSync(path.join(root,'rust-app/ore-design-system.css'),path.join(target,'ore-design-system.css'));
for (const name of ['workspace-palettes.js', 'workspace-palettes.css', 'ore-icons-v4.js', 'ore-editor-layout.js', 'ore-home-layout.js']) {
  fs.copyFileSync(path.join(root, 'src', name), path.join(target, name));
}
for (const name of ['ore-reference.css', 'ore-v5.css', 'ore-acervo.js', 'ore-acervo.css', 'ore-acervo-v5-data.json', 'texture-folders.js']) {
  fs.copyFileSync(path.join(root, 'src', name), path.join(target, name));
}
for (const name of ['texture-palette-panel.js', 'texture-palette-panel.css', 'texture-palette.js',
  'palette-operations.js', 'builtin-palettes.json', 'texture-color-picker.js', 'workspace-chrome.js',
  'preview-options.js', 'i18n/app.en.json']) {
  const destination = path.join(target, name);
  fs.mkdirSync(path.dirname(destination), { recursive:true });
  fs.copyFileSync(path.join(root, 'src', name), destination);
}
fs.copyFileSync(path.join(root, 'palette-source.mjs'), path.join(target, 'palette-source.js'));
const paletteModule = path.join(target, 'texture-palette-panel.js');
fs.writeFileSync(paletteModule, fs.readFileSync(paletteModule, 'utf8').replace('../palette-source.mjs', './palette-source.js'));
fs.mkdirSync(path.join(target, 'fonts'), {recursive: true});
fs.mkdirSync(path.join(target, 'licenses'), {recursive: true});
for (const name of ['PixelifySans', 'Jersey10']) {
  fs.copyFileSync(path.join(root, 'public/fonts', name + '.ttf'), path.join(target, 'fonts', name + '.ttf'));
  fs.copyFileSync(path.join(root, 'public/licenses', name + '-OFL.txt'), path.join(target, 'licenses', name + '-OFL.txt'));
}
fs.writeFileSync(path.join(target, 'workspace-typography.css'), fs.readFileSync(path.join(root, 'src/workspace-typography.css'), 'utf8').replaceAll('../public/fonts/', './fonts/'));
fs.writeFileSync(entry, fs.readFileSync(entry, 'utf8')
  .replace('</head>', '<link rel="stylesheet" href="./workspace-palettes.css"><link rel="stylesheet" href="./workspace-typography.css"><link rel="stylesheet" href="./ore-reference.css"><link rel="stylesheet" href="./ore-v5.css"><link rel="stylesheet" href="./ore-acervo.css"><link rel="stylesheet" href="./texture-palette-panel.css"></head>'));
fs.copyFileSync(path.join(root,'rust-app/crafting-studio.css'),path.join(target,'crafting-studio.css'));
fs.copyFileSync(path.join(root,'rust-app/mobile-layout.css'),path.join(target,'mobile-layout.css'));
fs.copyFileSync(path.join(root,'rust-app/mobile-shell.js'),path.join(target,'mobile-shell.js'));
fs.copyFileSync(path.join(root,'rust-app/command-palette.js'),path.join(target,'command-palette.js'));
fs.copyFileSync(path.join(root,'rust-app/command-palette.css'),path.join(target,'command-palette.css'));
fs.copyFileSync(path.join(root,'rust-app/menu-organization.js'),path.join(target,'menu-organization.js'));
fs.copyFileSync(path.join(root,'rust-app/menu-organization.css'),path.join(target,'menu-organization.css'));
for (const name of ['distribution-info.js', 'distribution-info.css']) {
  fs.copyFileSync(path.join(root, 'rust-app', name), path.join(target, name));
}
const notices = require('./distribution-notices.cjs').readNotices(path.join(root, 'docs/distribution'));
fs.writeFileSync(path.join(target, 'distribution-info.json'), JSON.stringify(notices));
fs.writeFileSync(entry, fs.readFileSync(entry, 'utf8')
  .replace('</head>', '<link rel="stylesheet" href="./distribution-info.css"></head>')
  .replace('</body>', '<script src="./distribution-info.js" defer></script></body>'));
fs.copyFileSync(path.join(root,'rust-app/addon-flow.css'),path.join(target,'addon-flow.css'));
fs.copyFileSync(path.join(root,'rust-app/addon-flow.js'),path.join(target,'addon-flow.js'));
fs.copyFileSync(path.join(root,'rust-app/minecraft-api-completions.js'),path.join(target,'minecraft-api-completions.js'));
fs.copyFileSync(path.join(root,'node_modules/acorn/dist/acorn.js'),path.join(target,'acorn.js'));
fs.cpSync(path.join(root,'rust-app/minecraft-api-types'),path.join(target,'minecraft-api-types'),{recursive:true});
const assets=path.resolve(target,"assets");
const moduleTag=fs.readFileSync(entry,"utf8").match(/<script[^>]*type="module"[^>]*>/i)?.[0];
const moduleSource=moduleTag?.match(/src="([^"]+)"/i)?.[1];
if(!moduleSource)throw Error("Não foi possível identificar o bundle JavaScript apontado pelo index.html.");
const bundleFile=path.resolve(target,moduleSource.replace(/^[/]+/,""));
if(!bundleFile.startsWith(assets+path.sep)||!fs.existsSync(bundleFile))throw Error("O bundle JavaScript referenciado pelo index.html está ausente ou fora da pasta assets.");
let code=fs.readFileSync(bundleFile,"utf8");
const oldFit='fit(e,t,i=24,n=!1){if(this.current)return this.current.camera.fit(this.viewport.clientWidth,this.viewport.clientHeight,e,t,i,n),this.place(),this.current.camera.zoom}';
if (code.split(oldFit).length !== 2) throw Error('Contrato do enquadramento da prévia mudou.');
code=code.replace(oldFit,'fit(e,t,i=24,n=!1){if(!this.current)return;const w=this.viewport.clientWidth,h=this.viewport.clientHeight;if(!(w>0&&h>0&&e>0&&t>0))return;this.current.camera.fit(w,h,e,t,i,n);this.current.w=w;this.current.h=h;this.place();return this.current.camera.zoom}');
const oldHomeFocus='this.root.hidden=!1,this.search.focus(),this.status.textContent="Carregando recentes…"';
if (code.split(oldHomeFocus).length !== 2) throw Error('Contrato do foco da tela inicial mudou.');
code=code.replace(oldHomeFocus,'this.root.hidden=!1,this.root.scrollTop=0,matchMedia("(max-width: 800px)").matches?this.root.querySelector(".studio-home-header button")?.focus({preventScroll:!0}):this.search.focus({preventScroll:!0}),this.status.textContent="Carregando recentes…"');
const homeLoaderPatches=[
 ['function Fn(o){const e=XA.catch(()=>{}).then(()=>iY(o));return XA=e,e}async function iY(o){',
  'function Fn(o,fileName){const e=XA.catch(()=>{}).then(()=>iY(o,fileName));return XA=e,e}async function iY(o,fileName){'],
 ['i.textContent="Resolvendo controles, bindings e recursos…",e.append(t,i,n),e.addEventListener("cancel"',
  'i.textContent=fileName?"Lendo o arquivo…":"Resolvendo controles, bindings e recursos…",i.setAttribute("role","status"),n.setAttribute("aria-label","Preparação da prévia"),e.append(t);if(fileName){const file=document.createElement("p");file.className="operation-preview-file";file.textContent=fileName;file.setAttribute("data-user-content","true");e.append(file)}e.append(i,n),e.addEventListener("cancel"'],
 ['if(await KA(),await o(),await jf(),!j().data)return;',
  'if(await KA(),(await o(i))===false&&fileName)return;if(await jf(),!j().data)return;'],
 ['async function Cm(o){if(await HY(o.path),',
  'async function Cm(o,fileName){if(typeof o==="function")return Fn(async status=>{const value=await o();status.textContent="Carregando os recursos do projeto…";await HY(value.path);if(/\\.lang$/i.test(value.path||value.name)){await cI();await ko.openFile({...value,locale:value.name.replace(/\\.lang$/i,"")});return false}status.textContent="Resolvendo controles, bindings e recursos…";No(value)},fileName);if(await HY(o.path),'],
 ['openVanilla:async o=>Cm(await window.studio.read(o.path))','openVanilla:o=>Cm(()=>window.studio.read(o.path),o.relative)'],
 ['open:async o=>Cm(await window.studio.openRecent(o))','open:o=>Cm(()=>window.studio.openRecent(o),o.split(/[\\\\/]/).at(-1))'],
 ['(o.preventDefault(),gi||he||Qn||kt!=null&&kt.start||_t!=null&&_t.start)',
  '(o.preventDefault(),z("viewport").classList.contains("panning")||he||Qn||kt!=null&&kt.start||_t!=null&&_t.start)'],
 ['if(o.ctrlKey){const r=a2(V.items),a=vm.get(j())||0;', 'const wheelZoom=o.ctrlKey||o.metaKey;if(o.altKey&&!wheelZoom){const r=a2(V.items),a=vm.get(j())||0;'],
 ['if(Nt||z("interact").checked||o.shiftKey){const r=o.deltaY', 'if(!wheelZoom&&(Nt||z("interact").checked||o.shiftKey)){const r=o.deltaY'],
 ['z("viewport").title="Roda: zoom · Botão do meio + arraste: mover câmera · Botão direito: menu · In Game: roda rola o painel · Shift+roda: rolar no Design";',
  'z("viewport").title="Ctrl+roda: zoom no cursor · Roda: zoom no Design · Alt+roda: camadas · Botão do meio + arraste: mover câmera · In Game ou Shift+roda: rolar o painel";'],
];
for(const [before,after] of homeLoaderPatches){
  if(code.split(before).length!==2)throw Error('Contrato de abertura da Home ou da roda da prévia mudou: '+before.slice(0,55));
  code=code.replace(before,after);
}
const explorerFile='k.append(document.createTextNode("  "));const S=document.createElement("span");S.className="addon-file-glyph"';
if (code.split(explorerFile).length !== 2) throw Error('Contrato das linhas do explorador mudou.');
code=code.replace(explorerFile,'k.dataset.editorPath=x.file.path;'+explorerFile);
for (const [family, fallback] of [['MinecraftSeven','StudioPixel'],['MinecraftTen','StudioDisplay'],['MinecraftFive','StudioPixel']]) {
  const before = `"${family}, "+Lp`;
  if (!code.includes(before)) throw Error('Contrato de fontes do renderer mudou: ' + family);
  code = code.replaceAll(before, `"${family}, ${fallback}, "+Lp`);
}
const graphMethod = /drawGraph\(\)\{[^\r\n]*?\blet ([\w$]+);try\{\1=([\w$]+)\([\w$]+\.model\.type,[\w$]+\)\}[^\r\n]*?\}(?=spriteInspector\()/g;
if ([...code.matchAll(graphMethod)].length !== 1) throw Error('Contrato do gráfico de animação mudou.');
code = 'import { drawAnimationGraph } from "../animation-graph.js";\nimport { installWorkspacePalettes } from "../workspace-palettes.js";\nimport { appendOreIcon } from "../ore-icons-v4.js";\nimport { installOreEditorLayout } from "../ore-editor-layout.js";\nimport { appendTextureFolders, textureImageCard, updateTextureSelection } from "../texture-folders.js";\nimport { texturePalette } from "../texture-palette-panel.js";\n' +
  code.replace(graphMethod, (_, _sample, sampler) => `drawGraph(){drawAnimationGraph(this,${sampler})}`);
const textureFolderPatches=[
 ['x.textContent=ge.length+" texturas · "+Math.min(H,ge.length)+" exibidas"','const folderRows=appendTextureFolders(m,u,()=>{H=72;ae()},ge,{searching:Boolean(ne||p.value),source:d.value,indexedFiles:this.assets.sources.get(d.value)?.files||this.assets.files});x.textContent=m.dataset.directories+" pastas · "+folderRows.length+" texturas"'],
 ['for(const me of ge.slice(0,H))','for(const me of folderRows.slice(0,H))'],
 ['Ie.prepend(Ne)','textureImageCard(Ie,Ne,me.reference)'],
 ['ce.hidden=ge.length<=H','updateTextureSelection(m,g.value);ce.hidden=folderRows.length<=H'],
 ['const F=U=>(g.value=U,q=E.get(U),pe(U))','const F=U=>(updateTextureSelection(m,U),g.value=U,q=E.get(U),pe(U))'],
 ['c.placeholder="Buscar nome, caminho ou origem",c.setAttribute("aria-label","Buscar texturas")','c.type="search",c.placeholder="Buscar nome, caminho ou origem",c.setAttribute("aria-label","Buscar texturas")'],
 ['for(const U of[c,d,u,p])U.oninput=()=>{H=72,ae()}','d.addEventListener("input",()=>{u.value=""},{capture:true});for(const U of[c,d,u,p])U.oninput=()=>{H=72,ae()}'],
];
for(const [before,after] of textureFolderPatches){
  if(code.split(before).length!==2)throw Error('Contrato da galeria de texturas mudou: '+before);
  code=code.replace(before,after);
}
for (const [before,after] of [
  ['dW({colors:this.paletteColors,pixels:()=>this.model.composite(),',
   'texturePalette({colors:this.paletteColors,pixels:()=>this.model.composite(),current:()=>[1,3,5].map(i=>parseInt(this.color.slice(i,i+2),16)).concat(this.alpha),save:(format,text)=>window.studio.exportTexturePalette({format,text}),'],
  ['y.append(this.colorPicker),s.append(l,y,this.viewport,p)',
   'y.appendColorPicker(this.colorPicker),s.append(l,y,this.viewport,p)'],
]) {
  if(code.split(before).length!==2)throw Error('Contrato da paleta de pixel art mudou: '+before);
  code=code.replace(before,after);
}
for (const name of ['animation-graph.js', 'animation-graph.css']) {
  fs.copyFileSync(path.join(root, 'src', name), path.join(target, name));
}
fs.writeFileSync(entry, fs.readFileSync(entry, 'utf8')
  .replace('</head>', '<link rel="stylesheet" href="./animation-graph.css"></head>'));
const pixelDocumentType = /this\.addDraft\(([\w$]+)\.fromProject\(JSON\.parse\(await /.exec(code)?.[1];
const imageImportHost = 'window.studio.installIngameDrag?.(gr);';
if (!pixelDocumentType) throw Error('Contrato de importação de imagens mudou.');
fs.copyFileSync(path.join(root, 'src/image-import.js'), path.join(target, 'image-import.js'));
fs.copyFileSync(path.join(root, 'src/editor-controls.js'), path.join(target, 'editor-controls.js'));
const localeDirectory = path.join(root, 'src/i18n');
const localeLabels = JSON.parse(fs.readFileSync(path.join(localeDirectory, 'locales.json'), 'utf8'));
const interfaceLocales = Object.keys(localeLabels).filter(locale => locale !== 'pt-BR');
const catalogueDirectory = path.join(target, 'i18n');
fs.mkdirSync(catalogueDirectory, { recursive: true });
fs.copyFileSync(path.join(localeDirectory, 'runtime.js'), path.join(catalogueDirectory, 'runtime.js'));
for (const locale of interfaceLocales) {
  const catalogue = JSON.parse(fs.readFileSync(path.join(localeDirectory, `app.${locale}.json`), 'utf8'));
  fs.writeFileSync(path.join(catalogueDirectory, `${locale}.js`), `export default ${JSON.stringify(catalogue)};\n`);
}
const monacoLocales = Object.keys(localeLabels).filter(locale => locale !== 'en');
for (const locale of monacoLocales) {
  const name = `${locale.toLowerCase()}.js`;
  fs.copyFileSync(path.join(root, 'node_modules/monaco-editor/min/vs/nls/lang', name),
    path.join(catalogueDirectory, `monaco-${locale}.js`));
}
const monacoImport = /\(\)=>import\("\.\/monaco-runtime-[\w-]+\.js"\)\.then\([\w$]+=>[\w$]+\.[\w$]+\)/;
if (!monacoImport.test(code)) throw Error('Contrato de inicialização do Monaco mudou.');
code = code.replace(monacoImport, original => `async()=>{await studioLoadMonacoLanguage();return (${original})();}`);
const languageChoices = '["auto","pt-BR","en"]';
const languageLabel = 'en:"English","pt-BR":"Português (Brasil)"';
const localeSelection = 'o.language!=="auto"?o.language==="pt-BR"?"pt-BR":"en":(i=e[0])!=null&&i.toLowerCase().startsWith("pt")?"pt-BR":"en"';
const translationLookup = 'let i=Sn[t[2]];if(!i)';
const translationFallback = 't[1]+D7(i)+t[3]}translate(e)';
const initialTranslation = 'this.translate(document.body)}t(e)';
const localeChange = 'set(e){this.locale=e,document.documentElement.lang=e,this.translate(document.body)}';
const welcomeOptions = 'C.append(new Option("Português (Brasil)","pt-BR"),new Option("English","en")),C.value=(r==null?void 0:r())==="pt-BR"?"pt-BR":"en"';
const welcomeLocale = '(r?r()==="pt-BR":(navigator.language||"").startsWith("pt"))?pA:hA';
const welcomeChange = 'l=C.value==="pt-BR"?pA:hA';
const lessonLocale = 'const t=e==="pt-BR"?0:1;return{title:o.title[t]';
const learningWords = 'get text(){return jS[this.locale]||jS.en}';
for (const anchor of [languageChoices, languageLabel, localeSelection, translationLookup, translationFallback, initialTranslation, localeChange, welcomeOptions, welcomeLocale, welcomeChange, lessonLocale, learningWords]) {
  if (!code.includes(anchor)) throw Error('Contrato de idioma da interface mudou.');
}
const localeImports = interfaceLocales.map(locale => `${JSON.stringify(locale)}:()=>import("../i18n/${locale}.js")`).join(',');
code = `import {catalogueText,localeForLanguage} from "../i18n/runtime.js";
const studioLocaleLabels=${JSON.stringify(localeLabels)};
const studioInterfaceCatalogues={};
const studioLocaleLoaders={${localeImports}};
const studioMonacoLanguages={${monacoLocales.map(locale => `${JSON.stringify(locale)}:()=>import("../i18n/monaco-${locale}.js")`).join(',')}};
async function studioLoadMonacoLanguage(){
  const locale=document.documentElement.lang;
  if(studioMonacoLanguages[locale]){
    try{await studioMonacoLanguages[locale]();}catch(error){console.warn("Monaco catalogue unavailable",locale,error);}
  }
}
function studioLoadLocale(instance){
  const locale=instance.locale;
  if(!studioLocaleLoaders[locale]||studioInterfaceCatalogues[locale])return;
  studioLocaleLoaders[locale]().then(({default:catalogue})=>{
    studioInterfaceCatalogues[locale]=catalogue;
    if(instance.locale===locale)instance.translate(document.body);
  }).catch(error=>console.warn("Interface catalogue unavailable",locale,error));
}
` + code
  .replaceAll(languageChoices, JSON.stringify(['auto', ...Object.keys(localeLabels)]))
  .replace(languageLabel, '...studioLocaleLabels')
  .replace(localeSelection, 'localeForLanguage(o.language,e,studioLocaleLabels)')
  .replace(welcomeOptions, 'C.append(...Object.entries(studioLocaleLabels).map(([id,label])=>new Option(label,id))),C.value=r?.()??"en"')
  .replace(welcomeLocale, '(r?.()??navigator.language)==="en"?hA:pA')
  .replace(welcomeChange, 'l=C.value==="en"?hA:pA')
  .replace(lessonLocale, 'const t=e==="en"?1:0;return{title:o.title[t]')
  .replace(learningWords, 'get text(){return jS[this.locale]||jS["pt-BR"]}')
  .replace(initialTranslation, 'this.translate(document.body),studioLoadLocale(this)}t(e)')
  .replace(localeChange, 'set(e){this.locale=e,document.documentElement.lang=e,this.translate(document.body),studioLoadLocale(this)}')
  .replace(translationLookup, 'const translated=catalogueText(studioInterfaceCatalogues[this.locale],t[2],this.locale!=="en");if(translated!==null)return t[1]+translated+t[3];let i=Sn[t[2]];if(!i)')
  .replace(translationFallback, 't[1]+(D7(i)===t[2]?(catalogueText(studioInterfaceCatalogues[this.locale],t[2])??t[2]):D7(i))+t[3]}translate(e)');
const startupSourcesStart='var e,t;z("status").textContent="Carregando base vanilla e caminhos salvos…"';
const startupSourcesEnd='va(),zr(),mt(),gr.ready=!0,';
const openSourceNotice='function BY(o){const e=L.sources.get(o.id||o.root);';
for (const anchor of [startupSourcesStart, startupSourcesEnd, openSourceNotice]) {
  if (code.split(anchor).length !== 2) throw Error('Contrato da restauração dos recursos mudou.');
}
code=code.replace(startupSourcesStart,startupSourcesStart.replace('var e,t;','var e,t;const defaults=await rw(async()=>{'))
  .replace(startupSourcesEnd,'va(),zr(),mt();return o});const o=defaults;gr.ready=!0,')
  .replace(openSourceNotice,openSourceNotice.replace('o.root);','o.root)??o;'));
const archiveCopyNotice='??"Pack importado como cópia de trabalho: Salvar grava nela e o arquivo original não muda. Para gerar o pack, use Exportar pack como ZIP / MCPACK em Recursos."';
const platformArchiveCopyNotice='??window.studio.archiveCopyNotice?.()'+archiveCopyNotice;
if (!code.includes(platformArchiveCopyNotice)) {
  if (code.split(archiveCopyNotice).length !== 2) throw Error('Contrato do aviso de importação de pack mudou.');
  code=code.replace(archiveCopyNotice,platformArchiveCopyNotice);
}
const learningConstructor='this.exerciseObserver.observe(document.getElementById("inspector"),{subtree:!0,childList:!0})}get locale';
const learningConstructorFixed='this.exerciseObserver.observe(document.getElementById("inspector"),{subtree:!0,childList:!0}),document.addEventListener("studio-learning-stop",()=>this.stop())}stop(){this.leaveTraining(),this.cleanTour(),this.current=null,this.dialog.open&&this.dialog.close()}get locale';
if(code.split(learningConstructor).length!==2)throw Error('Contrato da Central de Aprendizado mudou; não foi possível garantir encerramento do tutorial.');
code=code.replace(learningConstructor,learningConstructorFixed);
const homeOpen='async open(){const e=++this.generation;';
if(code.split(homeOpen).length!==2)throw Error('Contrato de abertura da Home mudou; não foi possível encerrar o tutorial.');
code=code.replace(homeOpen,'async open(){document.dispatchEvent(new Event("studio-learning-stop"));const e=++this.generation;');
const inventoryListStart='const d=i("select");d.size=8,d.setAttribute("aria-label","Itens da categoria");const u=i("select");';
const inventoryListWithEmptyState='const d=i("select");d.size=8,d.setAttribute("aria-label","Itens da categoria");const __inventoryEnglish=/^en(?:-|_|$)/i.test(document.documentElement.lang||""),__inventoryEmpty=i("p",__inventoryEnglish?"No test items in this category. Add an item above or fill it with samples to simulate states. Test items are only used for simulation.":"Esta categoria ainda está vazia. Adicione um item acima ou preencha com amostras para simular os estados. Os itens de teste são apenas para simulação.");__inventoryEmpty.className="inventory-workbench-empty",__inventoryEmpty.setAttribute("role","status");const __inventoryListHost=i("div");__inventoryListHost.className="inventory-workbench-list",__inventoryListHost.append(d,__inventoryEmpty);const u=i("select");';
const replaceInventoryContract=(before,after,label)=>{if(code.split(before).length!==2)throw Error('Contrato do Inventário de teste mudou: '+label);code=code.replace(before,after)};
replaceInventoryContract(inventoryListStart,inventoryListWithEmptyState,'estado vazio');
replaceInventoryContract('const p=()=>d.replaceChildren(...(t.rows[t.category]||[]).map((h,f)=>new Option(f+" · "+(h.label||h.id)+" · "+h.id,String(f))));','const p=()=>{const __inventoryRows=t.rows[t.category]||[];d.replaceChildren(...__inventoryRows.map((h,f)=>new Option(f+" · "+(h.label||h.id)+" · "+h.id,String(f))));d.hidden=!__inventoryRows.length,__inventoryEmpty.hidden=__inventoryRows.length>0,__inventoryListHost.classList.toggle("is-empty",__inventoryRows.length===0)};','alternância da lista');
replaceInventoryContract(',d,n("Remover da categoria",',',__inventoryListHost,n("Remover da categoria",','painel de itens');
const vanillaDisplay=String.raw`const pretty=v=>{const path=String(v.relative||v.name||v.path||"").replaceAll("\\","/").replace(/^(?:library-[0-9a-f-]{36}\/)+(?=ui\/)/i,""),stem=(path.split("/").at(-1)||"").replace(/\.(?:jsonc?|json5?)$/i,"").replace(/_screen$/i,""),key=stem.toLowerCase(),english=/^en(?:_|-)/i.test(this.host.locale?.()||"pt_BR"),names={inventory:["Inventário","Inventory"],chest:["Baú","Chest"],small_chest:["Baú pequeno","Small Chest"],large_chest:["Baú grande","Large Chest"],crafting:["Fabricação","Crafting"],furnace:["Fornalha","Furnace"],blast_furnace:["Alto-forno","Blast Furnace"],smoker:["Defumador","Smoker"],brewing_stand:["Suporte de poções","Brewing Stand"],stonecutter:["Cortador de pedra","Stonecutter"],smithing_table:["Mesa de ferraria","Smithing Table"],anvil:["Bigorna","Anvil"],loom:["Tear","Loom"],hud:["HUD","HUD"],pause:["Pausa","Pause"],settings:["Configurações","Settings"],start:["Tela inicial","Start"],trade:["Comércio","Trading"],trade_2:["Comércio","Trading"]},title=names[key]?.[english?1:0]||stem.replace(/[_-]+/g," ").replace(/\s+/g," ").trim().replace(/(^|\s)\p{L}/gu,c=>c.toLocaleUpperCase()),raw=v.libraryLabel||v.library||"Biblioteca Vanilla",source=/^library-[0-9a-f-]{36}$/i.test(String(raw))?"Biblioteca Vanilla":String(raw);return{title:title||"UI sem nome",path:path||v.relative||"UI sem nome",source}}`;
const replaceVanillaContract=(before,after,label)=>{if(code.split(before).length!==2)throw Error('Contrato da lista de UIs vanilla mudou: '+label);code=code.replace(before,after)};
replaceVanillaContract('let s=0;const l=()=>{const f=i.value.toLocaleLowerCase(),g=e.filter(v=>(v.relative+" "+v.library).toLocaleLowerCase().includes(f));',
  'let s=0;'+vanillaDisplay+';const l=()=>{const f=i.value.toLocaleLowerCase(),g=e.filter(v=>{const d=pretty(v);return(d.title+" "+d.path+" "+d.source).toLocaleLowerCase().includes(f)});','filtro de telas');
replaceVanillaContract('for(const v of g.slice(s*60,(s+1)*60)){const b=this.button(v.relative,"file",async()=>',
  'for(const v of g.slice(s*60,(s+1)*60)){const prettyData=pretty(v);const b=this.button(prettyData.title,"file",async()=>','rótulo da tela');
replaceVanillaContract('b.title=v.path;const y=ft("small",v.library);',
  'b.title=prettyData.path+"\\n"+prettyData.source+"\\n"+v.path;const y=ft("small",prettyData.path+" · "+prettyData.source);','origem visível');
replaceVanillaContract('g.length+" arquivos · fontes dos Samples · referências protegidas"',
  'g.length+" telas vanilla · nomes legíveis · referências protegidas"','contador da lista');
// Show every open tab in the Changes activity; the old empty state claimed no
// files were open whenever none of them was dirty.
const openFilesStart='function jY(){',openFilesEnd='document.addEventListener("studio-activity"';
const openFilesStartAt=code.indexOf(openFilesStart),openFilesEndAt=code.indexOf(openFilesEnd,openFilesStartAt);
if(openFilesStartAt<0||openFilesEndAt<0||code.indexOf(openFilesStart,openFilesStartAt+1)>=0)throw Error('Contrato do painel Arquivos abertos e alterações mudou.');
const oldOpenFiles=code.slice(openFilesStartAt,openFilesEndAt);
if(!oldOpenFiles.endsWith('}')||!oldOpenFiles.includes('Nenhum arquivo aberto tem alterações pendentes.')||oldOpenFiles.length>2000)throw Error('Implementação do painel de alterações mudou; pacote interrompido.');
const newOpenFiles=`function jY(){const o=le.map(n=>({document:n})),e=document.createElement("dialog");e.className="symbol-browser",e.setAttribute("aria-label","Arquivos abertos e alterações");const t=document.createElement("h2");t.textContent="Arquivos abertos e alterações";const i=document.createElement("p"),r=o.filter(n=>n.document.dirty).length;i.textContent=o.length+" abas abertas · "+r+" com alterações não salvas.";const a=document.createElement("h3");a.textContent="Abas abertas",e.append(t,i,a);if(!o.length){const n=document.createElement("p");n.textContent="Nenhum arquivo aberto.",e.append(n)}for(const n of o){const r=n.document.dirty?"Alterações não salvas":"Salvo";e.append(W((n.document.name||"Sem nome")+" · "+r+" · Abrir",()=>{e.close(),e.remove(),Fn(()=>_m(le.indexOf(n.document)))}))}e.append(W("Fechar",()=>{e.close(),e.remove()})),document.body.append(e),e.showModal()}`;
code=code.replace(oldOpenFiles,newOpenFiles);
const homeActions='this.button("Action Form por título","button",()=>this.action("new-action-form")),this.button("Abrir arquivo"';
const homeImportButton='this.button("Importar do jogo","simulate",()=>document.getElementById("studio-form-capture")?.click()),this.button("Abrir arquivo"';
if(code.includes(homeActions)&&!code.includes('this.button("Importar do jogo","simulate"')){
 code=code.replace(homeActions,'this.button("Action Form por título","button",()=>this.action("new-action-form")),this.button("Importar do jogo","simulate",()=>document.getElementById("studio-form-capture")?.click()),this.button("Abrir arquivo"');
}
if(code.split(homeImportButton).length!==2)throw Error('Contrato do botão Importar do jogo na tela Início mudou; pacote interrompido.');
const homeImportAction=homeImportButton.slice(0,-',this.button("Abrir arquivo"'.length);
code=code.replace(homeImportButton,'...(window.studio.liveUiImportEnabled?['+homeImportAction+']:[]),this.button("Abrir arquivo"');
// Check for a newer official library in the background when its manager opens.
// Never auto-replace imported packs, development-main snapshots, or an active job.
const vanillaDialogOpen='try{const oe=await ce();!h&&((gt=oe.state)!=null&&gt.phase)&&!["idle","completed","failed","cancelled"].includes(oe.state.phase)&&(_(!0),pt(),await ct())';
const vanillaDialogWithUpdate=`try{
 const oe=await ce(),phase=oe.state?.phase;
 const completedId=phase==="completed"&&(oe.state.id||oe.state.metadata?.id);
 if(completedId&&completedId===oe.active)this.completedVanillaJob=completedId;
 const pendingActivation=completedId&&completedId!==this.completedVanillaJob;
 const running=phase&&!["idle","completed","failed","cancelled"].includes(phase);
 if(!h&&(running||pendingActivation)){
  _(!0);pt();await ct();
 }`;
if(code.split(vanillaDialogOpen).length!==2)throw Error('Contrato de abertura da biblioteca vanilla mudou.');
code=code.replace(vanillaDialogOpen,vanillaDialogWithUpdate);
const vanillaChannelTools='F.append($,te),E.append(B,F,q);';
const vanillaChannelReplacement=`F.append($,te),E.append(B,F,q);
 const vanillaChannel=document.createElement("select"), vanillaChannelLabel=document.createElement("label");
 vanillaChannelLabel.textContent="Canal oficial ";
 vanillaChannel.append(new Option("Release (estável)","release"),new Option("Beta / Preview","preview"));
 vanillaChannel.value=localStorage.getItem("studio-vanilla-release-channel")==="preview"?"preview":"release";
 vanillaChannel.onchange=()=>{localStorage.setItem("studio-vanilla-release-channel",vanillaChannel.value);g.textContent="Canal selecionado: "+vanillaChannel.selectedOptions[0].textContent};
 vanillaChannelLabel.append(vanillaChannel);E.insertBefore(vanillaChannelLabel,F);
 if(window.studio.platform==="desktop"){
  const location=document.createElement("fieldset"), label=document.createElement("legend");
  const pathText=document.createElement("p"), notice=document.createElement("p");
  const controls=document.createElement("div"), choose=document.createElement("button"), reset=document.createElement("button");
  location.className="ore-vanilla-destination";label.textContent="Pasta das próximas instalações";
  pathText.setAttribute("role","status");notice.setAttribute("role","alert");
  choose.type=reset.type="button";choose.textContent="Escolher pasta";reset.textContent="Usar pasta padrão";
  async function updateDestination(action){
   choose.disabled=reset.disabled=true;notice.textContent="";
   try{
    const result=await window.studio.vanillaLibrary({action});
    if(result){pathText.textContent=result.path;reset.hidden=!result.custom;}
   }catch(error){notice.textContent=error.message;}
   finally{choose.disabled=reset.disabled=false;}
  }
  choose.onclick=()=>void updateDestination("choose-destination");
  reset.onclick=()=>void updateDestination("default-destination");
  controls.append(choose,reset);location.append(label,pathText,controls,notice);E.insertBefore(location,F);
  void updateDestination("destination");
 }
`;
if(code.split(vanillaChannelTools).length!==2)throw Error('Contrato dos controles da Biblioteca Vanilla mudou.');
code=code.replace(vanillaChannelTools,vanillaChannelReplacement)
 .replace('()=>ve({action:"install-official"}),{desktopOnly:!0,job:!0}', '()=>ve({action:"install-official",channel:vanillaChannel.value}),{desktopOnly:!0,job:!0}')
 .replace('window.studio.vanillaLibrary({action:"check-updates"});h||', 'window.studio.vanillaLibrary({action:"check-updates",channel:vanillaChannel.value,refresh:true});h||');
const vanillaReady='gr.ready=!0,o.vanillaMissing';
if(code.split(vanillaReady).length!==2)throw Error('Contrato de inicialização da Biblioteca Vanilla mudou.');
code=code.replace(vanillaReady,`gr.ready=!0,window.studio.testMode||window.studio.checkVanillaOnStartup?.(source=>aa.host.activate(source),Ce,root=>{
 const normalize=value=>value.replace(/[\\\\/]+/g,"/").toLowerCase();
 const parent=normalize(root)+"/";
 return le.some(tab=>typeof tab.path==="string"&&normalize(tab.path).startsWith(parent));
}),o.vanillaMissing`);
const vanillaDialogCompletion='d=oe.id,clearInterval(c),await ae(oe.id),h||';
const vanillaDialogResume='clearInterval(c),await (async()=>{const id=oe.id||oe.metadata?.id,previous=await window.studio.vanillaLibrary({action:"active-metadata"}).catch(()=>null);await ae(id);window.studio.retireVanillaAfterUpdate?.(previous,id)})(),d=oe.id||oe.metadata?.id,this.completedVanillaJob=d,h||';
if(code.split(vanillaDialogCompletion).length!==2)throw Error('Contrato de ativação da biblioteca vanilla mudou.');
code=code.replace(vanillaDialogCompletion,vanillaDialogResume);
// The Rust vanilla-library panel must display repaired file counts safely and expose UI textures.
const vanillaStats='for(const[me,Ie]of[["UIs",ne.ui],["Texturas",ne.textures],["MiB",(ne.bytes/1048576).toFixed(1)]]){const Ne=t("span"),Ot=t("strong",String(Ie??0));';
const repairedVanillaStats='for(const[me,Ie]of[["UIs",ne.ui],["Texturas",ne.textures],["Texturas UI",ne.uiTextures],["MiB",ne.bytes!=null&&Number.isFinite(Number(ne.bytes))?(Number(ne.bytes)/1048576).toFixed(1):"—"]]){const Ne=t("span"),Ot=t("strong",String(Ie??"—"));';
if(code.split(vanillaStats).length!==2)throw Error('Contrato dos indicadores da biblioteca vanilla mudou.');
code=code.replace(vanillaStats,repairedVanillaStats);
// Keep texture actions reachable while the texture browser's contents scroll.
const textureActions='n.append(s,l,Me,r("label","Caminho manual / referência JSON"),g,v,pt,f,Object.assign(a("Aplicar textura",async()=>{var U,ne;await((ne=(U=this.host).materialize)==null?void 0:ne.call(U,g.value)),await t(g.value,w.checked),this.remember(g.value),oe()}),{disabled:!t}),a("Cancelar",oe)),document.body.append(n)';
const textureActionsPinned='(()=>{const actions=r("footer");actions.className="texture-browser-actions",actions.append(Object.assign(a("Aplicar textura",async()=>{var U,ne;await((ne=(U=this.host).materialize)==null?void 0:ne.call(U,g.value)),await t(g.value,w.checked),this.remember(g.value),oe()}),{disabled:!t}),a("Cancelar",oe)),n.append(s,l,Me,r("label","Caminho manual / referência JSON"),g,v,pt,f,actions)})(),document.body.append(n)';
if(code.split(textureActions).length!==2)throw Error('Texture browser action footer contract changed; refusing to ship unpinned actions.');
code=code.replace(textureActions,textureActionsPinned);
// Enlarge the texture replacement canvas and give the edit pencil a compact hit target.
const textureComparison="const N=r(\"div\");N.className=\"texture-comparison\";const M=r(\"label\",\"Atual\"),B=r(\"label\",\"Substituta\");M.append(b),B.append(y),N.append(M,B);";
const textureComparisonCanvas="const N=r(\"div\");N.className=\"texture-comparison\";const M=r(\"label\",\"Atual\"),B=r(\"label\",\"Canvas da textura\");y.setAttribute(\"role\",\"img\"),y.setAttribute(\"aria-label\",\"Canvas da textura selecionada\"),y.title=\"Prévia ampliada da textura selecionada\";M.append(b),B.append(y),N.append(M,B);";
if(code.split(textureComparison).length!==2)throw Error("Texture comparison contract changed; refusing to ship an inaccessible preview.");
code=code.replace(textureComparison,textureComparisonCanvas);
const textureCanvasScale="128/Math.max(U.naturalWidth,U.naturalHeight)*Number(P.value)";
if(code.split(textureCanvasScale).length!==2)throw Error("Texture canvas scale contract changed; refusing to ship a tiny preview.");
code=code.replace(textureCanvasScale,"256/Math.max(U.naturalWidth,U.naturalHeight)*Number(P.value)");
const textureCanvasStyle='y.style.width=y.width+"px";';
if(code.split(textureCanvasStyle).length!==2)throw Error("Texture canvas style contract changed; refusing to ship a cropped or non-scrollable preview.");
code=code.replace(textureCanvasStyle,'y.style.width=y.width+"px",y.style.maxWidth=Number(P.value)>1?"none":"100%",y.style.touchAction="auto";');
// Bedrock stretches inventory cell backgrounds over item_cell; recipe-book
// cells sharing that template remain at their own declared/intrinsic size.
function fillNativeCellBackground(source,label){
 const match=source.match(/if\((\w+)\.value\.type==="image"&&!\1\.kids\.length\)return[^;]+;/);
 if(!match||source.split(match[0]).length!==2)throw Error('Contrato de imagem padrão mudou em '+label+'.');
 const variable=match[1],axis=variable==='h'?'f':'u',fallback=variable==='h'?'g':'m';
 const fixed=`if(${variable}.value.type==="image"&&!${variable}.kids.length){for(let p=${variable}.parent;p;p=p.parent)if(p.name?.split("@")[0]==="$background_image_control_name"){for(let q=p.parent;q;q=q.parent)if(q.name?.split("@")[0]==="item_cell")return q[${axis}?"h":"w"]||${fallback};break}return ${match[0].slice(match[0].indexOf('return')+6,-1)}}`;
 return source.replace(match[0],fixed);
}
code=fillNativeCellBackground(code,'prévia principal');
const original='this.undoStack=[],this.redoStack=[],this.historyBytes=0,this.update()';
const updated='this.undoStack=(window.studio.seedHistory?.(t,e)||[]).map((s,i,h)=>A5(s,h[i+1]??e)),this.redoStack=[],this.historyBytes=this.undoStack.reduce((sum,p)=>sum+ll(p),0),this.update()';
if(code.split(original).length!==2)throw Error('O contrato do histórico da interface mudou; adaptação automática interrompida.');
code=code.replace(original,updated);
const patches=[
 ['t.setAttribute("d",Ei[o]||Ei.settings),e.append(t),e}',
  't.setAttribute("d",Ei[o]||Ei.settings),e.append(t),appendOreIcon(e,o),e}'],
 ['t.append(i,n,r,a),this.root.append(e,t)',
  't.append(i,Object.assign(ft("div"),{className:"studio-home-shortcuts"}),a),t.children[1].append(n,r),this.root.append(e,t)'],
 ['this.button("Abrir ZIP / MCPACK / MCADDON","open",()=>this.action("archive"))',
  'Object.assign(this.button("Abrir ZIP / MCPACK / MCADDON","open",()=>this.action("archive")),{className:"studio-home-action-wide"})'],
 ['this.button("UIs vanilla","grid",()=>this.openVanilla())',
  'Object.assign(this.button("UIs vanilla","grid",()=>this.openVanilla()),{className:"studio-home-action-wide"})'],
 ['i.append(e),!(!r||r!==a&&Sn[r]!==a&&Sn[a]!==r)&&(e.classList.add("studio-menu-promoted"),e.open=!0,e.addEventListener("toggle",()=>{e.open||(e.open=!0)}))',
  'i.append(e),!(!r||r!==a&&Sn[r]!==a&&Sn[a]!==r)&&(e.classList.add("studio-menu-promoted"),e.open=!1)'],
 ['const k=this.missingTile||document.createElement("canvas");if(!this.missingTile){k.width=k.height=8;const S=k.getContext("2d");S.fillStyle="#050505",S.fillRect(0,0,8,8),S.fillStyle="#e000e0",S.fillRect(0,0,4,4),S.fillRect(4,4,4,4),this.missingTile=k}f.fillStyle=f.createPattern(k,"repeat"),f.translate(y.x,y.y),f.fillRect(0,0,y.w,y.h)',
  'f.fillStyle="#343942",f.fillRect(y.x,y.y,y.w,y.h),f.strokeStyle="#d16bc4",f.lineWidth=Math.max(1/r,.65),f.strokeRect(y.x,y.y,y.w,y.h),y.w>=14&&y.h>=14&&(f.fillStyle="#e39bdc",f.font=Math.min(12,Math.max(8,y.h*.55))+"px sans-serif",f.textAlign="center",f.textBaseline="middle",f.fillText("?",y.x+y.w/2,y.y+y.h/2))'],
 ['structureGuides:!0,layerInvertX:!0','structureGuides:!1,layerInvertX:!0'],
 ['if(await KA(),(await o(i))===false&&fileName)return;if(await jf(),!j().data)return;await document.fonts.ready,await sC();let d=0;','if(await KA(),((await o(i))===false&&fileName)||!j().data)return;const w=jf();try{await document.fonts.ready,await sC()}finally{await w}let d=0;'],
 ['for(let f=0;f<h.length;f+=8)i.textContent="Preparando texturas: "+Math.min(f+8,h.length)+" / "+h.length,n.max=h.length,n.value=f,await Promise.all(h.slice(f,f+8).map(g=>L.load(g))),d+=Math.min(8,h.length-f),await KA();','for(let f=0;f<h.length;f+=16)i.textContent="Preparando texturas: "+Math.min(f+16,h.length)+" / "+h.length,n.max=h.length,n.value=f,await Promise.all(h.slice(f,f+16).map(g=>L.load(g))),d+=Math.min(16,h.length-f),await KA();'],
 ['class pH{constructor(e){this.host=e}open(){','class pH{constructor(e){this.host=e}open(o={}){'],
 ['document.body.append(e),i.onchange=()=>{n.parentElement.hidden','document.body.append(e),i.value=o.format==="gif"?"gif":"png",i.onchange=()=>{n.parentElement.hidden'],
 ['()=>vj.open());ig.id="export-render"','()=>vj.open({format:fe.enabled||Q?.active?"gif":"png"}));ig.id="export-render"'],
 ['this.documents=[],this.languages=new Map,this.locale="pt_BR"','this.documents=[],this.languages=createLanguageCatalog(UR),this.locale="pt_BR"'],
 ['this.languages.set(v,{...this.languages.get(v),...UR(f.text)})','this.languages.addLayer(v,f.text)'],
 [String.raw`/^data:image\/webp;base64,/.test(s.thumbnail||"")`,String.raw`/^data:image\/(?:png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(s.thumbnail||"")`],
 ['(S.length>1?y.y+w.lineHeight*(O+.5):y.y+y.h/2)+mR(f,w.font)',
  'y.y+w.lineHeight*(O+.5)+mR(f,w.font)'],
 ['o.text_alignment:l0[o.anchor_to]??l0[o.anchor_from]??"left"','o.text_alignment:"left"'],
 // Dynamic game faces replace fallback faces after the first preview has drawn.
 // Invalidate all text metrics on installation, including the startup path.
 ['catch{}}remember(e){','catch{}vE()}remember(e){'],
 // Send the same selected face to the worker as the main canvas. Registering
 // both the CSS fallback and installed face concurrently races their order.
 ['return e.push(..._G()),e}async layout(e){','return e.push(..._G()),[...new Map(e.map(face=>[face.family,face])).values()]}async layout(e){'],
 ['for(let l=0;l<r.length;l+=400)a.push(...await window.studio.index(r.slice(l,l+400).map(c=>c.path)));',
  'for(let l=0;l<r.length;l+=400){const studioStatus=document.getElementById("status"),studioIndexing=studioStatus?.textContent.startsWith("Indexando recursos:");if(studioIndexing)studioStatus.textContent="Indexando recursos: "+e.label+" · "+l+" / "+r.length+" arquivos";a.push(...await window.studio.index(r.slice(l,l+400).map(c=>c.path)));if(studioIndexing)studioStatus.textContent="Indexando recursos: "+e.label+" · "+Math.min(l+400,r.length)+" / "+r.length+" arquivos";}'],
 ['document.querySelector(".commands").append(OI);const MI=W("Exportar pack como ZIP / MCPACK"',
  'document.querySelector(".commands").append(OI);const studioUiZip=W("Exportar somente a UI como ZIP / MCPACK",kI(async()=>{const plan=await SI(()=>sL(j(),ie,L,CI())),request=plan&&await AI(plan,NI(plan.warnings,[],plan.files));if(!request)return;const saved=await window.studio.exportZip(request);saved&&Ce("UI exportada: "+saved)}));studioUiZip.id="export-ui-zip";document.querySelector(".commands").append(studioUiZip);const studioUiZipResources=W("Exportar somente a UI e dependências",()=>studioUiZip.click());studioUiZipResources.id="export-ui-zip-resources";z("export-zip").before(studioUiZipResources);z("export-zip").textContent="Exportar pack completo como ZIP / MCPACK";const MI=W("Exportar pack completo como ZIP / MCPACK"'],
 ['for(const f of[...h.texts,...h.itemTexts||[]]){const g=Gs(f);','for(const f of[...h.texts,...h.itemTexts||[]]){if(/\\.lang$/i.test(f.path))continue;const g=Gs(f);'],
 ['if(d.has(f.path))continue;const g=Gs(f);','if(d.has(f.path)||/\\.lang$/i.test(f.path))continue;const g=Gs(f);'],
 ['return{document:o,patches:ro(o,e,t,{shared:a}),scope:"instance"}','return{document:o,patches:(i==="instance"?window.studio.planInheritedProperties?.(o,e,t):null)??ro(o,e,t,{shared:a}),scope:"instance"}'],
 ['for(const I of M){const T="#"+_.source_control_name','for(const I of M){I==="#toggle_state"&&(B[I]=String(_.source_control_name).endsWith("_button_toggle")?_.source_control_name===(t.topic||"movingAround")+"_button_toggle":!1,P=!0);const T="#"+_.source_control_name'],
 ['Object.assign(I,(dk=a.interactions)==null?void 0:dk.bindings,a.overrides)','Object.assign(I,Object.fromEntries(Object.entries(a.interactions?.bindings||{}).filter(([key])=>key!=="#toggle_state")),a.overrides)'],
 ['(window.studio.testMode||window.STUDIO_TEST===!0)&&(window.studioTest=gr);','gr.commandIcon=Be;window.studio.installIngameDrag?.(gr);installWorkspacePalettes(gr.settings);installOreEditorLayout(gr);window.studio.installSettingsNavigation?.(gr);window.studio.installFormCapture?.(gr);(window.studio.testMode||window.STUDIO_TEST===!0)&&(window.studioTest=gr);'],
 ['V=o,sY(o),A_(o,ie,fe);','window.studio.restoreIngameOffsets?.(o),V=o,sY(o),A_(o,ie,fe),window.studio.applyIngameOffsets?.(o);'],
 ['function s_(){var o;fn(),','function s_(){var o;window.studio.resetIngameDrag?.();fn(),'],
];
for(const [before,after]of patches){if(code.split(before).length!==2)throw Error('Contrato da interface mudou: '+before);code=code.replace(before,after);}
// Keep the Rust-shipped Monaco diagnostics in sync for concrete containers
// missing `type`; inherited `name@template` controls remain valid.
const controlTypePrefix='for(const r of Br(o.data)){const a=r.value;if(a.anim_type!==void 0)';
const controlTypeCheck='for(const r of Br(o.data)){const a=r.value;if(Array.isArray(a.controls)&&typeof a.type!=="string"&&!r.name.includes("@")){const p=o.offset(r.path),m=o.text.slice(0,p).split(`\\n`);i.push({code:"structure.control-type-missing",severity:"error",category:"structure",message:"Controle com controls sem propriedade type. O Minecraft pode ignorar esta defini\\u00e7\\u00e3o ou n\\u00e3o montar seus filhos.",recommendation:"Defina type (por exemplo panel, stack_panel ou grid) ou herde explicitamente de um controle com @. A pr\\u00e9via preserva o JSON e n\\u00e3o inventa o tipo.",path:r.path,offset:p,line:m.length,column:m.at(-1).length+1,fixes:[]})}if(a.anim_type!==void 0)';
if(code.split(controlTypePrefix).length!==2)throw Error('Contrato do diagn\\u00f3stico de controles mudou.');
code=code.replace(controlTypePrefix,controlTypeCheck);
// Use the same word-boundary/grapheme wrapping for the main canvas and worker-built scene.
const textStart=code.indexOf('function C_(o,e){'),textEnd=code.indexOf('function uR(',textStart);
if(textStart<0||textEnd<textStart)throw Error('Contrato do layout de texto mudou.');
const wrappedText=`function C_(o,e){const t=ru(o),i=o.hide_hyphen===!0?"":"-",n=JSON.stringify([t.font,e,o.text,i,o.text_wrapping]);if(Ba.has(n))return Ba.get(n);const r=[[]],wrap=o.text_wrapping!==!1&&e>0;let a=0,softBreak=!1;const newline=(soft=!1)=>{r.push([]),a=0,softBreak=soft},append=c=>{c.text&&(r.at(-1).push(c),a+=c.width)},trim=()=>{const line=r.at(-1);while(line.length){const c=line.at(-1),m=c.text.match(/\\s+$/);if(!m)break;const suffix=m[0],kept=c.text.slice(0,-suffix.length),old=c.width,newWidth=kept?Xr(kept,c.font):0;a-=old-newWidth,kept?line[line.length-1]={...c,text:kept,width:newWidth}:line.pop()}},tokens=[];for(const c of dR(o.text)){const font=(c.italic?"italic ":"")+(c.bold&&!o.bold?"bold ":"")+t.font;for(const text of c.text.match(/\\n|[^\\S\\n]+|[^\\s]+/g)||[]){if(text==="\\n"){tokens.push({kind:"newline"});continue}const item={...c,text,font,width:Xr(text,font)},kind=/^\\s+$/.test(text)?"space":"word",prior=tokens.at(-1);kind==="word"&&prior?.kind==="word"?prior.chunks.push(item):tokens.push(kind==="word"?{kind,chunks:[item]}:{kind,item})}}for(const token of tokens){if(token.kind==="newline"){newline();continue}if(token.kind==="space"){!(wrap&&softBreak&&!a)&&append(token.item);continue}const word=token.chunks,total=word.reduce((sum,c)=>sum+c.width,0);if(wrap&&a&&a+total>e&&(trim(),newline(!0)),!wrap||total<=e){for(const c of word)append(c);softBreak=!1;continue}const units=word.flatMap(c=>Array.from(c.text).map(ch=>({...c,text:ch,width:Xr(ch,c.font)})));let index=0;while(index<units.length){a&&a+units[index].width>e&&(trim(),newline(!0));const start=index;let part=0;while(index<units.length){const candidate=part+units[index].width,hyphenWidth=i?Xr(i,units[index].font):0;if(index>start&&a+candidate+hyphenWidth>e)break;if(index===start&&a+candidate>e&&a)break;part=candidate,index++}if(index===start){trim(),a&&newline(!0),part=units[index].width,index++}for(const c of units.slice(start,index))append(c);if(index<units.length&&i){const c=units[index-1];append({...c,text:i,width:Xr(i,c.font),hyphenated:!0})}index<units.length?newline(!0):softBreak=!1}}return Ba.size>=2e3&&Ba.delete(Ba.keys().next().value),Ba.set(n,r),r}`;
code=code.slice(0,textStart)+wrappedText+code.slice(textEnd);
// Keep the dependency graph cache identity-safe without allocating mapped arrays or serializing JSON per reference.
const layerDataPattern=/layers:([A-Za-z_$][\w$]*)\.map\(([^)]*)=>\2\.value\),candidates:\1\.map\(([^)]*)=>/g;
const layerMatch=code.match(layerDataPattern);
if(!layerMatch)throw Error('Dependency candidate identity contract changed.');
code=code.replace(layerDataPattern,(_,list,param)=>`layers:${list}.map(${param}=>${param}.value),layerData:${list}.map(${param}=>${param}.data),candidates:${list}.map(${param}=>`);

const dependencyValidStart=code.indexOf('valid(e,t){return e.references.every(');
const dependencyValidEnd=code.indexOf('}async prepare(',dependencyValidStart);
if(dependencyValidStart<0||dependencyValidEnd<dependencyValidStart)throw Error('Dependency validation contract changed.');
const dependencyValid=`valid(e,t){return e.references.every(i=>{const n=t.lookup(i.reference,i.context);if(n?.value!==i.target?.value||n?.data!==i.target?.data)return false;const key=i.reference.includes(".")?i.reference:i.context.namespace+"."+i.reference,candidates=t.layers?.get(key)||[];if(candidates.length!==i.candidates.length)return false;for(let index=0;index<candidates.length;index++)if(candidates[index].name!==i.candidates[index].name||candidates[index].value!==i.layers[index]||candidates[index].data!==i.layerData[index])return false;return true})}`;
code=code.slice(0,dependencyValidStart)+dependencyValid+code.slice(dependencyValidEnd+1);
const exportHost='window.studio.installIngameDrag?.(gr);';
if(code.split(exportHost).length!==2)throw Error('Contrato dos planos de exportação mudou.');
code=code.replace(exportHost,'gr.planUiExport=()=>sL(j(),ie,L,CI());'+exportHost);
code=code.replace(/0\.7\.\d+-beta\.\d+/g,version);
const languageFactory=fs.readFileSync(path.join(root,'rust-app/resource-languages.js'),'utf8').replace('export function createLanguageCatalog','function createLanguageCatalog');
code=languageFactory+'\n'+code;
try{acorn.parse(code,{ecmaVersion:'latest',sourceType:'module'});}catch(error){throw Error('Frontend distribuído gerou JavaScript inválido em '+error.loc?.line+':'+error.loc?.column+': '+error.message);}
if (code.split(imageImportHost).length !== 2) throw Error('Contrato do editor de texturas mudou.');
code = 'import {installImageImport} from "../image-import.js";\n' + code.replace(
  imageImportHost, imageImportHost + `gr.textureEditor.controlShortcut=shortcutAction;installImageImport(gr.textureEditor,${pixelDocumentType});
  document.addEventListener("studio-mobile-json-layout",()=>requestAnimationFrame(()=>{
    const monaco=gr.editor?.workspace?.editor;
    if(!monaco)return;
    monaco.layout();
    const cursor=monaco.getPosition();
    if(cursor)monaco.revealPositionInCenterIfOutsideViewport(cursor);
  }));`,
);
code = require('./patch-editor-controls.cjs').patchEditorControls(code);
code = require('./patch-texture-import.cjs').patchTextureImport(code);
fs.writeFileSync(bundleFile,code);
const worker=fs.readdirSync(assets).find(name=>/^preparation-worker-.*\.js$/.test(name));
if(!worker)throw Error('Worker de preparação da prévia não encontrado.');
const workerFile=path.join(assets,worker);
let workerCode=fillNativeCellBackground(fs.readFileSync(workerFile,'utf8'),'worker de prévia');
const gridPlacement='E={x:o.x+S[0]*(((B=o.autoCellSize)==null?void 0:B[0])||o.w/M),y:o.y+S[1]*(((z=o.autoCellSize)==null?void 0:z[1])||o.h/L)}}';
const anchoredGridPlacement='const cellW=((B=o.autoCellSize)==null?void 0:B[0])||o.w/M,cellH=((z=o.autoCellSize)==null?void 0:z[1])||o.h/L,from=C(I.value.anchor_from),to=C(I.value.anchor_to);E={x:o.x+S[0]*cellW+cellW*from[0]-I.w*to[0],y:o.y+S[1]*cellH+cellH*from[1]-I.h*to[1]}}';
if(workerCode.split(gridPlacement).length!==2)throw Error('Contrato de posicionamento do grid mudou no worker.');
workerCode=workerCode.replace(gridPlacement,anchoredGridPlacement);
fs.writeFileSync(workerFile,workerCode);
console.log('Frontend Rust preparado a partir de '+input.files+' entradas versionadas com SHA-256 verificado.');
