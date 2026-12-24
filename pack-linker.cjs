const fs = require('node:fs/promises');
const path = require('node:path');
const { readPackJson } = require('./pack-json.cjs');

function version(value) {
  if (Array.isArray(value) && value.length === 3 && value.every(Number.isInteger)) return value.join('.');
  return typeof value === 'string' ? value : null;
}

function describePack(root, manifest) {
  const types = new Set((manifest.modules || []).map(module => module.type));
  return {
    root,
    label: manifest.header?.name || path.basename(root),
    uuid: manifest.header?.uuid?.toLowerCase(),
    version: version(manifest.header?.version),
    kind: types.has('resources')
      ? 'resource'
      : types.has('data') || types.has('script')
        ? 'behavior'
        : 'unknown',
    dependencies: (manifest.dependencies || [])
      .filter(dep => typeof dep.uuid === 'string')
      .map(dep => ({ uuid: dep.uuid.toLowerCase(), version: version(dep.version) })),
  };
}

function linkPacks(resource, candidates) {
  const links = [],
    issues = [];
  const validUuid = value =>
    typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
  if (!validUuid(resource.uuid))
    return { links, issues: [{ kind: 'invalid', uuid: resource.uuid, path: resource.root }] };
  candidates = candidates.filter(pack => {
    if (validUuid(pack.uuid)) return true;
    issues.push({ kind: 'invalid', uuid: pack.uuid, path: pack.root });
    return false;
  });
  const behaviors = candidates.filter(pack => pack.kind === 'behavior' && pack.root !== resource.root);
  const requested = resource.dependencies || [];
  const matches = behaviors.filter(
    pack =>
      requested.some(dep => dep.uuid === pack.uuid) ||
      pack.dependencies.some(dep => dep.uuid === resource.uuid),
  );
  for (const pack of matches) {
    const duplicates = behaviors.filter(other => other.uuid === pack.uuid);
    if (duplicates.length > 1) {
      issues.push({ kind: 'ambiguous', uuid: pack.uuid, paths: duplicates.map(other => other.root) });
      continue;
    }
    const forward = requested.find(dep => dep.uuid === pack.uuid);
    const reverse = pack.dependencies.find(dep => dep.uuid === resource.uuid);
    const incompatible =
      (forward && (!forward.version || !pack.version || forward.version !== pack.version)) ||
      (reverse && (!reverse.version || !resource.version || reverse.version !== resource.version));
    if (incompatible) {
      issues.push({
        kind: 'version',
        uuid: pack.uuid,
        path: pack.root,
        expected: forward?.version || reverse?.version,
        actual: forward ? pack.version : resource.version,
      });
      continue;
    }
    links.push({ ...pack, association: forward ? 'rp-dependency-uuid' : 'bp-dependency-uuid' });
  }
  for (const dep of requested)
    if (!behaviors.some(pack => pack.uuid === dep.uuid)) {
      issues.push({ kind: 'missing', uuid: dep.uuid, expected: dep.version });
    }
  return { links, issues };
}

async function readPack(root) {
  try {
    const file = path.join(root, 'manifest.json'),
      info = await fs.lstat(file);
    if (!info.isFile() || info.isSymbolicLink() || info.size > 256 * 1024) return null;
    return describePack(root, await readPackJson(file));
  } catch {
    return null;
  }
}

async function discoverLinkedPacks(root, { maxCandidates = 256 } = {}) {
  const resource = await readPack(root);
  if (!resource || resource.kind !== 'resource') return { resource, links: [], issues: [], candidates: 0 };
  const parent = path.dirname(root),
    locations = [parent],
    candidates = [];
  if (path.basename(parent).toLowerCase() === 'development_resource_packs') {
    locations.push(path.join(path.dirname(parent), 'development_behavior_packs'));
  }
  if (path.basename(parent).toLowerCase() === 'resource_packs') {
    locations.push(path.join(path.dirname(parent), 'behavior_packs'));
  }
  let inspected = 0;
  for (const location of new Set(locations)) {
    let entries;
    try {
      entries = await fs.readdir(location, { withFileTypes: true });
    } catch {
      continue;
    }
    // Only immediate neighboring directories are inspected. No recursive disk scan.
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.isSymbolicLink() || ['node_modules', '.git'].includes(entry.name))
        continue;
      if (inspected++ >= maxCandidates)
        return { resource, ...linkPacks(resource, candidates), candidates: inspected, truncated: true };
      const pack = await readPack(path.join(location, entry.name));
      if (pack) candidates.push(pack);
    }
  }
  return { resource, ...linkPacks(resource, candidates), candidates: inspected, truncated: false };
}

module.exports = { describePack, linkPacks, discoverLinkedPacks };
