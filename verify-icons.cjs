const { _electron } = require('playwright');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
(async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-icon-check-'));
  let app;
  try {
    const env = { ...process.env, STUDIO_TEST: '1' };
    delete env.ELECTRON_RUN_AS_NODE;
    app = await _electron.launch({
      args: ['.', '--user-data-dir=' + temp],
      cwd: process.cwd(),
      env,
      timeout: 60000,
    });
    const page = await app.firstWindow();
    await page.waitForFunction(() => document.querySelector('.app-brand-icon')?.naturalWidth > 0);
    const result = await page.evaluate(async () => {
      const icon = document.querySelector('.app-brand-icon');
      const manifest = await fetch(new URL('../site.webmanifest', icon.src)).then(r => r.json());
      return {
        headerLoaded: icon.complete && icon.naturalWidth > 0,
        favicon: document.querySelector('link[rel="icon"]').href,
        manifestIcons: manifest.icons.length,
      };
    });
    console.log(JSON.stringify(result));
    await page.locator('header').screenshot({ path: 'artifacts/test-results/app-icon-header.png' });
    const native = await app.evaluate(({ nativeImage }, iconPath) => {
      const icon = nativeImage.createFromPath(iconPath);
      return { empty: icon.isEmpty(), size: icon.getSize() };
    }, path.resolve('dist/branding/app-icon.ico'));
    console.log(JSON.stringify(native));
    if (native.empty) throw Error('Empty Windows icon');
  } finally {
    if (app) await app.close();
  }
})().catch(e => {
  console.error(e);
  process.exit(1);
});
