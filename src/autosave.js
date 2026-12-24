export class AutoSave {
  constructor(host) {
    this.host = host;
    this.failed = new WeakMap();
    this.running = false;
    this.configure({});
  }
  configure(values) {
    this.values = values;
    clearInterval(this.timer);
    this.timer = null;
    if (values.autoSave && values.autoSaveFiles)
      this.timer = setInterval(() => void this.flush(), Math.max(5, values.autoSaveInterval || 30) * 1000);
  }
  async flush() {
    if (this.running || !this.values.autoSave || !this.values.autoSaveFiles || this.host.busy?.()) return [];
    this.running = true;
    const results = [];
    try {
      for (const document of [...this.host.documents()]) {
        if (
          !document.path ||
          !document.dirty ||
          !document.valid ||
          document.readOnly ||
          document.training ||
          document.externalConflict ||
          document.recovered ||
          this.host.saving?.(document) ||
          (this.failed.get(document)?.text === document.text &&
            this.failed.get(document)?.expected === document.saved)
        )
          continue;
        const text = document.text,
          expected = document.saved;
        // The new base is written inside the turn: a save waiting for it reads the document next.
        const write = async () => {
          const result = await this.host.write(document, text, expected);
          if (result) document.saved = text;
          return result;
        };
        try {
          const result = await (this.host.turn?.(document, text, write) ?? write());
          if (!result) continue;
          this.failed.delete(document);
          results.push({ document, text, path: result.path });
          await this.host.saved?.(document, result);
        } catch (error) {
          this.failed.set(document, { text, expected });
          this.host.error?.(document, error);
        }
      }
      return results;
    } finally {
      this.running = false;
    }
  }
  dispose() {
    clearInterval(this.timer);
    this.timer = null;
  }
}
