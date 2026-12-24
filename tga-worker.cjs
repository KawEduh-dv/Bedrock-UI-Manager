const { parentPort } = require('node:worker_threads');
const { tgaToPNG } = require('./tga.cjs');
parentPort.on('message', ({ id, bytes }) => {
  try {
    parentPort.postMessage({ id, base64: tgaToPNG(bytes).toString('base64') });
  } catch (error) {
    parentPort.postMessage({ id, error: error.message });
  }
});
