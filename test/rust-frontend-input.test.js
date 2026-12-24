import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const { verifyFrontendInput, recreateFrontendOutput } = createRequire(import.meta.url)('../scripts/frontend-input.cjs');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bui-frontend-input-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const source = path.join(root, 'base');
  fs.mkdirSync(path.join(source, 'assets'), { recursive: true });
  const files = [
    { path: 'index.html', content: '<script type="module" src="./assets/app.js"></script>' },
    { path: 'assets/app.js', content: 'document.title="Bedrock UI Manager";' },
  ];
  for (const file of files) fs.writeFileSync(path.join(source, file.path), file.content);
  const manifest = path.join(root, 'manifest.json');
  fs.writeFileSync(manifest, JSON.stringify({
    schemaVersion: 1,
    files: files.map(file => ({ path: file.path, bytes: Buffer.byteLength(file.content), sha256: digest(file.content) })),
  }));
  return { root, source, manifest };
}
test('versioned frontend verifies the complete declared input', t => {
  const { source, manifest } = fixture(t);
  const result = verifyFrontendInput(source, manifest);
  assert.equal(result.files, 2);
  assert(result.bytes > 0);
});
test('modified, missing and unexpected frontend inputs are rejected', t => {
  const { source, manifest } = fixture(t);
  const original = fs.readFileSync(path.join(source, 'assets/app.js'));
  fs.writeFileSync(path.join(source, 'assets/app.js'), 'different content');
  assert.throws(() => verifyFrontendInput(source, manifest), /integrity|hash|size/i);
  fs.writeFileSync(path.join(source, 'assets/app.js'), original);
  fs.writeFileSync(path.join(source, 'untracked.js'), 'unexpected');
  assert.throws(() => verifyFrontendInput(source, manifest), /unexpected|manifest/i);
  fs.unlinkSync(path.join(source, 'untracked.js'));
  fs.unlinkSync(path.join(source, 'assets/app.js'));
  assert.throws(() => verifyFrontendInput(source, manifest), /missing|manifest/i);
});
test('manifest paths cannot escape the frontend input', t => {
  const { root, source, manifest } = fixture(t);
  fs.writeFileSync(path.join(root, 'outside.js'), 'private');
  const data = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  data.files.push({ path: '../outside.js', bytes: 7, sha256: digest('private') });
  fs.writeFileSync(manifest, JSON.stringify(data));
  assert.throws(() => verifyFrontendInput(source, manifest), /path/i);
});
test('links are rejected without reading another directory', t => {
  const { root, source, manifest } = fixture(t);
  const outside = path.join(root, 'outside');
  fs.mkdirSync(outside);
  fs.writeFileSync(path.join(outside, 'private.js'), 'private');
  fs.symlinkSync(outside, path.join(source, 'linked'), process.platform === 'win32' ? 'junction' : 'dir');
  assert.throws(() => verifyFrontendInput(source, manifest), /link/i);
});

test('preparation removes stale generated files and refuses linked output', t => {
  const { root } = fixture(t);
  fs.mkdirSync(path.join(root, 'rust-app/frontend'), { recursive: true });
  fs.writeFileSync(path.join(root, 'rust-app/frontend/private-local-file.txt'), 'must not be embedded');
  const target = recreateFrontendOutput(root);
  assert.deepEqual(fs.readdirSync(target), []);
  fs.rmdirSync(target);
  const outside = path.join(root, 'outside');
  fs.mkdirSync(outside);
  fs.writeFileSync(path.join(outside, 'keep.txt'), 'preserve');
  fs.symlinkSync(outside, target, process.platform === 'win32' ? 'junction' : 'dir');
  assert.throws(() => recreateFrontendOutput(root), /link/i);
  assert.equal(fs.readFileSync(path.join(outside, 'keep.txt'), 'utf8'), 'preserve');
});
