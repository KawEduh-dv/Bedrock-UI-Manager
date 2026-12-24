// Lê os nomes gravados dentro de um arquivo de fonte (TTF, OTF, WOFF e WOFF2) sem dependência externa.
// Serve para reconhecer a fonte que a pessoa adiciona e para a guarda que barra fonte proprietária
// no pacote. Só a tabela name interessa, então nada de glifos é decodificado.
const zlib = require('node:zlib');

const NAME_INDEX = 5,
  GLYF_INDEX = 10,
  LOCA_INDEX = 11;
const MAX_NAME_TABLE = 4 * 1024 * 1024;

function fontFormat(bytes) {
  if (bytes.length < 12) return null;
  const signature = bytes.toString('latin1', 0, 4);
  if (signature === 'wOF2') return 'woff2';
  if (signature === 'wOFF') return 'woff';
  if (signature === 'OTTO') return 'otf';
  if (signature === 'true' || bytes.readUInt32BE(0) === 0x00010000) return 'ttf';
  return null;
}

function readNameTable(table) {
  const names = {},
    count = table.readUInt16BE(2),
    base = table.readUInt16BE(4);
  for (let index = 0; index < count; index++) {
    const row = 6 + index * 12;
    if (row + 12 > table.length) break;
    const platform = table.readUInt16BE(row),
      language = table.readUInt16BE(row + 4),
      id = table.readUInt16BE(row + 6),
      length = table.readUInt16BE(row + 8),
      offset = table.readUInt16BE(row + 10),
      raw = table.subarray(base + offset, base + offset + length);
    const unicode = platform === 0 || platform === 3,
      text = unicode
        ? Buffer.from(raw.subarray(0, raw.length & ~1))
            .swap16()
            .toString('utf16le')
        : raw.toString('latin1');
    // O inglês americano é a referência, e os outros idiomas só preenchem o que faltar.
    if (names[id] === undefined || (platform === 3 && language === 0x409)) names[id] = text;
  }
  return names;
}

function sfntName(bytes) {
  const tables = bytes.readUInt16BE(4);
  for (let index = 0; index < tables; index++) {
    const row = 12 + index * 16;
    if (bytes.toString('latin1', row, row + 4) === 'name') {
      const offset = bytes.readUInt32BE(row + 8),
        length = bytes.readUInt32BE(row + 12);
      return bytes.subarray(offset, offset + length);
    }
  }
  return null;
}

function woffName(bytes) {
  const tables = bytes.readUInt16BE(12);
  for (let index = 0; index < tables; index++) {
    const row = 44 + index * 20;
    if (bytes.toString('latin1', row, row + 4) === 'name') {
      const offset = bytes.readUInt32BE(row + 4),
        compressed = bytes.readUInt32BE(row + 8),
        original = bytes.readUInt32BE(row + 12),
        data = bytes.subarray(offset, offset + compressed);
      return compressed < original ? zlib.inflateSync(data, { maxOutputLength: MAX_NAME_TABLE }) : data;
    }
  }
  return null;
}

function woff2Name(bytes) {
  const tables = bytes.readUInt16BE(12),
    compressedLength = bytes.readUInt32BE(20),
    cursor = { at: 48 };
  if (bytes.toString('latin1', 4, 8) === 'ttcf') throw Error('Coleção de fontes não é aceita.');
  const base128 = () => {
    let value = 0;
    for (let step = 0; step < 5; step++) {
      const byte = bytes[cursor.at++];
      value = value * 128 + (byte & 127);
      if (!(byte & 128)) return value;
    }
    throw Error('WOFF2 inválido.');
  };
  let offset = 0,
    found = null;
  for (let table = 0; table < tables; table++) {
    const flags = bytes[cursor.at++],
      known = flags & 63,
      transform = flags >> 6;
    if (known === 63) cursor.at += 4;
    let length = base128();
    // glyf e loca usam o inverso das outras tabelas: a versão 0 é a transformada.
    const transformed = known === GLYF_INDEX || known === LOCA_INDEX ? transform === 0 : transform !== 0;
    if (transformed) length = base128();
    if (known === NAME_INDEX) found = { offset, length };
    offset += length;
  }
  if (!found) return null;
  const data = zlib.brotliDecompressSync(bytes.subarray(cursor.at, cursor.at + compressedLength), {
    maxOutputLength: 256 * 1024 * 1024,
  });
  return data.subarray(found.offset, found.offset + found.length);
}

// Devolve { format, names } ou lança erro quando os bytes não são uma fonte legível.
function readFontNames(bytes) {
  const format = fontFormat(bytes);
  if (!format) throw Error('Não é um arquivo de fonte.');
  const table = format === 'woff2' ? woff2Name(bytes) : format === 'woff' ? woffName(bytes) : sfntName(bytes);
  return { format, names: table ? readNameTable(table) : {} };
}

module.exports = { fontFormat, readFontNames };
