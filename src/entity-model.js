const meshCache = new WeakMap(),
  cameraCache = new WeakMap();
function projectionBounds(faces, project) {
  const points = faces.flatMap(f => f.vertices.map(project));
  return {
    minX: Math.min(...points.map(p => p[0])),
    maxX: Math.max(...points.map(p => p[0])),
    minY: Math.min(...points.map(p => -p[1])),
    maxY: Math.max(...points.map(p => -p[1])),
  };
}
function referenceBounds(geometry, camera) {
  let entries = cameraCache.get(geometry);
  if (!entries) {
    entries = new Map();
    cameraCache.set(geometry, entries);
  }
  const key = JSON.stringify(camera);
  if (!entries.has(key)) {
    if (entries.size >= 8) entries.delete(entries.keys().next().value);
    entries.set(
      key,
      projectionBounds(cachedMesh(geometry, camera.pose), p =>
        rotate(p, [camera.pitch ?? -10, camera.yaw ?? -25, 0], camera.pivot),
      ),
    );
  }
  return entries.get(key);
}
function cachedMesh(g, pose = {}) {
  const key = JSON.stringify(pose);
  let entries = meshCache.get(g);
  if (!entries) {
    entries = new Map();
    meshCache.set(g, entries);
  }
  if (!entries.has(key)) {
    if (entries.size >= 8) entries.delete(entries.keys().next().value);
    entries.set(key, mesh(g, pose));
  }
  return entries.get(key);
}
export function playerGeometry(slim = false) {
  const arm = slim ? 3 : 4,
    bones = [
      ['body', [-4, 12, -2], [8, 12, 4], [16, 16]],
      ['head', [-4, 24, -4], [8, 8, 8], [0, 0]],
      ['rightArm', [-4 - arm, 12, -2], [arm, 12, 4], [40, 16]],
      ['leftArm', [4, 12, -2], [arm, 12, 4], [32, 48]],
      ['rightLeg', [-4, 0, -2], [4, 12, 4], [0, 16]],
      ['leftLeg', [0, 0, -2], [4, 12, 4], [16, 48]],
    ].map(([name, origin, size, uv]) => ({
      name,
      pivot: name === 'head' ? [0, 24, 0] : name.includes('Arm') ? [origin[0], 24, 0] : [origin[0], 12, 0],
      cubes: [{ origin, size, uv }],
    }));
  bones.push({
    name: 'hat',
    parent: 'head',
    cubes: [{ origin: [-4, 24, -4], size: [8, 8, 8], uv: [32, 0], inflate: 0.5 }],
  });
  return { identifier: 'editor.player', texture_width: 64, texture_height: 64, bones };
}
export function geometries(data) {
  const list =
    data?.['minecraft:geometry'] ||
    Object.entries(data || {})
      .filter(([k, v]) => k.startsWith('geometry.') && v?.bones)
      .map(([identifier, v]) => ({
        ...v,
        description: { identifier, texture_width: v.texturewidth, texture_height: v.textureheight },
      }));
  if (!Array.isArray(list) || !list.length)
    throw Error('JSON sem geometria Bedrock (minecraft:geometry ou geometry.*).');
  return list.map(g => ({
    ...g,
    ...g.description,
    texture_width: g.description?.texture_width || g.texturewidth || 64,
    texture_height: g.description?.texture_height || g.textureheight || 64,
  }));
}
export function rotate(p, angles = [0, 0, 0], pivot = [0, 0, 0]) {
  let [x, y, z] = p.map((v, i) => v - pivot[i]);
  for (let axis = 0; axis < 3; axis++) {
    const a = ((Number(angles[axis]) || 0) * Math.PI) / 180,
      c = Math.cos(a),
      s = Math.sin(a);
    if (axis === 0) [y, z] = [y * c - z * s, y * s + z * c];
    if (axis === 1) [x, z] = [x * c + z * s, -x * s + z * c];
    if (axis === 2) [x, y] = [x * c - y * s, x * s + y * c];
  }
  return [x + pivot[0], y + pivot[1], z + pivot[2]];
}
export function mesh(geometry, pose = {}) {
  const result = [],
    bones = geometry.bones || [],
    byName = new Map(bones.map(b => [b.name, b]));
  if (bones.length > 512) throw Error('Modelo excede 512 bones.');
  let count = 0;
  const transform = (p, b, seen = new Set()) => {
    if (!b || seen.has(b.name)) return p;
    seen.add(b.name);
    const angles = (b.rotation || [0, 0, 0]).map((v, i) => v + (pose[b.name]?.[i] || 0));
    p = rotate(p, angles, b.pivot);
    return transform(p, byName.get(b.parent), seen);
  };
  for (const b of bones) {
    if (b.neverRender) continue;
    for (const cube of b.cubes || []) {
      if (++count > 2048) throw Error('Modelo excede 2048 cubos.');
      if (!Array.isArray(cube.origin) || !Array.isArray(cube.size)) continue;
      if (
        ![...cube.origin, ...cube.size].every(
          v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 100000,
        )
      )
        throw Error('Coordenadas de cubo inválidas.');
      const [x, y, z] = cube.origin,
        [w, h, d] = cube.size,
        inflate = Number(cube.inflate) || 0,
        [a, c, e] = [x - inflate, y - inflate, z - inflate],
        [f, g, j] = [x + w + inflate, y + h + inflate, z + d + inflate];
      const vertices = [
        [a, c, e],
        [f, c, e],
        [f, g, e],
        [a, g, e],
        [a, c, j],
        [f, c, j],
        [f, g, j],
        [a, g, j],
      ].map(p => transform(rotate(p, cube.rotation, cube.pivot), b));
      const [u, v] = Array.isArray(cube.uv) ? cube.uv : [0, 0];
      const faces = [
        ['north', [3, 2, 1, 0], [u + d, v + d, w, h]],
        ['south', [6, 7, 4, 5], [u + d + w + d, v + d, w, h]],
        ['east', [2, 6, 5, 1], [u + d + w, v + d, d, h]],
        ['west', [7, 3, 0, 4], [u, v + d, d, h]],
        ['up', [7, 6, 2, 3], [u + d, v, w, d]],
        ['down', [0, 1, 5, 4], [u + d + w, v, w, d]],
      ];
      for (const [name, indices, box] of faces) {
        let uv = box;
        if (!Array.isArray(cube.uv)) {
          const face = cube.uv?.[name];
          if (!face) continue;
          uv = [...face.uv, ...(face.uv_size || [w, h])];
        }
        result.push({
          vertices: indices.map(i => vertices[i]),
          uv,
          mirror: cube.mirror ?? b.mirror,
          bone: b.name,
          shade: { up: 1, north: 0.9, east: 0.75, west: 0.8, south: 0.85, down: 0.6 }[name],
        });
      }
    }
  }
  return result;
}
function triangle(ctx, img, src, dst) {
  const [s0, s1, s2] = src,
    [d0, d1, d2] = dst,
    ux = s1[0] - s0[0],
    uy = s1[1] - s0[1],
    vx = s2[0] - s0[0],
    vy = s2[1] - s0[1],
    det = ux * vy - uy * vx;
  if (Math.abs(det) < 1e-8) return;
  const a = ((d1[0] - d0[0]) * vy - (d2[0] - d0[0]) * uy) / det,
    b = ((d1[1] - d0[1]) * vy - (d2[1] - d0[1]) * uy) / det,
    c = ((d2[0] - d0[0]) * ux - (d1[0] - d0[0]) * vx) / det,
    d = ((d2[1] - d0[1]) * ux - (d1[1] - d0[1]) * vx) / det;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...d0);
  ctx.lineTo(...d1);
  ctx.lineTo(...d2);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, d0[0] - a * s0[0] - c * s0[1], d0[1] - b * s0[0] - d * s0[1]);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}
export function drawModel(ctx, geometry, img, rect, options = {}) {
  const faces = cachedMesh(geometry, options.pose),
    project = p => rotate(p, [options.pitch ?? -10, options.yaw ?? -25, 0], options.pivot);
  const projected = faces.map(f => ({ ...f, points: f.vertices.map(project) }));
  if (!projected.length) return;
  const points = projected.flatMap(f => f.points),
    xs = points.map(p => p[0]),
    ys = points.map(p => -p[1]),
    minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys),
    camera = options.fixedCamera
      ? referenceBounds(geometry, options.fixedCamera)
      : { minX, maxX, minY, maxY },
    scale =
      (options.framing === 'width'
        ? rect.w / Math.max(1, camera.maxX - camera.minX)
        : Math.min(
            rect.w / Math.max(1, camera.maxX - camera.minX),
            rect.h / Math.max(1, camera.maxY - camera.minY),
          )) *
      (options.padding ?? 0.92) *
      (options.scale || 1),
    ox = rect.x + rect.w / 2 - ((camera.minX + camera.maxX) / 2) * scale,
    oy =
      options.framing === 'width'
        ? rect.y - camera.minY * scale
        : rect.y + rect.h / 2 - ((camera.minY + camera.maxY) / 2) * scale;
  ctx.save();
  if (options.clip !== false) {
    const clip = options.clip || rect;
    ctx.beginPath();
    ctx.rect(clip.x, clip.y, clip.w, clip.h);
    ctx.clip();
  }
  ctx.imageSmoothingEnabled = false;
  projected.sort((a, b) => a.points.reduce((s, p) => s + p[2], 0) - b.points.reduce((s, p) => s + p[2], 0));
  for (const f of projected) {
    const dst = f.points.map(p => [ox + p[0] * scale, oy - p[1] * scale]);
    if (img?.naturalWidth) {
      const tx = img.naturalWidth / (geometry.texture_width || 64),
        ty = img.naturalHeight / (geometry.texture_height || 64),
        [u, v, w, h] = f.uv,
        src = [
          [u, v],
          [u + w, v],
          [u + w, v + h],
          [u, v + h],
        ].map(p => [p[0] * tx, p[1] * ty]);
      if (f.mirror) src.reverse();
      triangle(ctx, img, [src[0], src[1], src[2]], [dst[0], dst[1], dst[2]]);
      triangle(ctx, img, [src[0], src[2], src[3]], [dst[0], dst[2], dst[3]]);
    } else {
      ctx.beginPath();
      ctx.moveTo(...dst[0]);
      dst.slice(1).forEach(p => ctx.lineTo(...p));
      ctx.closePath();
      ctx.fillStyle = `rgb(${Math.round(155 * f.shade)},${Math.round(170 * f.shade)},${Math.round(185 * f.shade)})`;
      ctx.fill();
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 0.25;
      ctx.stroke();
    }
  }
  ctx.restore();
  return {
    bounds: {
      x: ox + minX * scale,
      y: oy + minY * scale,
      w: (maxX - minX) * scale,
      h: (maxY - minY) * scale,
    },
    rect,
    clip: options.clip,
    scale,
    camera: { x: ox, y: oy },
    faces: projected.length,
  };
}

export function entityRect(n) {
  if (
    ![
      'hud_player_renderer',
      'live_player_renderer',
      'paper_doll_renderer',
      'live_horse_renderer',
      'horse_renderer',
      'actor_portrait_renderer',
    ].includes(n.value.renderer)
  )
    return null;
  if (n.value.renderer === 'paper_doll_renderer') {
    const scale = Math.min(n.w / 18, n.h / 34);
    return { x: n.x + (n.w - 18 * scale) / 2, y: n.y + (n.h - 34 * scale) / 2, w: 18 * scale, h: 34 * scale };
  }
  if (n.value.renderer === 'hud_player_renderer')
    return { x: n.x + (n.w - 18) / 2, y: n.y + (n.h - 34) / 2, w: 18, h: 34 };
  return { x: n.x, y: n.y, w: Math.max(1, n.w), h: Math.max(1, n.h) };
}
