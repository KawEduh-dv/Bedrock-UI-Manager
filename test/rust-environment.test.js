import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
const { rustEnvironment } = createRequire(import.meta.url)('../scripts/rust-environment.cjs');

test('system Cargo builds without CodexDev or user-home overrides', () => {
  const input = { PATH: 'system-path', CARGO_HOME: 'existing-cargo' };
  const result = rustEnvironment('/workspace', input, () => false);
  assert.equal(result.isolated, false);
  assert.equal(result.env.CARGO_HOME, 'existing-cargo');
  assert.equal(result.env.RUSTUP_HOME, undefined);
  assert.equal(result.env.CARGO_TARGET_X86_64_PC_WINDOWS_GNU_LINKER, undefined);
  assert.equal(result.releaseDirectory, path.join('/workspace', 'rust-app/target/release'));
  assert.equal(input.CARGO_TARGET_DIR, undefined);
});
test('existing isolated GNU environment and caller target directory are reused', () => {
  const result = rustEnvironment('/workspace', { BUI_RUST_TOOL_ROOT: '/tools/rust', PATH: 'system-path', CARGO_TARGET_DIR: '/cache/rust' }, () => true);
  assert.equal(result.isolated, true);
  assert.equal(result.cargo, path.join('/tools/rust', 'cargo/bin/cargo.exe'));
  assert.equal(result.releaseDirectory, path.join('/cache/rust', 'release'));
  assert.equal(result.env.CARGO_TARGET_DIR, '/cache/rust');
  assert(result.env.CARGO_TARGET_X86_64_PC_WINDOWS_GNU_LINKER.endsWith('x86_64-w64-mingw32-gcc.exe'));
});
