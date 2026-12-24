const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs/promises');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { chromium } = require('playwright');
const captureModule = { exports: {} };
const traceLines = [];
vm.runInNewContext(require('node:fs').readFileSync(path.join(__dirname, '../rust-app/form-capture.js'), 'utf8'),
  { module: captureModule, console: { warn: line => traceLines.push(line) } });
const { traceBedrockForm, traceBedrockUiSnapshot, worldImportBindings } = captureModule.exports;

const formSource = {
  resourcePackId: 'd77713dd-cadb-483a-acf8-2418a489ffe1', version: [1, 2, 0],
  file: 'ui/server_form.json', root: 'form_root',
};
const uiSource = {
  resourcePackId: formSource.resourcePackId, version: formSource.version,
  files: [{ file: 'ui/server_form.json', root: 'form_root' }],
};
const linkedForm = {
  kind: 'action', interfaceSource: formSource,
  calls: [['title', ['Título do formulário']], ['button', ['Continuar']]],
  runtimeBindings: { '#form_status': 'Pronto' },
};
const linkedUi = { interfaceSource: uiSource, runtimeBindings: {
  '#hud_actionbar_text': 'Action Bar ao vivo', '$addon_state': ['carregado', 2],
} };
const linkedImport = worldImportBindings('ui/server_form.json', linkedForm, linkedUi);
assert.equal(linkedImport.values['#hud_actionbar_text'], 'Action Bar ao vivo',
  'A importação do server_form deve incluir bindings da captura de UI da mesma origem.');
assert.equal(JSON.stringify(linkedImport.values.$addon_state), JSON.stringify(['carregado', 2]));
assert.equal(linkedImport.values['#title_text'], 'Título do formulário',
  'Os valores de título e controles do formulário capturado devem prevalecer.');
assert.equal(linkedImport.values['#form_buttons'][0]['#form_button_text'], 'Continuar');
const runtimeModal = { kind: 'modal', interfaceSource: formSource, calls: [], runtimeBindings: {
  '#title_text': 'Título runtime do formulário', '#submit_button_visible': false,
  '#custom_form_length': 1, '#custom_form': [{ '#custom_text': 'Campo do formulário' }],
} };
const runtimeModalImport = worldImportBindings('ui/server_form.json', runtimeModal, {
  interfaceSource: uiSource, runtimeBindings: {
    '#title_text': 'Título da captura UI', '#submit_button_visible': true,
    '#custom_form_length': 0, '#custom_form': [],
  },
});
assert.equal(runtimeModalImport.values['#title_text'], 'Título runtime do formulário');
assert.equal(runtimeModalImport.values['#submit_button_visible'], false);
assert.equal(runtimeModalImport.values['#custom_form_length'], 1);
assert.equal(runtimeModalImport.values['#custom_form'][0]['#custom_text'], 'Campo do formulário');
const unrelatedUi = { ...linkedUi, interfaceSource: { ...uiSource,
  files: [{ file: 'ui/inventory_screen.json', root: 'inventory_root' }] } };
const unrelatedImport = worldImportBindings('ui/server_form.json', linkedForm, unrelatedUi);
assert.equal(Object.hasOwn(unrelatedImport.values, '#hud_actionbar_text'), false,
  'Uma captura de arquivo/raiz diferente não pode contaminar o server_form.');
const wrongPackImport = worldImportBindings('ui/server_form.json', linkedForm, {
  ...linkedUi, interfaceSource: { ...uiSource, resourcePackId: 'different-pack' },
});
assert.equal(Object.hasOwn(wrongPackImport.values, '#hud_actionbar_text'), false,
  'Bindings de outro pack não podem contaminar o formulário.');
console.log('PASS bindings combinados apenas quando formulário e UI compartilham arquivo/raiz de origem.');

async function unusedPort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => listener.once('error', reject).listen(0, '127.0.0.1', resolve));
  const port = listener.address().port;
  await new Promise(resolve => listener.close(resolve));
  return port;
}

async function run() {
  const exe = process.argv[2];
  if (!exe) throw Error('Informe o caminho do EXE Rust empacotado.');
  const expectedVersion = JSON.parse(await fs.readFile(path.join(__dirname, '../rust-app/tauri.conf.json'), 'utf8')).version;
  const evidence = process.argv[3];
  const homeEvidence = process.argv[4];
  const gameCaptureEvidence = process.argv[5];
  const viewportEvidence = process.argv[6];
  const scratch = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-native-capture-'));
  const root = path.join(scratch, 'pack');
  const vanillaRoot = path.join(scratch, 'vanilla', 'resource_pack');
  const profile = path.join(scratch, 'profile');
  const appData = path.join(scratch, 'roaming');
  const localData = path.join(scratch, 'local');
  const logs = path.join(appData, 'Minecraft Bedrock', 'logs');
  await fs.mkdir(logs, { recursive: true });
  await fs.mkdir(path.join(root, 'ui'), { recursive: true });
  await fs.mkdir(path.join(vanillaRoot, 'ui'), { recursive: true });
  await fs.writeFile(path.join(vanillaRoot, 'ui', 'start_screen.json'), JSON.stringify({
    namespace: 'start_screen_fixture',
    main: {type:'screen',controls:[{title:{type:'label',text:'Layout loaded without visual capture',size:[220,20]}}]},
  }));
  await fs.mkdir(profile, { recursive: true });
  await fs.writeFile(path.join(profile, 'resource-sources.json'), JSON.stringify({ sources: [], vanillaPath: vanillaRoot }));
  const layout = path.join(root, 'ui', 'server_form.json');
  const scriptPath = path.join(root, 'scripts', 'static-form-fixture.js');
  const scriptText = `import { ActionFormData } from '@minecraft/server-ui';
function showMenu(player) {
  const form = new ActionFormData().title('Form Static Test').body('Body Static Test')
    .button('Button Alpha', 'textures/ui/book').button('Button Beta');
  return form.show(player);
}`;
  const original = JSON.stringify({ namespace: 'server_form', root: {
    type: 'label', text: '#title_text', size: [180, 22],
    bindings: [{ binding_name: '#title_text' }],
  } });
  await fs.writeFile(layout, original);
  await fs.mkdir(path.dirname(scriptPath), { recursive: true });
  await fs.writeFile(scriptPath, scriptText);
  await fs.writeFile(path.join(root, 'manifest.json'), JSON.stringify({
    format_version: 2, header: { name: 'Form capture fixture', version: [1, 0, 0], uuid: '00e28c75-6b5e-469c-9568-7eeaa084f8d8' },
    modules: [{ type: 'resources', version: [1, 0, 0], uuid: '81c2e725-2468-4697-8178-377e6625fb3f' }],
  }));
  const log = path.join(logs, 'ContentLog2099-01-01_12-00-00_1.txt');
  const payload = { kind: 'action', source: 'scripts/probe.js', capturedAt: Date.now(), calls: [
    ['title', ['Inventário de teste']],
    ['body', ['Escolha uma opção']],
    ['button', ['Itens', 'textures/ui/book']],
    ['button', ['Sair']],
  ] };
  await fs.writeFile(log, '[Scripting][warning]-unrelated probe entry\n');
  const port = await unusedPort();
  const app = spawn(exe, [layout], {
    windowsHide: true, stdio: 'ignore',
    env: { ...process.env, APPDATA: appData, LOCALAPPDATA: localData, BUI_RUST_TEST: '1', BUI_RUST_TEST_PORT: String(port),
      BUI_RUST_TEST_ROOT: root, BUI_RUST_DATA: profile },
  });
  let browser;
  try {
    let endpoint;
    for (let i = 0; i < 160 && !endpoint; i++) {
      if (app.exitCode !== null) throw Error('O EXE encerrou antes de abrir a janela.');
      try { endpoint = (await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl; }
      catch { await new Promise(resolve => setTimeout(resolve, 250)); }
    }
    assert.ok(endpoint, 'CDP do WebView2 indisponível');
    browser = await chromium.connectOverCDP(endpoint);
    const page = browser.contexts()[0].pages()[0];
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    assert.match(await page.locator('footer').innerText(), new RegExp(expectedVersion.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
      `O EXE empacotado deve exibir a versão configurada ${expectedVersion}.`);
    await page.waitForFunction(() => window.studioTest?.ready && window.studioTest.getDocument()?.path?.endsWith('server_form.json'));
    const capture = page.locator('#studio-form-capture');
    async function openCapture() {
      const menu = page.locator('#studio-menu-file > summary');
      if (await menu.count() && !await menu.evaluate(el => el.parentElement.open)) await menu.click();
      const group = page.locator('#studio-menu-file [data-menu-group="file-create-import"] > summary');
      if (await group.count() && !await group.evaluate(el => el.parentElement.open)) await group.click();
      await capture.click();
    }
    const dialog = page.locator('dialog[aria-label="Importar menu aberto do Minecraft"]');
    const fileMenu = page.locator('#studio-menu-file > summary');
    if (await fileMenu.count()) await fileMenu.click();
    const homeCommand = page.locator('#workspace-home-open');
    assert.equal(await homeCommand.count(), 1, 'O menu Arquivo deve oferecer acesso à tela Início.');
    await homeCommand.click();
    const home = page.locator('#workspace-home');
    await home.waitFor({ state: 'visible' });
    const homeImporter = page.getByRole('button', { name: 'Importar do jogo', exact: true });
    await homeImporter.waitFor({ state: 'visible' });
    if (homeEvidence) await page.locator('.studio-home-actions').first().screenshot({ path: homeEvidence });
    await page.evaluate(() => {
      window.__testMinecraftWindow = { windowId: 1, title: 'Minecraft Bedrock (fixture)', width: 960, height: 540 };
      const native = window.studio;
      window.__testNativeStudio = native;
      Object.defineProperty(window, 'studio', { configurable: true, writable: true, value: {
        ...native,
        minecraftWindowSizes: async () => [{ ...window.__testMinecraftWindow }],
        captureMinecraftWindow: async () => ({ dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=' }),
      } });
    });
    await page.evaluate(() => {
      window.__workingCapture = window.studio.captureMinecraftWindow;
      window.__captureAttempted = 0;
      window.studio.captureMinecraftWindow = async () => { window.__captureAttempted++; throw Error('Fixture: window capture unavailable'); };
      window.__nativeWorldLookup = window.studio.worldUiSource;
      window.studio.worldUiSource = async request => {
        if (request.action === 'list') await new Promise(resolve => { window.__releaseLocalDiscovery = resolve; });
        return window.__nativeWorldLookup(request);
      };
    });
    await homeImporter.click();
    await dialog.waitFor({ state: 'visible' });
    await page.waitForFunction(() => typeof window.__releaseLocalDiscovery === 'function');
    assert(await dialog.getByLabel('Menu aberto no jogo', { exact: true }).isDisabled(), 'Do not offer provisional screen choices during discovery.');
    assert(await dialog.getByLabel('Filtrar telas JSON UI', { exact: true }).isDisabled());
    assert(await dialog.getByRole('button', { name: 'Selecionar pasta do mundo', exact: true }).isDisabled());
    await page.evaluate(() => { window.studio.worldUiSource = window.__nativeWorldLookup; window.__releaseLocalDiscovery(); });
    await page.waitForFunction(() => document.querySelector(
      'dialog[aria-label="Importar menu aberto do Minecraft"] [aria-label="Menu aberto no jogo"] option[value="ui/start_screen.json"]'),
      null, { timeout: 10000 });
    assert(await dialog.getByLabel('Menu aberto no jogo', { exact: true }).isVisible(),
      'Local UI discovery must work even when visual capture fails.');
    assert.equal(await page.evaluate(() => window.__captureAttempted), 0, 'Importing should not request a screenshot before the comparison is opened.');
    await dialog.getByText('Tela atual do Minecraft', { exact: true }).click();
    await dialog.getByText('Fixture: window capture unavailable', { exact: true }).waitFor();
    assert(await dialog.getByLabel('Menu aberto no jogo', { exact: true }).isVisible(), 'Failed visual capture must not hide the local catalog.');
    await dialog.getByLabel('Menu aberto no jogo', { exact: true }).selectOption('ui/start_screen.json');
    await page.waitForFunction(() => [...document.querySelectorAll('dialog[open] button')]
      .some(button => button.textContent === 'Abrir arquivo selecionado' && !button.disabled));
    await dialog.getByLabel('Menu aberto no jogo', { exact: true }).selectOption('');
    assert(await dialog.getByRole('button', { name: 'Abrir arquivo selecionado', exact: true }).isDisabled());
    assert.equal(await dialog.getByLabel('Arquivo encontrado na pilha do mundo', { exact: true }).locator('option').count(), 0);
    await dialog.getByLabel('Filtrar telas JSON UI', { exact: true }).fill('nonexistent-ui');
    assert(await dialog.getByRole('button', { name: 'Abrir arquivo selecionado', exact: true }).isDisabled());
    await dialog.getByLabel('Filtrar telas JSON UI', { exact: true }).fill('start_screen');
    await dialog.getByLabel('Menu aberto no jogo', { exact: true }).selectOption('ui/start_screen.json');
    await page.waitForFunction(() => [...document.querySelectorAll('dialog[open] button')]
      .some(button => button.textContent === 'Abrir arquivo selecionado' && !button.disabled));
    await dialog.getByRole('button', { name: 'Abrir arquivo selecionado', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => window.studioTest.getDocument()?.path?.endsWith('start_screen.json'));
    assert.equal(await page.evaluate(() => window.studioTest.getDocument().data.namespace), 'start_screen_fixture');
    assert.equal(await page.evaluate(() => window.studioTest.getDocument().data.main.controls[0].title.text), 'Layout loaded without visual capture');
    await page.evaluate(() => { window.studio.captureMinecraftWindow = window.__workingCapture; });
    await page.evaluate(async file => { window.studioTest.addDocument(await window.studio.read(file)); }, layout);
    await homeCommand.evaluate(button => button.click());
    console.log('PASS catálogo e abertura de JSON UI editável sem captura de imagem.');
    await homeImporter.click();
    await dialog.waitFor({ state: 'visible' });
    try {
      await page.getByLabel('Menu aberto no jogo').waitFor({ state: 'visible', timeout: 10000 });
    } catch {
      const state = await dialog.evaluate(element => ({
        details: [...element.querySelectorAll('details')].map(item => ({ summary: item.querySelector('summary')?.textContent, open: item.open })),
        statuses: [...element.querySelectorAll('[role="status"]')].map(item => item.textContent),
        windows: element.querySelector('[aria-label="Janela do Minecraft"]')?.textContent,
        captureDisabled: element.querySelector('[aria-label="Capturar tela do Minecraft"]')?.disabled,
        screenshot: element.querySelector('img[alt="Captura da área útil da janela do Minecraft Bedrock"]')?.getAttribute('src'),
      }));
      throw Error('A captura não abriu a lista universal de telas JSON UI: ' + JSON.stringify(state));
    }
    await page.waitForFunction(() => {
      const dialog = document.querySelector('dialog[aria-label="Importar menu aberto do Minecraft"]');
      return dialog?.querySelector('[aria-label="Menu aberto no jogo"] option[value="ui/start_screen.json"]');
    });
    assert.equal(await dialog.getByLabel('Menu aberto no jogo').inputValue(), '');
    assert.equal(await dialog.getByRole('button', { name: 'Abrir arquivo selecionado' }).isEnabled(), false,
      'A captura não pode inventar qual arquivo está ativo no jogo.');
    assert.match((await dialog.locator('[aria-live="polite"]').allTextContents()).join('\n'), /telas da biblioteca vanilla local|arquivos JSON UI locais catalogados/);
    await dialog.getByLabel('Menu aberto no jogo').selectOption('ui/start_screen.json');
    await page.waitForFunction(() => document.querySelector('dialog[aria-label="Importar menu aberto do Minecraft"] [aria-label="Arquivo encontrado na pilha do mundo"] option[value*="start_screen.json"]'));
    assert.equal(await dialog.getByRole('button', { name: 'Abrir arquivo selecionado' }).isEnabled(), true);
    await dialog.getByText('Calibrar pela janela do Minecraft').click();
    await dialog.getByText('Tamanho personalizado do preview').click();
    const customViewport = dialog.getByRole('group', { name: 'Área redimensionável do preview' });
    assert.equal(await customViewport.evaluate(element => getComputedStyle(element).resize), 'both');
    const cssScale = Number(await customViewport.getAttribute('data-css-scale'));
    await customViewport.evaluate((element, scale) => {
      element.style.width = `${320 * scale}px`;
      element.style.height = `${180 * scale}px`;
    }, cssScale);
    try {
      await page.waitForFunction(() => window.studioTest.getScene().viewport.w === 320
        && window.studioTest.getScene().viewport.h === 180, undefined, { timeout: 5000 });
    } catch {
      const state = await page.evaluate(() => ({
        viewport: window.studioTest?.getScene?.().viewport,
        frame: (() => { const node = document.querySelector('[aria-label="Área redimensionável do preview"]'); return node && {
          width: node.getBoundingClientRect().width, height: node.getBoundingClientRect().height,
          cssScale: node.dataset.cssScale, inlineWidth: node.style.width, inlineHeight: node.style.height,
        }; })(),
        output: document.querySelector('[aria-label="Dimensões do preview personalizado"]')?.textContent,
        sync: document.querySelector('[aria-label="Sincronizar o preview com o tamanho da janela"]')?.checked,
      }));
      throw Error('O arraste não atualizou o preview customizado: ' + JSON.stringify(state));
    }
    assert.equal(await dialog.getByLabel('Sincronizar o preview com o tamanho da janela').isChecked(), false,
      'Ajustar o quadro manualmente deve pausar a sincronização automática.');
    await dialog.getByLabel('Sincronizar o preview com o tamanho da janela').check();
    await page.evaluate(() => { window.__testMinecraftWindow.width = 1200; window.__testMinecraftWindow.height = 675; });
    await page.waitForFunction(() => window.studioTest.getScene().viewport.w === 1200
      && window.studioTest.getScene().viewport.h === 675, undefined, { timeout: 5000 });
    await page.evaluate(() => { window.__testMinecraftWindow.width = 960; window.__testMinecraftWindow.height = 540; });
    await page.waitForFunction(() => window.studioTest.getScene().viewport.w === 960
      && window.studioTest.getScene().viewport.h === 540, undefined, { timeout: 5000 });
    await page.evaluate(()=>{
      window.__minimizedCaptures=0;
      const capture=window.studio.captureMinecraftWindow;
      window.studio.captureMinecraftWindow=async request=>{
        if(window.__testMinecraftWindow.minimized)window.__minimizedCaptures++;
        return capture(request);
      };
      Object.assign(window.__testMinecraftWindow,{minimized:true,width:0,height:0});
    });
    await page.waitForFunction(()=>[...document.querySelectorAll('dialog[open] button')].some(button=>button.textContent==='Aplicar ao preview'&&button.disabled));
    assert(await dialog.getByRole('button',{name:'Capturar tela do Minecraft',exact:true,includeHidden:true}).isDisabled());
    assert((await dialog.innerText()).includes('janela está minimizada'));
    const minimized=await page.evaluate(()=>({viewport:window.studioTest.getScene().viewport,captures:window.__minimizedCaptures}));
    assert.equal(minimized.viewport.w,960);assert.equal(minimized.viewport.h,540);assert.equal(minimized.captures,0);
    if(evidence)await dialog.screenshot({path:path.join(path.dirname(evidence),'minimized-window-controls-fixture.png')});
    await dialog.getByLabel('Sincronizar o preview com o tamanho da janela').uncheck();
    await page.evaluate(()=>Object.assign(window.__testMinecraftWindow,{minimized:false,width:960,height:540}));
    await page.waitForFunction(()=>[...document.querySelectorAll('dialog[open] button')].some(button=>button.textContent==='Aplicar ao preview'&&!button.disabled));
    assert(await dialog.getByRole('button',{name:'Capturar tela do Minecraft',exact:true,includeHidden:true}).isEnabled());
    assert(!(await dialog.innerText()).includes('janela está minimizada'));
    await dialog.getByLabel('Sincronizar o preview com o tamanho da janela').check();
    if(evidence)await dialog.screenshot({path:path.join(path.dirname(evidence),'restored-window-controls-fixture.png')});
    console.log('PASS janela minimizada: preserva viewport e dados, suspende captura/calibração e reativa ao restaurar.');
    if (viewportEvidence) await dialog.screenshot({ path: viewportEvidence });
    console.log('PASS viewport: redimensionamento customizado atualiza a prévia e a janela do jogo é acompanhada.');
    console.log('PASS captura visual: catálogo de qualquer UI vanilla sem sugestão por nome de tela.');
    console.log('PASS tela Início: botão Importar do jogo abre o importador.');
    await dialog.getByRole('button', { name: 'Fechar', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
    await page.evaluate(() => {
      if (window.__testNativeStudio) Object.defineProperty(window, 'studio', {
        configurable: true, writable: true, value: window.__testNativeStudio,
      });
    });
    await page.getByRole('button', { name: 'Voltar ao editor' }).click();
    await openCapture();
    await dialog.waitFor({ state: 'visible' });
    await page.waitForFunction(() => [...document.querySelectorAll('dialog[aria-label="Importar menu aberto do Minecraft"] [role="status"]')]
      .some(node => /0 formulário\(s\)|Minecraft está aberto, mas esta tela não publicou/.test(node.textContent || '')));
    await fs.appendFile(log, '[Scripting][warning]-[BUI-FORM:1] fixture open 1/1 ' + JSON.stringify(payload) + '\n');
    await dialog.getByText(/Dados do formulário registrados sem origem do layout/).waitFor();
    assert.equal(await page.evaluate(() => window.studioTest.simulator.values['#title_text'] === 'Inventário de teste'), false);
    await dialog.getByRole('button', { name: 'Abrir JSON UI e aplicar dados' }).click();
    await page.waitForFunction(() => window.studioTest?.simulator.values['#title_text'] === 'Inventário de teste');
    console.log('PASS registro sem origem detectado sem importar automaticamente; layout confirmado pelo usuário.');
    await fs.appendFile(log, '[Scripting][warning]-[BUI-FORM:1] fixture close\n');
    await openCapture();
    await dialog.getByText('button · Itens').waitFor();
    assert.match((await dialog.locator('[role="status"]').allTextContents()).join('\n'), /1 formulário|Minecraft está aberto/);
    await dialog.getByText('Dados originais do script').click();
    const raw = await dialog.getByRole('textbox', { name: 'Dados originais capturados' }).inputValue();
    assert.match(raw, /textures\/ui\/book/);
    assert.ok(!raw.includes('unrelated probe entry'));
    await dialog.getByText('Dados originais do script').click();
    if (evidence) await dialog.screenshot({ path: evidence });
    await dialog.getByRole('button', { name: 'Abrir JSON UI e aplicar dados' }).click();
    await page.waitForFunction(() => window.studioTest?.simulator.values['#title_text'] === 'Inventário de teste');
    const values = await page.evaluate(() => window.studioTest.simulator.values);
    assert.equal(values['#form_button_contents'], 2);
    assert.equal(values['#form_buttons'][1]['#form_button_text'], 'Sair');
    assert.equal(await fs.readFile(layout, 'utf8'), original);
    await openCapture();
    await page.evaluate(({ root, scriptPath, scriptText }) => {
      const previous = window.studioTest.formCapture;
      window.__formCaptureTestRestore = () => { window.studioTest.formCapture = previous; };
      window.studioTest.formCapture = {
        folder: async () => ({ root, label: 'Static behavior fixture', files: [{ path: scriptPath, relative: 'scripts/static-form-fixture.js' }] }),
        read: async file => ({ path: file, name: 'static-form-fixture.js', text: scriptText }),
      };
    }, { root, scriptPath, scriptText });
    await dialog.getByText('Sem dados no Content Log? Analisar scripts do Behavior Pack').click();
    await dialog.getByRole('button', { name: 'Ler scripts do Behavior Pack…' }).click();
    await page.waitForFunction(() => [...document.querySelectorAll('dialog details [role="status"]')]
      .some(node => (node.textContent || '').includes('formulário(s) analisado(s)')),
      undefined, { timeout: 10000 });
    const staticChoice = dialog.getByLabel('Formulário encontrado nos scripts do Behavior Pack');
    const staticOption = await staticChoice.locator('option').evaluateAll(options =>
      options.find(option => option.textContent.includes('Form Static Test'))?.value);
    assert.ok(staticOption, `A análise estática precisa listar o formulário do script selecionado. Status: ${(await dialog.locator('details [role="status"]').allTextContents()).join(' | ')}; opções: ${JSON.stringify(await staticChoice.locator('option').allTextContents())}`);
    await staticChoice.selectOption(staticOption);
    await dialog.getByText(/title: Form Static Test · body: Body Static Test · 2 botão/).waitFor();
    await dialog.getByRole('button', { name: 'Aplicar formulário analisado' }).click();
    await page.waitForFunction(() => window.studioTest?.simulator.values['#title_text'] === 'Form Static Test');
    const staticValues = await page.evaluate(() => ({
      title: window.studioTest.simulator.values['#title_text'],
      body: window.studioTest.simulator.values['#form_text'],
      buttons: window.studioTest.simulator.values['#form_buttons'].map(row => row['#form_button_text']),
    }));
    assert.deepEqual(staticValues, { title: 'Form Static Test', body: 'Body Static Test', buttons: ['Button Alpha', 'Button Beta'] });
    assert.equal(await fs.readFile(layout, 'utf8'), original);
    await page.evaluate(() => window.__formCaptureTestRestore?.());
    console.log('PASS análise estática: title, body, botões e ícone aplicados sem executar scripts ou modificar o JSON UI.');
    await openCapture();
    await dialog.getByText('Calibrar pela janela do Minecraft').click();
    await dialog.getByRole('button', { name: 'Ler dimensões da janela' }).click();
    await dialog.getByRole('button', { name: 'Ler dimensões da janela' }).isEnabled();
    const windows = await page.evaluate(() => window.studio.minecraftWindowSizes());
    assert.ok(Array.isArray(windows));
    if (windows.length) {
      const factor = 3;
      await dialog.getByLabel('Fator GUI', { exact: false }).fill(String(factor));
      await dialog.getByRole('button', { name: 'Aplicar ao preview' }).click();
      await page.waitForFunction(([expectedWidth, expectedHeight]) => {
        const { w, h } = window.studioTest.getScene().viewport;
        return w === expectedWidth && h === expectedHeight;
      }, [Math.round(windows[0].width / factor), Math.round(windows[0].height / factor)]);
      console.log(`PASS janela Minecraft: ${windows[0].width} × ${windows[0].height} com GUI ${factor}.`);
    } else {
      await dialog.getByText('Nenhuma janela visível do Minecraft Bedrock está disponível.').waitFor();
      console.log('PASS feedback quando nenhuma janela do Minecraft estiver disponível.');
    }
    await dialog.getByRole('button', { name: 'Fechar', exact: true }).click();
    const packId = 'd77713dd-cadb-483a-acf8-2418a489ffe1';
    const linkedRoot = path.join(appData, 'Minecraft Bedrock', 'Users', 'Shared', 'games',
      'com.mojang', 'development_resource_packs', 'linked-fixture');
    const linkedLayout = path.join(linkedRoot, 'ui', 'server_form.json');
    await fs.mkdir(path.dirname(linkedLayout), { recursive: true });
    await fs.writeFile(path.join(linkedRoot, 'manifest.json'), JSON.stringify({
      format_version: 2, header: { name: 'Linked fixture', version: [1, 2, 0], uuid: packId },
      modules: [{ type: 'resources', version: [1, 2, 0], uuid: '269509cc-6736-42e5-909d-3d0127ef6307' }],
    }));
    const linkedJson = JSON.stringify({ namespace: 'linked_fixture',
      other: { type: 'panel' }, linked: { type: 'label', text: '#title_text', bindings: [{ binding_name: '#title_text' }] },
    });
    await fs.writeFile(linkedLayout, linkedJson);
    const close = '[Scripting][warning]-[BUI-FORM:1] fixture close\n';
    const form = traceBedrockForm({ title() { return this; }, body() { return this; }, button() { return this; }, show() { return new Promise(() => {}); } },
      'action', 'scripts/linked.js', { resourcePackId: packId, version: [1, 2, 0], file: 'ui/server_form.json', root: 'linked' });
    const linkedTitle = '§0\u200bFormulário vinculado';
    const linkedBody = 'Partida 3\nEscolha um Pokémon';
    void form.title(linkedTitle).body({ rawtext: [{ text: linkedBody }] })
      .button('FIRE', 'textures/ui/fire').button('Charmander')
      .button('Voltar', 'textures/ui/back').button('Sair').show({});
    assert.ok(traceLines.length > 0);
    await openCapture();
    await dialog.getByText('button · Itens').waitFor();
    await fs.appendFile(log, close + traceLines.map(line => '[Scripting][warning]-' + line).join('\n') + '\n');
    await dialog.waitFor({ state: 'hidden' });
    await page.waitForFunction(title => window.studioTest?.simulator.values['#title_text'] === title, linkedTitle);
    const active = await page.evaluate(() => ({
      path: window.studioTest.getDocument().path, root: document.getElementById('root').value,
      body: window.studioTest.simulator.values['#form_text'],
      buttons: window.studioTest.simulator.values['#form_buttons'].map(row =>
        [row['#form_button_text'], row['#form_button_texture']]),
    }));
    assert.ok(active.path.toLowerCase().endsWith('development_resource_packs\\linked-fixture\\ui\\server_form.json'),
      'O EXE deve abrir o JSON do pack registrado. Caminho recebido: ' + active.path);
    assert.equal(active.root, 'linked');
    assert.equal(active.body, linkedBody);
    assert.deepEqual(active.buttons, [['FIRE', 'textures/ui/fire'], ['Charmander', ''], ['Voltar', 'textures/ui/back'], ['Sair', '']]);
    assert.equal(await fs.readFile(linkedLayout, 'utf8'), linkedJson);
    console.log('PASS importação vinculada: pack, raiz, bindings e JSON original intacto sem depender de janela visível.');

    const multiStart = traceLines.length;
    const multiForm = traceBedrockForm({ title() { return this; }, show() { return new Promise(() => {}); } },
      'action', 'scripts/multi-layout.js', { resourcePackId: packId, version: [1, 2, 0], files: [
        { file: 'ui/server_form.json', root: 'linked' },
        { file: 'ui/not_installed.json', root: 'missing' },
      ] });
    void multiForm.title('Formulário com dois layouts').show({});
    const closeFixture = line => '[Scripting][warning]-[BUI-FORM:1] ' + line.split(' ')[1] + ' close\n';
    await fs.appendFile(log, closeFixture(traceLines[0]) + traceLines.slice(multiStart)
      .map(line => '[Scripting][warning]-' + line).join('\n') + '\n');
    await openCapture();
    await dialog.getByText(/Arquivos registrados não encontrados: ui\/not_installed\.json/).waitFor();
    assert.equal(await dialog.getByLabel('JSON UI registrada pelo addon').locator('option').count(), 1);
    await dialog.getByRole('button', { name: 'Abrir tela selecionada' }).click();
    await page.waitForFunction(() => window.studioTest?.simulator.values['#title_text'] === 'Formulário com dois layouts');
    await fs.appendFile(log, closeFixture(traceLines[multiStart]));
    console.log('PASS duas origens registradas exigem escolha explícita quando um dos arquivos está indisponível.');

    const hudPath = path.join(linkedRoot, 'ui', 'hud_screen.json');
    const actionPath = path.join(linkedRoot, 'ui', 'action_form.json');
    const hudJson = JSON.stringify({ namespace: 'linked_fixture', hud_root: {
      type: 'label', text: '#hud_actionbar_text', bindings: [{ binding_name: '#hud_actionbar_text' }],
    } });
    const actionJson = JSON.stringify({ namespace: 'linked_fixture', form_root: {
      type: 'panel', controls: [{ title: { type: 'label', text: '#title_text' } }],
    } });
    await fs.writeFile(hudPath, hudJson);
    await fs.writeFile(actionPath, actionJson);
    let hudText = 'Action Bar ao vivo';
    let hudRevision = {};
    const uiTrace = traceBedrockUiSnapshot('scripts/hud.js', {
      resourcePackId: packId, version: [1, 2, 0], files: [
        { file: 'ui/action_form.json', root: 'form_root' },
        { file: 'ui/hud_screen.json', root: 'hud_root' },
      ],
    }, () => ({ '#hud_actionbar_text': hudText, '$hud_alpha': 0.9,
      '#addon_status_text': 'Dados customizados mantidos', '$party_slot': 3, '$party_tags': ['active', 'battle'], ...hudRevision }));
    assert.ok(uiTrace.refresh());
    await fs.appendFile(log, '\n' + traceLines.filter(line => line.startsWith('[BUI-UI:1] '))
      .map(line => '[Scripting][warning]-' + line).join('\n') + '\n');
    await openCapture();
    const uiSelect = dialog.getByLabel('HUD ou UI capturada no jogo');
    const hudOption = uiSelect.locator('option').filter({ hasText: 'action_form.json' }).first();
    try {
      await hudOption.waitFor({ state: 'attached', timeout: 10000 });
    } catch {
      const details = await page.evaluate(() => {
        const dialog = document.querySelector('dialog[aria-label="Importar menu aberto do Minecraft"]');
        const select = dialog?.querySelector('select[aria-label="HUD ou UI capturada no jogo"]');
        return {
          status: [...(dialog?.querySelectorAll('[role="status"]') || [])].map(node => node.textContent),
          options: [...(select?.options || [])].map(option => option.textContent),
          bindings: dialog?.querySelector('[aria-label="Dados originais capturados"]')?.value?.slice(0, 500),
        };
      });
      throw Error('A captura HUD não apareceu após aguardar a leitura do Content Log: ' + JSON.stringify(details));
    }
    const uiValue = await uiSelect.locator('option').evaluateAll(options =>
      options.find(option => option.textContent.includes('action_form.json'))?.value);
    assert.ok(uiValue, 'A captura de HUD deve estar disponível para escolha.');
    await uiSelect.selectOption(uiValue);
    await dialog.getByRole('button', { name: 'Abrir UI capturada' }).click();
    const fileSelect = dialog.getByLabel('JSON UI registrada pelo addon');
    await fileSelect.locator('option').nth(1).waitFor({ state: 'attached' });
    const fileOptions = await fileSelect.locator('option').evaluateAll(options =>
      options.map(option => ({ label: option.textContent, value: option.value })));
    const fileValue = fileOptions.find(option => option.label.includes('hud_screen.json'))?.value;
    assert.ok(fileValue, 'A captura precisa listar HUD entre os arquivos candidatos: '
      + JSON.stringify({ fileOptions, status: await dialog.locator('[role="status"]').allTextContents() }));
    assert.equal(fileValue, '1');
    await fileSelect.selectOption(fileValue);
    const revisionStart = traceLines.length;
    hudText = 'Action Bar atualizado';
    hudRevision = { '#revision': 2 };
    assert.ok(uiTrace.refresh());
    await fs.appendFile(log, traceLines.slice(revisionStart).map(line => '[Scripting][warning]-' + line).join('\n') + '\n');
    const refresh = dialog.getByRole('button', { name: 'Ler Content Log' });
    await refresh.click();
    await dialog.getByText(/ui\/action_form.json.*6 binding/).waitFor();
    assert.equal(await fileSelect.inputValue(), fileValue, 'Atualizar o log deve preservar a escolha da tela do registro.');
    await dialog.getByRole('button', { name: 'Abrir tela selecionada' }).click();
    await page.waitForFunction(() => window.studioTest?.getDocument()?.path?.endsWith('hud_screen.json')
      && window.studioTest.simulator.values['#hud_actionbar_text'] === 'Action Bar atualizado'
      && window.studioTest.simulator.values['#revision'] === 2);
    const genericBindings = await page.evaluate(() => ({
      alpha: window.studioTest.simulator.values.$hud_alpha,
      status: window.studioTest.simulator.values['#addon_status_text'],
      slot: window.studioTest.simulator.values.$party_slot,
      tags: window.studioTest.simulator.values.$party_tags,
    }));
    assert.deepEqual(genericBindings, { alpha: 0.9, status: 'Dados customizados mantidos', slot: 3, tags: ['active', 'battle'] });
    assert.equal(await fs.readFile(hudPath, 'utf8'), hudJson);
    assert.equal(await fs.readFile(actionPath, 'utf8'), actionJson);
    uiTrace.close();
    console.log('PASS HUD/Action Bar: bindings importados e escolha entre dois JSON UI; fontes preservadas.');
    const partialTraceStart = traceLines.length;
    const partialTrace = traceBedrockUiSnapshot('scripts/hud.js', {
      resourcePackId: packId, version: [1, 2, 0], files: [{ file: 'ui/hud_screen.json', root: 'hud_root' }],
    }, () => ({ '#known_binding': 'preservado', invalid_binding_name: 'omitido' }));
    await fs.appendFile(log, '\n' + traceLines.slice(partialTraceStart).filter(line => line.startsWith('[BUI-UI:1] '))
      .map(line => '[Scripting][warning]-' + line).join('\n') + '\n');
    await openCapture();
    const partialUi = dialog.getByLabel('HUD ou UI capturada no jogo');
    await partialUi.locator('option').nth(1).waitFor({ state: 'attached' });
    const partialValue = await partialUi.locator('option').evaluateAll(options =>
      options.find(option => option.textContent.includes('hud_screen.json') && !option.textContent.includes('encerrada'))?.value);
    assert.ok(partialValue, 'O snapshot parcial deve aparecer na lista de UIs capturadas.');
    await partialUi.selectOption(partialValue);
    const partialNotice = dialog.locator('p').filter({ hasText: 'Captura parcial' });
    await partialNotice.waitFor();
    assert.match(await partialNotice.innerText(), /1 binding.*alguns bindings foram omitidos/);
    if (evidence) await dialog.screenshot({ path: evidence });
    await dialog.getByRole('button', { name: 'Fechar', exact: true }).click();
    partialTrace.close();
    console.log('PASS snapshot incompleto: o painel identifica bindings omitidos sem importá-los como completos.');
    const messageTraceStart = traceLines.length;
    const messageForm = traceBedrockForm({
      title() { return this; }, body() { return this; }, button1() { return this; }, button2() { return this; },
      show() { return Promise.resolve({ selection: 1 }); },
    }, 'message', 'scripts/message-form.js');
    await messageForm.title('Confirmação runtime').body('Deseja abrir a tela?')
      .button1('Abrir').button2('Voltar').show({});
    await fs.appendFile(log, traceLines.slice(messageTraceStart).map(line => '[Scripting][warning]-' + line).join('\n') + '\n');
    await openCapture();
    const runtimeForms = dialog.getByLabel('Formulário registrado');
    const messageValue = await runtimeForms.locator('option').evaluateAll(options =>
      options.find(option => option.textContent.includes('Confirmação runtime'))?.value);
    assert.ok(messageValue, 'MessageFormData capturado precisa aparecer no importador.');
    await runtimeForms.selectOption(messageValue);
    const messageNotice = dialog.locator('p').filter({ hasText: 'preview aproximado em long_form' });
    await messageNotice.waitFor();
    if (evidence) await dialog.screenshot({ path: evidence });
    await dialog.getByRole('button', { name: 'Abrir JSON UI e aplicar dados' }).click();
    await page.waitForFunction(() => window.studioTest?.simulator.values['#title_text'] === 'Confirmação runtime');
    const messageValues = await page.evaluate(() => ({
      title: window.studioTest.simulator.values['#title_text'],
      body: window.studioTest.simulator.values['#form_text'],
      type: window.studioTest.simulator.values['#form_type'],
      count: window.studioTest.simulator.values['#form_button_contents'],
      buttons: window.studioTest.simulator.values['#form_buttons'].map(row => row['#form_button_text']),
    }));
    assert.deepEqual(messageValues, {
      title: 'Confirmação runtime', body: 'Deseja abrir a tela?', type: 'long_form', count: 2, buttons: ['Abrir', 'Voltar'],
    });
    assert.equal(await fs.readFile(layout, 'utf8'), original);
    console.log('PASS MessageFormData: title, body e dois botões importados como prévia aproximada; JSON fonte preservado.');

    const gameWindows = await page.evaluate(() => window.studio.minecraftWindowSizes());
    const gameWindow = gameWindows.find(row => /Minecraft/i.test(row.title));
    if (gameWindow) {
      const capture = await page.evaluate(windowId => window.studio.captureMinecraftWindow({ windowId }), gameWindow.windowId);
      assert.match(capture.dataUrl, /^data:image\/png;base64,/);
      if (gameCaptureEvidence) await fs.writeFile(gameCaptureEvidence, Buffer.from(capture.dataUrl.split(',')[1], 'base64'));
      const pixels = await page.evaluate(async ({ dataUrl, expectedWidth, expectedHeight }) => {
        const image = new Image();
        image.src = dataUrl;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0);
        const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
        const colors = new Set();
        for (let y = 0; y < canvas.height; y += Math.max(1, Math.floor(canvas.height / 24))) {
          for (let x = 0; x < canvas.width; x += Math.max(1, Math.floor(canvas.width / 24))) {
            const offset = (y * canvas.width + x) * 4;
            colors.add(`${data[offset]},${data[offset + 1]},${data[offset + 2]}`);
          }
        }
        return { width: image.naturalWidth, height: image.naturalHeight, colors: colors.size,
          expectedWidth, expectedHeight };
      }, { dataUrl: capture.dataUrl, expectedWidth: gameWindow.width, expectedHeight: gameWindow.height });
      assert.equal(pixels.width, pixels.expectedWidth, 'A captura deve corresponder à área cliente da janela.');
      assert.equal(pixels.height, pixels.expectedHeight, 'A captura deve corresponder à área cliente da janela.');
      assert.ok(pixels.colors > 12, `A captura da janela do jogo parece vazia (${pixels.colors} cores amostradas).`);
      console.log(`PASS captura visual real do Minecraft: ${pixels.width}×${pixels.height}, ${pixels.colors} cores amostradas; pixels não identificam arquivo ou bindings.`);
    } else {
      console.log('SKIP captura visual real: nenhuma janela Minecraft visível; os testes de importação simulada continuam válidos.');
    }
    assert.deepEqual(errors, []);
    console.log('PASS EXE Rust: Content Log, Action Form, HUD, bindings e JSONs originais intactos.');
  } finally {
    await browser?.close().catch(() => {});
    if (app.pid) spawnSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  }
}

if (!process.argv.includes('--unit-only')) run().catch(error => { console.error(error.stack); process.exitCode = 1; });
