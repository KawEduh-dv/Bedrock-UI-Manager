const { deflateSync } = require('node:zlib');
// Decode bounded TGA pixel data locally; imported files are never executed.
function tgaToPNG(bytes) {
  const b = Buffer.from(bytes);
  if (b.length < 18) throw Error('TGA truncado.');
  const type = b[2],
    width = b.readUInt16LE(12),
    height = b.readUInt16LE(14),
    depth = b[16],
    descriptor = b[17];
  if (b[1] || ![2, 3, 10, 11].includes(type) || descriptor & 192)
    throw Error('Tipo TGA não suportado (use true-color ou grayscale, sem interleave).');
  const gray = type === 3 || type === 11,
    rle = type >= 10,
    stride = depth / 8;
  if (!width || !height || width * height > 16777216 || !(gray ? [8, 16] : [16, 24, 32]).includes(depth))
    throw Error('Dimensões ou profundidade TGA inválidas.');
  const pixels = Buffer.alloc(width * height * 4);
  let cursor = 18 + b[0],
    index = 0;
  const pixel = () => {
    if (cursor + stride > b.length) throw Error('Pixels TGA truncados.');
    let rgba;
    if (gray) rgba = [b[cursor], b[cursor], b[cursor], depth === 16 ? b[cursor + 1] : 255];
    else if (depth === 16) {
      const v = b.readUInt16LE(cursor);
      rgba = [
        Math.round((((v >> 10) & 31) * 255) / 31),
        Math.round((((v >> 5) & 31) * 255) / 31),
        Math.round(((v & 31) * 255) / 31),
        descriptor & 15 ? (v & 32768 ? 255 : 0) : 255,
      ];
    } else
      rgba = [b[cursor + 2], b[cursor + 1], b[cursor], depth === 32 && descriptor & 15 ? b[cursor + 3] : 255];
    cursor += stride;
    return rgba;
  };
  const put = rgba => {
    const x = index % width,
      y = Math.floor(index / width),
      dx = descriptor & 16 ? width - 1 - x : x,
      dy = descriptor & 32 ? y : height - 1 - y;
    pixels.set(rgba, (dy * width + dx) * 4);
    index++;
  };
  while (index < width * height) {
    if (!rle) {
      put(pixel());
      continue;
    }
    if (cursor >= b.length) throw Error('Pacote TGA truncado.');
    const packet = b[cursor++],
      count = (packet & 127) + 1;
    if (index + count > width * height) throw Error('Pacote TGA excede as dimensões.');
    if (packet & 128) {
      const value = pixel();
      for (let n = 0; n < count; n++) put(value);
    } else for (let n = 0; n < count; n++) put(pixel());
  }
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++)
    pixels.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  const crc = data => {
    let c = 0xffffffff;
    for (const byte of data) {
      c ^= byte;
      for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (name, data) => {
    const tag = Buffer.from(name),
      size = Buffer.alloc(4),
      sum = Buffer.alloc(4);
    size.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc(Buffer.concat([tag, data])));
    return Buffer.concat([size, tag, data, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
module.exports = { tgaToPNG };
