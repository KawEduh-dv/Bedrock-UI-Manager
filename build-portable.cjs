// NSIS cannot open include paths longer than MAX_PATH. Keep only its templates
// in a short temporary directory. No installed dependency is changed on disk.
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
(async () => {
  require('./scripts/release-gate.cjs').enforceReleaseGate(require('./package.json').version);
  await require('./scripts/font-guard.cjs').enforceFontGuard(path.join(__dirname, 'dist'));
  process.env.ELECTRON_BUILDER_COMPRESSION_LEVEL ??= '3';
  const builderDir = path.dirname(require.resolve('electron-builder'));
  const paths = require(require.resolve('app-builder-lib/out/util/pathManager', { paths: [builderDir] }));
  const original = paths.getTemplatePath;
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-build-'));
  try {
    await fs.cp(original(''), temp, { recursive: true });
    paths.getTemplatePath = file => path.join(temp, file);
    const { build, Platform } = require('electron-builder');
    await build({
      targets: Platform.WINDOWS.createTarget(['portable']),
      ...(process.argv.includes('--prepackaged')
        ? { prepackaged: path.resolve('release/win-unpacked') }
        : {}),
    });
  } finally {
    paths.getTemplatePath = original;
    await fs.rm(temp, { recursive: true, force: true });
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
