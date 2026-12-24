const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

async function removeProfile(profileRoot) {
  const resolvedRoot = fs.realpathSync(os.tmpdir());
  const resolvedProfile = fs.realpathSync(profileRoot);
  assert.equal(path.dirname(resolvedProfile), resolvedRoot);
  assert(path.basename(resolvedProfile).startsWith('bui-inventory-measure-'));
  await fs.promises.rm(resolvedProfile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}

function classicMetrics(shape) {
  const groups = [
    'inventory_grid', 'hotbar_grid', 'crafting_grid_2x2', 'crafting_grid_3x3',
    'survival_crafting_output_grid', 'crafting_output_grid', 'small_chest_grid', 'large_chest_grid',
  ];
  return shape.grids.filter(grid => groups.includes(grid.name)).map(grid => {
    const cells = grid.children.map(child => child.rect);
    const width = shape.viewport.w, height = shape.viewport.h;
    const pitches = [0, 1].map(axis => {
      const positions = [...new Set(cells.map(cell => cell[axis]))].sort((a, b) => a - b);
      return positions.slice(1).map((value, index) => value - positions[index]);
    });
    return {
      name: grid.name,
      dims: grid.dims,
      cells: cells.length,
      cellWidthHeight: [...new Set(cells.map(cell => cell.slice(2).join('×')))],
      backgroundWidthHeight: [...new Set(grid.backgroundImages.map(image => image.rect.slice(2).join('×')))],
      pitchX: [...new Set(pitches[0])],
      pitchY: [...new Set(pitches[1])],
      outsideViewport: cells.filter(([x, y, w, h]) => x < 0 || y < 0 || x + w > width || y + h > height).length,
    };
  });
}

(async () => {
  const args = process.argv.slice(2);
  const [exeArgument, outputArgument, vanillaArgument] = args.filter(arg => !arg.startsWith('--'));
  const startupTimeout = Number(args.find(arg => arg.startsWith('--startup-timeout-ms='))?.split('=')[1]) || 120000;
  assert(exeArgument && outputArgument,
    'Uso: node scripts/measure-rust-inventory.cjs EXECUTÁVEL NOVA_PASTA [RESOURCE_PACK_VANILLA] [--extended]');
  const executable = path.resolve(exeArgument);
  const output = path.resolve(outputArgument);
  const library = vanillaArgument ? { root: path.resolve(vanillaArgument) } : JSON.parse(fs.readFileSync(
    path.join(process.env.APPDATA, 'bedrock-ui-manager-rust/vanilla/libraries.json'), 'utf8',
  )).find(row => fs.existsSync(path.join(row.root, 'ui/inventory_screen.json')));
  assert(library, 'Biblioteca vanilla não encontrada');
  const source = path.join(library.root, 'ui/inventory_screen.json');
  const sourceHash = hash(source);
  const addonArg = args.find(arg => arg.startsWith('--pokemon='))?.slice('--pokemon='.length);
  const addon = addonArg && path.resolve(addonArg);
  const clientArg = args.find(arg => arg.startsWith('--client='))?.slice('--client='.length);
  const client = clientArg?.match(/^(\d+)x(\d+)@(\d+(?:\.\d+)?)$/);
  if (clientArg) assert(client && Number(client[3]) > 0, 'Use --client=LARGURAxALTURA@FATOR_GUI');
  const shapes = client ? [[`cliente-${client[1]}x${client[2]}-gui-${client[3]}`,
    Math.round(+client[1] / +client[3]), Math.round(+client[2] / +client[3])]] : [
    ['jogo-1920x1040-aproximado', 640, 347], ['16x9', 480, 270], ['9x16', 270, 480], ['4x3', 480, 360],
  ];
  const menus = args.includes('--pocket-only') ? [] : [{ label: 'inventory', file: 'inventory_screen.json', root: 'inventory_screen', goal: 'inventory_grid', recipeTable: false }];
  if (args.includes('--pocket') || args.includes('--pocket-only')) menus.push(
    { label: 'inventory-pocket', file: 'inventory_screen_pocket.json', root: 'inventory_screen_pocket', goal: 'inventory_screen_pocket' },
  );
  if (args.includes('--extended')) menus.push(
    { label: 'small-chest', file: 'chest_screen.json', root: 'small_chest_screen', goal: 'small_chest_grid' },
    { label: 'large-chest', file: 'chest_screen.json', root: 'large_chest_screen', goal: 'large_chest_grid' },
    { label: 'furnace', file: 'furnace_screen.json', root: 'furnace_screen', goal: 'fuel_item' },
    { label: 'crafting-table', file: 'inventory_screen.json', root: 'crafting_screen', goal: 'crafting_grid_3x3', recipeTable: true },
  );
  if (addon) menus.push(
    { label: 'zentrix-pokedex', file: 'server_form.json', root: 'long_form', goal: 'main_pokedex_long_form', title: 'pkdxcsssssPokedexnnnnnn' },
    { label: 'zentrix-pc', file: 'server_form.json', root: 'long_form', goal: 'main_pkpc_long_form', title: 'pkpcBUI Test' },
    { label: 'zentrix-team', file: 'server_form.json', root: 'long_form', goal: 'lateral_pokedex_long_form', title: 'tmmgTeam Manager' },
  );
  fs.mkdirSync(output);

  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'bui-inventory-measure-'));
  const profile = path.join(work, 'profile');
  const pack = path.join(work, 'pack');
  const file = path.join(pack, 'ui/inventory_screen.json');
  fs.mkdirSync(profile);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const sources = [...new Set(menus.map(menu => menu.file))].map(name => {
    const original = path.join(name === 'server_form.json' && addon ? addon : library.root, 'ui', name);
    const copy = path.join(pack, 'ui', name);
    fs.copyFileSync(original, copy);
    return { original, copy, sha256: hash(original) };
  });
  fs.writeFileSync(path.join(profile, 'resource-sources.json'), JSON.stringify({ vanillaPath: library.root, sources: addon ? [{root:addon}] : [] }));
  fs.writeFileSync(path.join(pack, 'manifest.json'), JSON.stringify({
    format_version: 2,
    header: { name: 'Inventory layout verification', uuid: 'aa721596-9b64-45fa-adef-6a9968a69e1c', version: [1, 0, 0] },
    modules: [{ type: 'resources', uuid: '2523471d-e869-4132-ad1d-344153345ee1', version: [1, 0, 0] }],
  }));
  const port = await new Promise((resolve, reject) => {
    const probe = net.createServer().once('error', reject).listen(0, '127.0.0.1', () => {
      const port = probe.address().port;
      probe.close(() => resolve(port));
    });
  });
  const app = spawn(executable, [file], {
    windowsHide: true,
    stdio: 'ignore',
    env: { ...process.env, BUI_RUST_DATA: profile, BUI_RUST_TEST: '1', BUI_RUST_TEST_PORT: String(port), BUI_RUST_TEST_ROOT: pack },
  });
  let browser;
  const report = {
    executable: path.basename(executable), executableSha256: hash(executable), sampleVersion: library.label ?? null,
    sourceHash, sourceHashes: Object.fromEntries(sources.map(row => [path.basename(row.original), row.sha256])),
    shapes: [],
  };
  try {
    let endpoint;
    for (let attempt = 0; !endpoint && attempt < 250; attempt++) {
      try {
        endpoint = (await (await fetch('http://127.0.0.1:' + port + '/json/version')).json()).webSocketDebuggerUrl;
      } catch { await sleep(200); }
    }
    assert(endpoint, 'WebView2 não disponibilizou CDP na porta de teste');
    browser = await chromium.connectOverCDP(endpoint);
    const page = browser.contexts()[0].pages()[0];
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    try {
      await page.waitForFunction(() => window.studioTest?.ready &&
        window.studioTest.getDocument().name === 'inventory_screen.json' &&
        window.studioTest.getScene().items.some(n => n.runtimeName === 'inventory_grid'),
      null, { timeout: startupTimeout });
    } catch (error) {
      const diagnostic = await page.evaluate(() => ({
        href: location.href,
        title: document.title,
        body: document.body.innerText.slice(0, 12000),
        studioPresent: !!window.studio,
        studioTestPresent: !!window.studioTest,
        ready: window.studioTest?.ready ?? null,
        documentName: window.studioTest?.getDocument?.()?.name ?? null,
        sceneItems: window.studioTest?.getScene?.()?.items?.slice(0, 30).map(node => node.runtimeName) ?? null,
      })).catch(e => ({ diagnosticError: e.message }));
      fs.writeFileSync(path.join(output, 'startup-timeout.json'), JSON.stringify({ error: error.message, diagnostic }, null, 2));
      await page.screenshot({ path: path.join(output, 'startup-timeout.png') }).catch(() => {});
      throw error;
    }
    assert.deepEqual(errors, []);

    for (const menu of menus) {
      await page.evaluate(async name => {
        const test = window.studioTest;
        await test.setInGame(false);
        if (test.getDocument().name === name) return;
        const row = test.assets.files.find(file => file.relative === 'ui/' + name);
        if (!row) throw Error('Arquivo ausente no índice do app: ' + name);
        await test.prepareOpen(async () => test.addDocument(await window.studio.read(row.path)));
      }, menu.file);
      await page.waitForFunction(name => window.studioTest.getDocument().name === name, menu.file);
      await page.evaluate(async menu => {
        const test = window.studioTest;
        const select = document.getElementById('root');
        const root = [...select.options].find(option => option.value.split('@')[0] === menu.root);
        if (!root) throw Error('Raiz ausente no app: ' + menu.root);
        if (select.value !== root.value) {
          select.value = root.value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if (menu.recipeTable !== undefined) {
          const state = test.inventoryWorkbench.state();
          state.mode = 'recipe';
          state.category = 'construct';
          state.table = menu.recipeTable;
          test.inventoryWorkbench.apply();
        }
        if (menu.title) {
          test.simulator.applyValues({
            '#title_text': menu.title, '#form_type': 'long_form', '#form_text': 'Fixture BUI Lab',
            '#form_button_contents': 4,
            '#form_buttons': ['Primeiro', 'Segundo', 'Terceiro', 'Voltar'].map(text => ({
              type: 'button', '#form_button_text': text, '#form_button_texture': '',
            })),
          }, { scenario: true });
          test.render();
        }
        await test.setInGame(true);
      }, menu);
      await page.waitForFunction(goal => window.studioTest.getScene().items.some(node => node.runtimeName === goal && !node.hidden), menu.goal,
        { timeout: 30000 });

      for (const [label, width, height] of shapes) {
      await page.evaluate(([width, height]) => {
        document.getElementById('width').value = width;
        document.getElementById('height').value = height;
        document.getElementById('height').dispatchEvent(new Event('change', { bubbles: true }));
      }, [width, height]);
      await page.waitForFunction(([width, height]) => {
        const { w, h } = window.studioTest.getScene().viewport;
        return w === width && h === height;
      }, [width, height], { timeout: 30000 });
      const shape = await page.evaluate(() => {
        const test = window.studioTest;
        const { viewport, items } = test.getScene();
        const visible = node => {
          for (let parent = node; parent?.key; parent = parent.parent) {
            if (parent.hidden || parent.stateHidden || parent.editorHidden || parent.alpha <= 0) return false;
          }
          return true;
        };
        const rect = n => [n.x, n.y, n.w, n.h];
        const grids = items.filter(n => n.value.type === 'grid' && visible(n)).map(n => {
          const backgroundImages = [];
          const visit = candidate => {
            if (!visible(candidate)) return;
            if (candidate.value.type === 'image' && /cell|slot/.test(candidate.value.texture || '')) {
              const image = test.assets.images.get(candidate.value.texture);
              backgroundImages.push({
                name: candidate.runtimeName, parent: candidate.parent?.runtimeName, rect: rect(candidate),
                texture: candidate.value.texture, clip: candidate.clip ?? null,
                sourceSize: image ? [image.naturalWidth, image.naturalHeight] : null,
              });
            }
            for (const child of candidate.kids ?? []) visit(child);
          };
          for (const child of n.kids) visit(child);
          return {
            name: n.runtimeName, dims: n.value.grid_dimensions, collection: n.collectionName,
            rect: rect(n), children: n.kids.filter(visible).map(k => ({ name: k.runtimeName, rect: rect(k) })), backgroundImages,
          };
        });
        const nativeRenderers = items.filter(n => visible(n) && /player_renderer/.test(n.value.renderer || ''))
          .map(n => ({ name: n.runtimeName, renderer: n.value.renderer, rect: rect(n) }));
        const furnaceSlots = items.filter(n => visible(n) && /furnace_(?:ingredient|fuel|result|output)_items/.test(n.vars?.$item_collection_name || '') &&
          n.value.type === 'input_panel').map(n => ({
            name: n.runtimeName, collection: n.vars.$item_collection_name, rect: rect(n),
          }));
        const canvas = test.getPreview().canvas;
        return { viewport, nativeRenderers, grids, furnaceSlots, dpi: devicePixelRatio, canvasSize: [canvas.width, canvas.height], canvas: canvas.toDataURL() };
      });
      const { canvas, ...measurements } = shape;
      const artifact = menus.length === 1 ? label : menu.label + '-' + label;
      fs.writeFileSync(path.join(output, artifact + '-canvas.png'), Buffer.from(canvas.split(',')[1], 'base64'));
      await page.screenshot({ path: path.join(output, artifact + '-workspace.png') });
      report.shapes.push({ menu: menu.label, root: menu.root, label, ...(menu.title ? { inputs: 'synthetic', title: menu.title } : {}), ...measurements });
      }
      report.classicMetrics = report.shapes.map(shape => ({ menu: shape.menu, label: shape.label, groups: classicMetrics(shape), furnaceSlots: shape.furnaceSlots }));
      fs.writeFileSync(path.join(output, 'inventory-geometry.json'), JSON.stringify(report, null, 2) + '\n');
      console.log('Medido: ' + menu.label);
    }
    report.reportedDisplay = await page.locator('footer').innerText();
    for (const row of sources) {
      assert.equal(hash(row.original), row.sha256, 'Arquivo original da biblioteca foi alterado');
      assert.equal(hash(row.copy), row.sha256, 'Arquivo da fixture foi alterado');
    }
    assert.deepEqual(errors, []);
    fs.writeFileSync(path.join(output, 'inventory-geometry.json'), JSON.stringify(report, null, 2) + '\n');
    console.log('Menus medidos: ' + menus.length + ' · Viewports: ' + report.shapes.length);
  } finally {
    if (browser) await browser.close();
    if (app.pid) spawnSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    await removeProfile(work).catch(error => console.warn('Perfil temporário preservado:', error.message));
  }
})().catch(error => {
  console.error(error.stack);
  process.exitCode = 1;
});
