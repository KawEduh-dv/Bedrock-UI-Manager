export class ScenarioTransactions {
  constructor(host) {
    this.host = host;
    this.revision = 0;
    this.records = [];
  }
  cancel() {
    this.revision++;
    this.controller?.abort();
  }
  async run(name, prepare, apply) {
    const version = ++this.revision;
    this.controller?.abort();
    const controller = (this.controller = new AbortController()),
      document = this.host.document(),
      data = document.data,
      start = performance.now(),
      record = { name, status: 'preparing', phases: {} };
    let snapshot, initialMetrics;
    const valid = () =>
      !controller.signal.aborted &&
      version === this.revision &&
      this.host.document() === document &&
      document.data === data;
    try {
      initialMetrics = this.host.metrics?.();
      snapshot = this.host.capture();
      const before = performance.now(),
        prepared = await prepare({ signal: controller.signal });
      record.phases.prepareMs = performance.now() - before;
      if (!valid()) {
        record.status = 'cancelled';
        return false;
      }
      this.host.resetInteraction();
      const commit = performance.now();
      apply(prepared);
      record.phases.applyMs = performance.now() - commit;
      await this.host.commit({ isCurrent: valid });
      if (!valid()) {
        record.status = 'cancelled';
        return false;
      }
      record.status = 'committed';
      return true;
    } catch (error) {
      record.status = 'failed';
      record.error = String(error.message || error);
      if (valid() && snapshot !== undefined) {
        this.host.restore(snapshot);
        this.host.resetInteraction();
        try {
          await this.host.commit({ isCurrent: valid });
        } catch (recovery) {
          record.recoveryError = String(recovery.message || recovery);
        }
      }
      this.host.error(error);
      return false;
    } finally {
      record.elapsedMs = performance.now() - start;
      try {
        record.metrics = this.host.metrics?.();
        record.delta = Object.fromEntries(
          Object.entries(record.metrics || {})
            .filter(([, v]) => typeof v === 'number')
            .map(([k, v]) => [k, v - (initialMetrics?.[k] || 0)]),
        );
      } catch {}
      this.records.push(record);
      if (this.records.length > 40) this.records.shift();
      if (version === this.revision) this.host.release?.();
    }
  }
}
