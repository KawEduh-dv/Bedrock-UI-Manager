const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

// What the screen no longer shows stays here for whoever has to diagnose it: the code and the raw
// text of each failure. Never the content of a file, and never the person's home folder.
class TechnicalLog {
  constructor(file, { home = os.homedir(), limit = 512 * 1024 } = {}) {
    this.file = file;
    this.limit = limit;
    this.home = new RegExp(home.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&').replace(/\\\\/g, '[\\\\/]'), 'gi');
    this.pending = Promise.resolve();
  }
  clean(text) {
    return String(text ?? '')
      .replace(this.home, '~')
      .slice(0, 4000);
  }
  // Logging must never become the next failure, so nothing here reaches the caller.
  write(area, error) {
    const line =
      JSON.stringify({
        time: new Date().toISOString(),
        area,
        code: error?.code,
        syscall: error?.syscall,
        message: this.clean(error?.message ?? error),
        stack: this.clean(error?.stack),
      }) + '\n';
    this.pending = this.pending.then(() => this.append(line)).catch(() => {});
    return this.pending;
  }
  async append(line) {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    const size = await fs.stat(this.file).then(
      stat => stat.size,
      () => 0,
    );
    if (size + line.length > this.limit) await fs.rename(this.file, this.file + '.1');
    await fs.appendFile(this.file, line);
  }
}
module.exports = { TechnicalLog };
