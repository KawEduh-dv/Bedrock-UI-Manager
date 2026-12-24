const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { rustEnvironment } = require('./rust-environment.cjs');

const reviewedLoader = {
  version: '1.0.3800.47',
  sha256: '86545b66cdb0603bc26b626fb9ad610cb6e71f28d468f5ea66df23b03dda96d5',
  notice: 'WEBVIEW2-SDK-LICENSE.txt',
  source: 'https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3800.47',
};
const supplementalNotices = new Map([
  ['alloc-stdlib@0.3.0', 'DROPBOX-ALLOC-LICENSE.txt'],
  ['selectors@0.38.0', 'MPL-2.0.txt'],
  ['webview2-com@0.39.1', 'WEBVIEW2-RS-LICENSE.txt'],
  ['webview2-com-macros@0.8.1', 'WEBVIEW2-RS-LICENSE.txt'],
  ['webview2-com-sys@0.39.1', 'WEBVIEW2-RS-LICENSE.txt'],
]);

function cargoGraph(root, target) {
  const { cargo, env } = rustEnvironment(root);
  const result = spawnSync(cargo, ['metadata', '--locked', '--offline', '--format-version=1',
    '--manifest-path', 'rust-app/Cargo.toml', '--filter-platform', target], {
    cwd: root, env, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, windowsHide: true,
  });
  if (result.status !== 0) throw Error(result.error?.message || result.stderr || 'Cargo metadata failed');
  return JSON.parse(result.stdout);
}

function writeWindowsSbom(root, portable, version, target) {
  if (!/^x86_64-pc-windows-(?:gnu|msvc|gnullvm)$/.test(target || '')) {
    throw Error('The release receipt must identify a Windows x64 build target');
  }
  const graph = cargoGraph(root, target);
  const application = graph.packages.find(component => component.id === graph.resolve.root);
  if (!application || application.version !== version) throw Error('Cargo inventory does not match the package version');
  const crateRefs = new Map(graph.packages.map(component =>
    [component.id, 'pkg:cargo/' + component.name + '@' + component.version]));
  const appRef = crateRefs.get(application.id);
  const nativeDir = path.join(portable, 'licenses', 'native');
  const reviewedNoticesDir = path.join(root, 'docs', 'distribution', 'third-party');
  const needsReview = [];
  const sources = [];

  const components = graph.packages.filter(component => component !== application).map(component => {
    const { id, name, version, license, manifest_path: manifest } = component;
    if (!/^[a-z0-9_-]+$/i.test(name) || !/^[a-z0-9.+-]+$/i.test(version)) throw Error('Invalid Cargo package identity');
    const directory = path.dirname(manifest);
    const files = fs.readdirSync(directory, { withFileTypes: true })
      .filter(file => file.isFile() && /^(?:LICEN[CS]E|COPYING|COPYRIGHT|NOTICE|UNLICENSE|THIRD.PARTY)(?:$|[._-])/i.test(file.name))
      .map(file => file.name).sort();
    const supplement = supplementalNotices.get(name + '@' + version);
    if (!license || !(files.length || supplement)) needsReview.push(`${name} ${version} — ${license || 'license not declared'} — ${files.length ? 'texts copied' : 'no top-level notice text found'}`);
    if (files.length || supplement) {
      const target = path.join(nativeDir, name + '-' + version);
      fs.mkdirSync(target, { recursive: true });
      for (const file of files) fs.copyFileSync(path.join(directory, file), path.join(target, file));
      if (supplement) fs.copyFileSync(path.join(reviewedNoticesDir, supplement), path.join(target, supplement));
    }
    const distribution = 'https://static.crates.io/crates/' + name + '/' + name + '-' + version + '.crate';
    if (/MPL-2\.0/.test(license || '')) sources.push(`${name} ${version}: ${distribution}`);
    const item = { type: 'library', name, version, 'bom-ref': crateRefs.get(id), purl: crateRefs.get(id),
      externalReferences: [{ type: 'distribution', url: distribution }] };
    if (license) item.licenses = [{ expression: license.replace(/\s*\/\s*/g, ' OR ') }];
    return item;
  });

  const frontend = fs.readFileSync(path.join(portable, 'THIRD_PARTY_NOTICES.txt'), 'utf8');
  const frontendRefs = [];
  for (const [, name, componentVersion, license] of frontend.matchAll(/^- (.+?)(?: (\d[^\s]*))? \(([^)]+)\)\r?$/gm)) {
    const ref = 'frontend:' + name + (componentVersion ? '@' + componentVersion : '');
    frontendRefs.push(ref);
    components.push({ type: 'library', name, ...(componentVersion ? { version: componentVersion } : {}),
      'bom-ref': ref, licenses: [{ expression: license }] });
  }
  if (!frontendRefs.length) throw Error('Frontend component list not found');
  const declarations = JSON.parse(fs.readFileSync(path.join(root, 'rust-app/minecraft-api-types/provenance.json'), 'utf8'));
  for (const api of declarations) {
    const ref = 'declarations:' + api.package + '@' + api.version;
    frontendRefs.push(ref);
    components.push({ type: 'library', name: api.package, version: api.version, 'bom-ref': ref,
      description: 'Vendored TypeScript declarations only',
      licenses: [{ expression: api.license }],
      externalReferences: [{ type: 'distribution', url: api.registry }] });
  }
  const loaderFile = path.join(portable, 'WebView2Loader.dll');
  const loaderHash = crypto.createHash('sha256').update(fs.readFileSync(loaderFile)).digest('hex');
  const loaderRef = 'file:WebView2Loader.dll';
  if (loaderHash !== reviewedLoader.sha256) throw Error('WebView2Loader.dll differs from the reviewed Microsoft SDK release');
  fs.mkdirSync(path.dirname(nativeDir), { recursive: true });
  fs.copyFileSync(path.join(reviewedNoticesDir, reviewedLoader.notice), path.join(portable, 'licenses', reviewedLoader.notice));
  fs.copyFileSync(path.join(reviewedNoticesDir, 'PROVENANCE.md'), path.join(portable, 'licenses', 'UPSTREAM-PROVENANCE.md'));
  components.push({ type: 'file', name: 'WebView2Loader.dll', version: reviewedLoader.version, 'bom-ref': loaderRef,
    hashes: [{ alg: 'SHA-256', content: loaderHash }], licenses: [{ expression: 'BSD-3-Clause' }],
    externalReferences: [{ type: 'distribution', url: reviewedLoader.source }] });
  const dependencies = graph.resolve.nodes.map(component => ({
    ref: crateRefs.get(component.id),
    dependsOn: [...new Set([
      ...component.dependencies.map(id => crateRefs.get(id)),
      ...(component.id === application.id ? [...frontendRefs, loaderRef] : []),
    ])].sort(),
  })).sort((a, b) => a.ref.localeCompare(b.ref));
  for (const ref of [...frontendRefs, loaderRef]) dependencies.push({ ref, dependsOn: [] });
  const bom = {
    bomFormat: 'CycloneDX', specVersion: '1.6', version: 1,
    metadata: {
      component: { type: 'application', name: 'Bedrock UI Manager', version, 'bom-ref': appRef, purl: appRef },
      properties: [
        { name: 'bui:native-target', value: target },
        { name: 'bui:inventory-scope', value: 'Resolved Cargo graph including build and development edges, declared frontend components, and packaged loader. Exact linked binary composition requires further review.' },
      ],
    },
    components,
    dependencies,
  };
  fs.writeFileSync(path.join(portable, 'SBOM.json'), JSON.stringify(bom, null, 2) + '\n');
  fs.writeFileSync(path.join(portable, 'licenses', 'NATIVE-NOTICES.txt'), [
    'Bedrock UI Manager — Windows build dependency inventory', '',
    'SBOM.json records the resolved Cargo graph (including build and development dependencies), the declared frontend notices and WebView2Loader.dll.',
    'Crate notices are copied to licenses/native from the crate root or from the reviewed upstream source listed in UPSTREAM-PROVENANCE.md.',
    'This is a review inventory. A dependency with no copied notice may provide text elsewhere. Confirm redistribution terms before public release.', '',
    'WebView2Loader.dll matches the Microsoft SDK binary. Its license accompanies this ZIP in licenses/WEBVIEW2-SDK-LICENSE.txt.',
    'https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution', '',
    'Source Code Form for components with MPL-2.0 in the graph is available in the following exact upstream release archives:',
    ...sources, '', 'Components requiring additional notice review:', ...needsReview.sort(), '',
  ].join('\n'));
  return { components: components.length, review: needsReview.length };
}

module.exports = { writeWindowsSbom };
