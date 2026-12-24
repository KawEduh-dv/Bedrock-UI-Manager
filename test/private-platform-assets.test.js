import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import validation from '../scripts/verify-private-platform-assets.cjs';

test('private platform release requires all three matching validated packages', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bedrock-release-test-'));
  try {
    const version = '0.8.1-beta.3', commit = 'a'.repeat(40);
    const platforms = [
      ['windows', 'Bedrock-UI-Manager-Rust-Windows.zip', { target: 'x86_64-pc-windows', extractedUi: 'passed' }],
      ['linux', 'Bedrock-UI-Manager-v0.8.1-beta.3-linux-amd64.deb', { target: 'x86_64-linux', extractedUi: 'passed', zoomReadable: true }],
      ['android', 'Bedrock-UI-Manager-v0.8.1-beta.3-android-arm64-v8a.apk', { target: 'arm64-v8a', signature: 'verified', deviceTest: 'passed' }],
    ];
    function record(platform, file, extra) {
      const bytes = Buffer.from(platform);
      fs.writeFileSync(path.join(folder, file), bytes);
      fs.writeFileSync(path.join(folder, platform + '.json'), JSON.stringify({
        version, commit, status: 'passed', bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'), ...extra,
      }));
    }
    for (const entry of platforms.slice(0, 2)) record(...entry);
    assert.throws(() => validation.verifyPlatformAssets(folder, version, commit), /android\.json/);
    const [name, filename, proof] = platforms[2];
    record(name, filename, { ...proof, commit: 'b'.repeat(40) });
    assert.throws(() => validation.verifyPlatformAssets(folder, version, commit), /android source commit/);
    record(name, filename, { ...proof, deviceTest: 'pending' });
    assert.throws(() => validation.verifyPlatformAssets(folder, version, commit), /android platform verification/);
    record(name, filename, proof);
    assert.deepEqual(validation.verifyPlatformAssets(folder, version, commit).map(row => row.platform), ['windows', 'linux', 'android']);
    fs.writeFileSync(path.join(folder, filename), 'changed');
    assert.throws(() => validation.verifyPlatformAssets(folder, version, commit), /android distribution SHA-256/);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
