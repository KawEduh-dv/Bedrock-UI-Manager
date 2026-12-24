import { resolvePreviewSelectionTarget } from './geometry.js';
export async function sha256Text(text) {
  const bytes = new TextEncoder().encode(text);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
    .map(v => v.toString(16).padStart(2, '0'))
    .join('');
}
const rect = n => ({ x: n.x, y: n.y, w: n.w, h: n.h });
export function traceNode(node, source = () => null) {
  const chain = [];
  for (let n = node; n?.key; n = n.parent)
    chain.unshift({
      instance: n.runtimeName,
      key: n.key,
      file: source(n),
      origin: n.originPath || n.path,
      type: n.value.type,
      anchor_from: n.value.anchor_from ?? 'center',
      anchor_to: n.value.anchor_to ?? 'center',
      offset: n.value.offset ?? [0, 0],
      size: n.value.size,
      global: rect(n),
      local: { x: n.x - (n.parent?.x || 0), y: n.y - (n.parent?.y || 0) },
    });
  const parent = node.parent,
    owner = resolvePreviewSelectionTarget(node)?.layoutContext?.container || null;
  return {
    control: node.runtimeName,
    definition: node.name,
    origin: node.originPath || node.path,
    file: source(node),
    instance: node.key,
    immediateParent: parent?.key || null,
    layoutOwner: owner?.key || null,
    anchorFrom: node.value.anchor_from ?? 'center',
    anchorTo: node.value.anchor_to ?? 'center',
    offset: node.value.offset ?? [0, 0],
    size: node.value.size,
    local: { x: node.x - (parent?.x || 0), y: node.y - (parent?.y || 0) },
    global: rect(node),
    accumulatedTransform: {
      translation: [node.x, node.y],
      chain,
      note: 'Effective layout coordinates before canvas zoom; clipping and image transforms remain in effectiveProperties.',
    },
    effectiveProperties: node.value,
  };
}
export function compareScenes(memory, clean, tolerance = 0.01) {
  const old = new Map(memory.items.map(n => [n.key, n])),
    differences = [];
  for (const n of clean.items) {
    const prior = old.get(n.key);
    old.delete(n.key);
    if (!prior) {
      differences.push({
        control: n.runtimeName,
        key: n.key,
        result: 'missing-in-preview',
        json: rect(n),
        jsonParent: n.parent?.key,
      });
      continue;
    }
    const geometry = ['x', 'y', 'w', 'h'].filter(
        k => !Number.isFinite(n[k]) || !Number.isFinite(prior[k]) || Math.abs(n[k] - prior[k]) > tolerance,
      ),
      parent = prior.parent?.key !== n.parent?.key;
    if (geometry.length || parent)
      differences.push({
        control: n.runtimeName,
        key: n.key,
        result: 'divergence',
        geometry,
        json: rect(n),
        preview: rect(prior),
        jsonParent: n.parent?.key,
        previewParent: prior.parent?.key,
        origin: n.originPath || n.path,
      });
  }
  for (const n of old.values())
    differences.push({
      control: n.runtimeName,
      key: n.key,
      result: 'missing-in-json',
      preview: rect(n),
      previewParent: n.parent?.key,
    });
  return { consistent: !differences.length, checked: clean.items.length, tolerance, differences };
}
