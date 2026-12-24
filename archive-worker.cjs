const { parentPort, workerData } = require('node:worker_threads');
require('./archive.cjs')
  .extractArchive(workerData.file, workerData.parent)
  .then(
    result => parentPort.postMessage({ result }),
    error => parentPort.postMessage({ error: error.message, code: error.code, syscall: error.syscall }),
  );
