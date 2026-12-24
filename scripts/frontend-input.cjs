const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

// The pinned, owner-provided frontend is a transitional input. Never silently
// reuse a generated frontend or an unrelated executable on a clean checkout.
function verifyFrontendInput(source, manifestPath) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (manifest.schemaVersion !== 1 || !Array.isArray(manifest.files) || !manifest.files.length || manifest.files.length > 256) {
    throw Error('Invalid frontend input manifest.');
  }
  const expected = new Map();
  for (const file of manifest.files) {
    if (!file || typeof file.path !== 'string' || file.path.length > 1024 ||
        file.path.split('/').some(part => !part || part === '.' || part === '..') ||
        /[\\:\x00-\x1f]/.test(file.path) || path.isAbsolute(file.path) ||
        expected.has(file.path)) throw Error('Invalid or duplicate frontend input path.');
    if (!Number.isSafeInteger(file.bytes) || file.bytes < 0 || file.bytes > 16 * 1024 * 1024 ||
        !/^[a-f0-9]{64}$/.test(file.sha256)) throw Error('Invalid frontend input integrity entry.');
    expected.set(file.path, file);
  }
  if (fs.lstatSync(source).isSymbolicLink()) throw Error('Frontend input links are not allowed.');
  const actual = [];
  function visit(directory, prefix = '', depth = 0) {
    if (depth > 16) throw Error('Frontend input path depth exceeded.');
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const relative = prefix + entry.name;
      if (entry.isSymbolicLink()) throw Error('Frontend input links are not allowed: ' + relative);
      if (entry.isDirectory()) visit(path.join(directory, entry.name), relative + '/', depth + 1);
      else if (entry.isFile()) {
        actual.push(relative);
        if (actual.length > 256) throw Error('Frontend input manifest file limit exceeded.');
      } else throw Error('Unsupported frontend input entry: ' + relative);
    }
  }
  visit(source);
  if (actual.length !== expected.size || actual.some(name => !expected.has(name))) {
    throw Error('Unexpected or missing files in frontend input manifest.');
  }
  let bytes = 0;
  for (const relative of actual) {
    const entry = expected.get(relative), filename = path.join(source, relative);
    if (fs.statSync(filename).size !== entry.bytes) throw Error('Frontend input size integrity failed: ' + relative);
    bytes += entry.bytes;
    if (bytes > 32 * 1024 * 1024) throw Error('Frontend input size limit exceeded.');
    const hash = createHash('sha256').update(fs.readFileSync(filename)).digest('hex');
    if (hash !== entry.sha256) throw Error('Frontend input hash integrity failed: ' + relative);
  }
  return { files: actual.length, bytes };
}

function recreateFrontendOutput(root) {
  const parent = path.join(root, 'rust-app'), target = path.join(parent, 'frontend');
  if (fs.lstatSync(parent).isSymbolicLink() || (fs.existsSync(target) && fs.lstatSync(target).isSymbolicLink())) {
    throw Error('Generated frontend path cannot be a link.');
  }
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(target);
  return target;
}
module.exports = { verifyFrontendInput, recreateFrontendOutput };
