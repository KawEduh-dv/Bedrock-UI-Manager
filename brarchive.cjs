// Read-only v1 resource container reader. Format reference:
// https://github.com/bedrock-crustaceans/brarchive/blob/main/FORMAT.md
// No executable code is run and no archive path is written here.
const { safeName } = require('./archive.cjs');
const fs = require('node:fs/promises');
function parseIndex(bytes, fileSize) {
  if (bytes.length < 16 || !Number.isSafeInteger(fileSize) || fileSize < 16)
    throw Error('Tamanho inválido de brarchive.');
  if (bytes.readBigUInt64LE(0) !== 0x267052a0b125277dn || bytes.readUInt32LE(12) !== 1)
    throw Error('Formato brarchive não suportado.');
  const count = bytes.readUInt32LE(8),
    base = 16 + count * 256;
  if (count > 40000 || base > bytes.length || base > fileSize)
    throw Error('Índice brarchive inválido ou truncado.');
  const entries = [],
    names = new Set();
  for (let i = 0; i < count; i++) {
    const descriptor = 16 + i * 256,
      length = bytes[descriptor];
    if (!length || length > 247) throw Error('Nome inválido no brarchive.');
    const nameBytes = bytes.subarray(descriptor + 1, descriptor + 1 + length),
      name = nameBytes.toString('utf8');
    if (!Buffer.from(name, 'utf8').equals(nameBytes)) throw Error('Nome brarchive não é UTF-8 válido.');
    const relative = safeName(name),
      key = relative.toLowerCase();
    if (names.has(key)) throw Error('Nome duplicado no brarchive: ' + relative);
    names.add(key);
    const offset = bytes.readUInt32LE(descriptor + 248),
      size = bytes.readUInt32LE(descriptor + 252);
    if (base + offset > fileSize || size > fileSize - base - offset)
      throw Error('Conteúdo brarchive fora do arquivo: ' + relative);
    entries.push({ name: relative, offset: base + offset, size, stub: size === 0 });
  }
  return entries;
}
function readBrarchive(input) {
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (bytes.length > 64 * 1024 * 1024) throw Error('Tamanho inválido de brarchive.');
  return parseIndex(bytes, bytes.length).map(({ offset, size, ...entry }) => ({
    ...entry,
    bytes: bytes.subarray(offset, offset + size),
  }));
}
async function readExactly(handle, bytes, position) {
  let total = 0;
  while (total < bytes.length) {
    const result = await handle.read(bytes, total, bytes.length - total, position + total);
    if (!result.bytesRead) throw Error('brarchive truncado durante a leitura.');
    total += result.bytesRead;
  }
  return bytes;
}
async function readBrarchiveIndex(file) {
  const handle = await fs.open(file, 'r');
  try {
    const stat = await handle.stat(),
      header = await readExactly(handle, Buffer.alloc(16), 0);
    if (header.readBigUInt64LE(0) !== 0x267052a0b125277dn || header.readUInt32LE(12) !== 1)
      throw Error('Formato brarchive não suportado.');
    const count = header.readUInt32LE(8),
      base = 16 + count * 256;
    if (count > 40000 || base > stat.size) throw Error('Índice brarchive inválido ou truncado.');
    const index = Buffer.alloc(base);
    header.copy(index);
    await readExactly(handle, index.subarray(16), 16);
    return parseIndex(index, stat.size);
  } finally {
    await handle.close();
  }
}
async function readBrarchiveEntry(file, entry) {
  if (
    !Number.isSafeInteger(entry.offset) ||
    entry.offset < 16 ||
    !Number.isSafeInteger(entry.size) ||
    entry.size < 0 ||
    entry.size > 64 * 1048576
  )
    throw Error('Recurso brarchive excede limites.');
  const handle = await fs.open(file, 'r');
  try {
    const stat = await handle.stat();
    if (entry.offset + entry.size > stat.size) throw Error('Recurso brarchive fora do arquivo.');
    return await readExactly(handle, Buffer.alloc(entry.size), entry.offset);
  } finally {
    await handle.close();
  }
}
module.exports = { readBrarchive, readBrarchiveIndex, readBrarchiveEntry };
