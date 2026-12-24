import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const { sha256, verifyBuildEvidence, binaryArtifact, sourceState } = createRequire(import.meta.url)('../scripts/rust-build-evidence.cjs');

test('release identity requires matching clean source, prepared frontend and executable', () => {
  const exe = Buffer.from('current release');
  const source = { commit: 'commit-a', dirty: false, inputsSha256: 'inputs-a' };
  const receipt = { schemaVersion: 1, ...source, frontendSha256: 'frontend-a', executableSha256: sha256(exe) };
  assert.equal(verifyBuildEvidence(receipt, source, 'frontend-a', exe), receipt);
  for (const [key, value] of [['dirty', true], ['commit', 'old'], ['inputsSha256', 'old'], ['frontendSha256', 'old'], ['executableSha256', 'old']]) {
    assert.throws(() => verifyBuildEvidence({ ...receipt, [key]: value }, source, 'frontend-a', exe), /stale or mismatched/);
  }
  assert.throws(() => verifyBuildEvidence(receipt, { ...source, dirty: true }, 'frontend-a', exe), /stale or mismatched/);
  assert.throws(() => verifyBuildEvidence(receipt, source, 'changed frontend', exe), /stale or mismatched/);
  assert.throws(() => verifyBuildEvidence(receipt, source, 'frontend-a', Buffer.from('old executable')), /stale or mismatched/);
});

test('Cargo identifies the produced executable; library-only builds cannot claim an old cached EXE', () => {
  const library = JSON.stringify({ reason: 'compiler-artifact', target: { name: 'bedrock_ui_manager_rust', kind: ['lib'] }, executable: null });
  assert.equal(binaryArtifact(library), null);
  const message = JSON.stringify({ reason: 'compiler-artifact', target: { name: 'bedrock-ui-manager-rust', kind: ['bin'] }, executable: '/cache/custom-target/release/current.exe' });
  assert.equal(binaryArtifact(library + '\n' + message + '\nFinished build'), '/cache/custom-target/release/current.exe');
  assert.equal(binaryArtifact('{malformed json}\n' + library), null);
});

test('source ZIP without its own Git root cannot borrow a parent commit', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bui-build-identity-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  assert.equal(sourceState(root, true), null);
  const git = args => execFileSync('git', args, { cwd: root, stdio: 'pipe' });
  git(['init', '--quiet']);
  fs.writeFileSync(path.join(root, '.gitignore'), 'artifacts/\n');
  fs.writeFileSync(path.join(root, 'source.txt'), 'tracked input');
  git(['add', '.']);
  git(['-c', 'user.name=BuildTest', '-c', 'user.email=build@example.invalid', 'commit', '--quiet', '-m', 'fixture']);
  assert.equal(sourceState(root).dirty, false);
  const extracted = path.join(root, 'artifacts/extracted-source');
  fs.mkdirSync(extracted, { recursive: true });
  fs.writeFileSync(path.join(extracted, 'source.txt'), 'different source ZIP');
  assert.equal(sourceState(extracted, true), null);
  assert.throws(() => sourceState(extracted), /root does not match/);
});
