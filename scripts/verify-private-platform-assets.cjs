const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

function verifyPlatformAssets(directory, version, commit) {
  assert.match(version, /^\d+\.\d+\.\d+-beta\.\d+$/, 'Expected a versioned beta');
  assert.match(commit, /^[a-f0-9]{40}$/, 'Expected the full source commit');

  const platformChecks = {
    windows: {
      filename: 'Bedrock-UI-Manager-Rust-Windows.zip',
      validate: row => row.target === 'x86_64-pc-windows' && row.extractedUi === 'passed',
    },
    linux: {
      filename: 'Bedrock-UI-Manager-v' + version + '-linux-amd64.deb',
      validate: row => row.target === 'x86_64-linux' && row.extractedUi === 'passed' && row.zoomReadable === true,
    },
    android: {
      filename: 'Bedrock-UI-Manager-v' + version + '-android-arm64-v8a.apk',
      validate: row => row.target === 'arm64-v8a' && row.signature === 'verified' && row.deviceTest === 'passed',
    },
  };

  return Object.entries(platformChecks).map(([platform, { filename, validate }]) => {
    const proof = JSON.parse(fs.readFileSync(path.join(directory, platform + '.json'), 'utf8'));
    assert.equal(proof.status, 'passed', platform + ' validation status');
    assert.equal(proof.version, version, platform + ' application version');
    assert.equal(proof.commit, commit, platform + ' source commit');
    assert(validate(proof), platform + ' platform verification');
    const file = path.join(directory, filename);
    assert(fs.lstatSync(file).isFile(), platform + ' distribution file');
    const bytes = fs.readFileSync(file);
    assert(bytes.length > 0, platform + ' distribution file is empty');
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    assert.equal(proof.sha256, sha256, platform + ' distribution SHA-256');
    assert.equal(proof.bytes, bytes.length, platform + ' distribution byte count');
    return { platform, file: filename, bytes: bytes.length, sha256, commit };
  });
}

if (require.main === module) {
  try {
    const [, , folder, version, commit] = process.argv;
    const directory = path.resolve(folder || '.');
    const manifest = verifyPlatformAssets(directory, version || '', commit || '');
    process.stdout.write(JSON.stringify(manifest, null, 2) + '\n');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { verifyPlatformAssets };
