const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const { createHash } = require('node:crypto');

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
function treeHash(root, directories) {
  const hash = createHash('sha256');
  function visit(relative) {
    const file = path.join(root, relative), stat = fs.lstatSync(file);
    if (stat.isSymbolicLink()) throw Error('Build evidence cannot follow links: ' + relative);
    if (stat.isDirectory()) {
      for (const name of fs.readdirSync(file).sort()) visit(relative + '/' + name);
    } else if (stat.isFile()) hash.update(relative + '\0').update(fs.readFileSync(file)).update('\0');
    else throw Error('Unsupported build input: ' + relative);
  }
  for (const relative of directories) visit(relative);
  return hash.digest('hex');
}
function sourceState(root, optional = false) {
  const probe = cp.spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: root, encoding: 'utf8', windowsHide: true });
  const canonical = value => {
    const resolved = fs.realpathSync.native(value);
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
  };
  if (probe.status !== 0 || canonical(probe.stdout.trim()) !== canonical(root)) {
    if (optional) return null;
    throw Error('Git root does not match the source directory.');
  }
  function git(args, encoding = 'utf8') {
    const result = cp.spawnSync('git', args, { cwd: root, encoding, windowsHide: true, maxBuffer: 32 * 1024 * 1024 });
    if (result.status !== 0) throw Error('Cannot read Git build identity: ' + args[0]);
    return result.stdout;
  }
  const commit = git(['rev-parse', 'HEAD']).trim();
  const hash = createHash('sha256');
  const files = git(['ls-files', '-z']).split('\0').filter(Boolean).sort();
  if (!files.length) throw Error('No tracked source inputs in this Git root.');
  for (const file of files) {
    const filename = path.join(root, file), stat = fs.lstatSync(filename);
    if (!stat.isFile() || stat.isSymbolicLink()) throw Error('Non-file source input: ' + file);
    hash.update(file + '\0').update(fs.readFileSync(filename)).update('\0');
  }
  return { commit, dirty: Boolean(git(['status', '--porcelain']).trim()), inputsSha256: hash.digest('hex') };
}
function binaryArtifact(log) {
  let executable = null;
  for (const line of log.split(/\r?\n/)) {
    if (!line.startsWith('{')) continue;
    let message;
    try { message = JSON.parse(line); } catch { continue; }
    if (message.reason === 'compiler-artifact' && message.target?.name === 'bedrock-ui-manager-rust' &&
        message.target.kind?.includes('bin') && typeof message.executable === 'string') executable = message.executable;
  }
  return executable;
}
function verifyBuildEvidence(receipt, source, frontendSha256, executable) {
  if (!receipt || receipt.schemaVersion !== 1 || source.dirty || receipt.dirty ||
      receipt.commit !== source.commit || receipt.inputsSha256 !== source.inputsSha256 ||
      receipt.frontendSha256 !== frontendSha256 || receipt.executableSha256 !== sha256(executable)) {
    throw Error('Release build evidence is stale or mismatched; prepare and rebuild this clean commit.');
  }
  return receipt;
}
module.exports = { sha256, treeHash, sourceState, verifyBuildEvidence, binaryArtifact };
