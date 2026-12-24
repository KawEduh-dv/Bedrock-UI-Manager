const fs = require('node:fs');
const path = require('node:path');

function rustEnvironment(root, input = process.env, exists = fs.existsSync) {
  const local = input.BUI_RUST_TOOL_ROOT || (input.LOCALAPPDATA && path.join(input.LOCALAPPDATA, 'CodexDev/rust'));
  const isolated = Boolean(local && exists(path.join(local, 'cargo/bin/cargo.exe')));
  const env = { ...input, CARGO_HTTP_TIMEOUT: '30', CARGO_NET_RETRY: '2',
    CARGO_PROFILE_DEV_DEBUG: '0', CARGO_PROFILE_TEST_DEBUG: '0', CARGO_INCREMENTAL: '0' };
  env.CARGO_TARGET_DIR = input.CARGO_TARGET_DIR || (isolated ? path.join(local, 'target-bedrock-ui') : path.join(root, 'rust-app/target'));
  let cargo = process.platform === 'win32' ? 'cargo.exe' : 'cargo';
  if (isolated) {
    env.CARGO_HOME = path.join(local, 'cargo');
    env.RUSTUP_HOME = path.join(local, 'rustup');
    const native = path.join(env.RUSTUP_HOME, 'toolchains/stable-x86_64-pc-windows-gnu/lib/rustlib/x86_64-pc-windows-gnu/bin/self-contained');
    env.PATH = [path.join(local, 'binutils/mingw64/bin'), native, path.join(env.CARGO_HOME, 'bin'), input.PATH || ''].join(path.delimiter);
    const linker = path.join(native, 'x86_64-w64-mingw32-gcc.exe');
    if (exists(linker)) env.CARGO_TARGET_X86_64_PC_WINDOWS_GNU_LINKER = linker;
    cargo = path.join(env.CARGO_HOME, 'bin/cargo.exe');
  }
  return { env, cargo, isolated, releaseDirectory: path.join(env.CARGO_TARGET_DIR, 'release') };
}

module.exports = { rustEnvironment };
