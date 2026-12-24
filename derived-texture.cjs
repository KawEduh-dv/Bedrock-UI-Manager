const fs = require('node:fs/promises'),
  path = require('node:path'),
  { randomUUID } = require('node:crypto');
const { within } = require('./io.cjs');
const { textureOutputPath } = require('./texture-output-path.mjs');
function validateTexture({ png, metadata }) {
  if (
    typeof png !== 'string' ||
    !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(png) ||
    png.length > 32 * 1024 * 1024
  )
    throw Error('PNG inválido ou muito grande.');
  const bytes = Buffer.from(png.slice(png.indexOf(',') + 1), 'base64');
  if (
    bytes.length < 33 ||
    !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
    bytes.subarray(12, 16).toString() !== 'IHDR'
  )
    throw Error('Cabeçalho PNG inválido.');
  const width = bytes.readUInt32BE(16),
    height = bytes.readUInt32BE(20);
  if (!width || !height || width > 4096 || height > 4096) throw Error('PNG excede 4096 px.');
  let sidecar;
  if (metadata !== undefined) {
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata))
      throw Error('Metadados de textura inválidos.');
    // Metadata with nothing in it says nothing: the file would only be clutter in the pack.
    if (Object.keys(metadata).length) sidecar = JSON.stringify(metadata, null, 2) + '\n';
    if (sidecar && Buffer.byteLength(sidecar) > 512 * 1024) throw Error('Metadados maiores que 512 KiB.');
    for (const [key, value] of Object.entries(metadata))
      if (['nineslice_size', 'base_size'].includes(key)) {
        const values = typeof value === 'number' ? [value] : value,
          valid =
            Array.isArray(values) &&
            (['base_size'].includes(key) ? values.length === 2 : [1, 2, 4].includes(values.length)) &&
            values.every(v => Number.isFinite(v) && v >= (key === 'base_size' ? 1 : 0));
        if (!valid) throw Error('Metadados nine-slice inválidos.');
      }
  }
  return { bytes, sidecar, width, height };
}
async function writeDerivedTexture(root, request) {
  const validated = validateTexture(request),
    physical = await fs.realpath(root),
    relative = textureOutputPath(request.relative) || 'textures/studio_generated/texture_' + randomUUID(),
    file = path.join(physical, relative + '.png'),
    json = path.join(physical, relative + '.json'),
    dir = path.dirname(file);
  if (!within(physical, file)) throw Error('Destino inválido.');
  let parent = dir;
  while (true) {
    try {
      if (!within(physical, await fs.realpath(parent))) throw Error('Destino externo ao pack.');
      break;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      const next = path.dirname(parent);
      if (next === parent) throw error;
      parent = next;
    }
  }
  await fs.mkdir(dir, { recursive: true });
  if (!within(physical, await fs.realpath(dir))) throw Error('Destino externo ao pack.');
  // Even without metadata: a sidecar already at that path would silently describe the new image.
  if (request.metadata !== undefined)
    try {
      await fs.lstat(json);
      throw Error('Já existe um arquivo neste caminho. Escolha outro nome.');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  try {
    await fs.writeFile(file, validated.bytes, { flag: 'wx' });
  } catch (error) {
    if (error.code === 'EEXIST') throw Error('Já existe uma imagem neste caminho. Escolha outro nome.');
    throw error;
  }
  try {
    if (validated.sidecar) await fs.writeFile(json, validated.sidecar, { flag: 'wx' });
  } catch (error) {
    await fs.unlink(file);
    throw error;
  }
  return {
    texture: relative,
    destination: physical,
    width: validated.width,
    height: validated.height,
    metadata: request.metadata,
  };
}
module.exports = { writeDerivedTexture, validateTexture };
