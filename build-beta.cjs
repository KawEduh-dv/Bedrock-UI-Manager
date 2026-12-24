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
    const linux = process.argv.includes('--linux'),
      platform = linux ? Platform.LINUX : Platform.WINDOWS;
    const output = process.env.STUDIO_BETA_OUTPUT || (linux ? 'beta/builds/linux' : 'beta/builds/windows');
    const artifacts = await build({
      ...(process.env.STUDIO_BETA_PREPACKAGED
        ? { prepackaged: path.resolve(process.env.STUDIO_BETA_PREPACKAGED) }
        : {}),
      targets: platform.createTarget(linux ? ['tar.gz'] : ['portable']),
      config: {
        directories: { output },
        artifactName: linux
          ? 'Bedrock-UI-Manager-${version}-linux-x64.${ext}'
          : 'Bedrock-UI-Manager-${version}-windows-x64.${ext}',
      },
    });
    const windowsArtifacts = artifacts.filter(file => file.toLowerCase().endsWith('.exe'));
    const payload = path.join(output, 'win-unpacked', require('./package.json').build.productName + '.exe');
    if (
      !linux &&
      process.platform === 'win32' &&
      (await fs.stat(payload).then(
        s => s.isFile(),
        () => false,
      ))
    )
      windowsArtifacts.push(payload);
    if (!linux && process.platform === 'win32')
      for (const artifact of [...new Set(windowsArtifacts.map(file => path.resolve(file)))]) {
        const report = await require('./scripts/windows-artifact-report.cjs').writeWindowsArtifactReport(
          artifact,
        );
        console.log(
          'Verificação do artefato: Authenticode=' +
            report.authenticode.status +
            '; SHA-256=' +
            report.sha256 +
            '. Reputação SmartScreen não avaliada.',
        );
      }
  } finally {
    paths.getTemplatePath = original;
    const absolute = path.resolve(temp),
      parent = path.resolve(os.tmpdir());
    if (path.dirname(absolute) !== parent || !path.basename(absolute).startsWith('bui-build-'))
      throw Error('Destino temporário inválido.');
    await fs.rm(absolute, { recursive: true, force: true });
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
