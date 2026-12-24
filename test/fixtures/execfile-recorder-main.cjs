// Abre o main.cjs real com o execFile gravado e nada executado: o teste vê cada tentativa de chamar o
// PowerShell sem tocar na instalação do Minecraft.
//
//   STUDIO_TEST_MAIN       caminho do main.cjs
//   STUDIO_TEST_GAME_ROOT  pasta que faz o papel do jogo instalado; vazio simula o jogo ausente
const childProcess = require('node:child_process');
const fs = require('node:fs');

// WAV PCM mono de 16 bits com 2 amostras: o menor arquivo que o decodeAudioData aceita.
function tinyWav() {
  const bytes = Buffer.alloc(48);
  bytes.write('RIFF', 0);
  bytes.writeUInt32LE(40, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(8000, 24);
  bytes.writeUInt32LE(16000, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(4, 40);
  return bytes;
}

const calls = [];
globalThis.__execCalls = calls;
childProcess.execFile = function (file, args, ...rest) {
  const callback = rest.reverse().find(value => typeof value === 'function'),
    decoding = args.includes('-File');
  calls.push({ file, args: args.slice(0, 6), at: Math.round(process.uptime() * 1000) });
  if (decoding) fs.writeFileSync(args[args.indexOf('-Destination') + 1], tinyWav());
  const stdout = decoding ? '' : process.env.STUDIO_TEST_GAME_ROOT || '';
  process.nextTick(() => callback(null, { stdout, stderr: '' }));
  return { on() {}, once() {}, kill() {} };
};
require(process.env.STUDIO_TEST_MAIN);
