// Only copy resources the user selected from an authorized source. The native
// copyResources boundary validates paths, protects vanilla and never overwrites.
export async function materializeTexture(assets, reference, copy) {
  const physical = assets.texturePath(reference),
    project = assets.sources.get(assets.project);
  if (!physical || !project) return null;
  const source = [...assets.sources.values()].find(s => s.files.some(f => f.path === physical)),
    file = source?.files.find(f => f.path === physical);
  if (!file || source === project || source.role === 'vanilla') return null;
  if (project.files.some(f => f.relative.toLowerCase() === file.relative.toLowerCase())) return null;
  if (!/^textures\//i.test(file.relative))
    throw Error('Defina o prefixo textures ao importar esta fonte para copiá-la ao pack.');
  const rows = [{ path: file.path, relative: file.relative }],
    metadata = file.relative.replace(/\.[^.]+$/, '.json'),
    sidecar = source.files.find(f => f.relative === metadata);
  if (sidecar && !project.files.some(f => f.relative.toLowerCase() === metadata.toLowerCase()))
    rows.push({ path: sidecar.path, relative: sidecar.relative });
  return copy({ project: assets.project, files: rows });
}
