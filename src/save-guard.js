// Clicking Save twice must not write twice, and saves of one document wait for each other:
// the document alone knows what the disk holds, and it only knows after the answer.
const sameRequest = (a, b) =>
  a.text === b.text && a.copy === b.copy && a.original === b.original && a.mode === b.mode;
export class SaveGuard {
  constructor() {
    this.running = new WeakMap();
  }
  saving(target) {
    return this.running.has(target);
  }
  run(target, request, write) {
    const current = this.running.get(target);
    if (current && sameRequest(current, request)) return current.task;
    const entry = { ...request };
    this.running.set(target, entry);
    entry.task = (async () => {
      try {
        if (current) await current.task.catch(() => {});
        return await write();
      } finally {
        if (this.running.get(target) === entry) this.running.delete(target);
      }
    })();
    return entry.task;
  }
}
