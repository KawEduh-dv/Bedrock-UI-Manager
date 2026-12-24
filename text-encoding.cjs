const { isUtf8 } = require('node:buffer');
// The byte-order mark belongs to the file, never to the text in the editor. Every
// reader agrees on that, so the check before a save compares like with like and
// an editor that drops the mark (Monaco does) cannot change the file's encoding.
const MARKS = {
  'utf-8-bom': Buffer.from([0xef, 0xbb, 0xbf]),
  'utf-16le': Buffer.from([0xff, 0xfe]),
  'utf-16be': Buffer.from([0xfe, 0xff]),
};
const hasMark = (bytes, encoding) => bytes.subarray(0, MARKS[encoding].length).equals(MARKS[encoding]);
const withoutMark = text => (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
const sameText = (a, b) => withoutMark(a) === withoutMark(b);
function decodeUtf16(bytes, encoding) {
  const body = bytes.subarray(MARKS[encoding].length);
  if (body.length % 2) return null;
  const text = (encoding === 'utf-16be' ? Buffer.from(body).swap16() : body).toString('utf16le');
  return text.isWellFormed() ? text : null;
}
function identify(bytes) {
  // FF FE 00 00 opens UTF-32, which also starts with the UTF-16 mark.
  if (hasMark(bytes, 'utf-16le') && !(bytes[2] === 0 && bytes[3] === 0))
    return { encoding: 'utf-16le', text: decodeUtf16(bytes, 'utf-16le') };
  if (hasMark(bytes, 'utf-16be')) return { encoding: 'utf-16be', text: decodeUtf16(bytes, 'utf-16be') };
  if (!isUtf8(bytes)) return { encoding: null, text: null };
  return {
    encoding: hasMark(bytes, 'utf-8-bom') ? 'utf-8-bom' : 'utf-8',
    text: withoutMark(bytes.toString('utf8')),
  };
}
function encodeText(text, encoding = 'utf-8') {
  const body = withoutMark(text);
  if (encoding === 'utf-16le') return Buffer.concat([MARKS[encoding], Buffer.from(body, 'utf16le')]);
  if (encoding === 'utf-16be') return Buffer.concat([MARKS[encoding], Buffer.from(body, 'utf16le').swap16()]);
  const data = Buffer.from(body, 'utf8');
  return encoding === 'utf-8-bom' ? Buffer.concat([MARKS[encoding], data]) : data;
}
// `lossless` is the only promise a save relies on: encoding the text again gives
// these exact bytes. Anything else is shown for reading and never written back.
function decodeText(bytes) {
  const { encoding, text } = identify(bytes);
  if (text !== null && encodeText(text, encoding).equals(bytes)) return { text, encoding, lossless: true };
  return { text: text ?? bytes.toString('utf8'), encoding: null, lossless: false };
}
module.exports = { decodeText, encodeText, sameText };
