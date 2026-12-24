// Capture only the already-painted preview canvas. Never read the desktop,
// resolve JSON, render another scene or request textures for a thumbnail.
export class RecentSnapshots {
  constructor(host) {
    this.host = host;
    this.images = new Map();
    this.pending = false;
    this.metrics = { captured: 0, written: 0, unchanged: 0 };
    this.timer = setInterval(() => this.capture().catch(() => {}), 30000);
  }
  async capture(file = this.host.document()?.path) {
    const owner = this.host.document(),
      canvas = this.host.canvas();
    if (
      this.pending ||
      !file ||
      !owner?.valid ||
      document.hidden ||
      !canvas?.width ||
      !canvas.height ||
      !canvas.getClientRects().length ||
      this.host.hidden?.()
    )
      return false;
    this.pending = true;
    try {
      const reduced = document.createElement('canvas'),
        scale = Math.min(240 / canvas.width, 150 / canvas.height, 1);
      reduced.width = Math.max(1, Math.round(canvas.width * scale));
      reduced.height = Math.max(1, Math.round(canvas.height * scale));
      reduced.getContext('2d').drawImage(canvas, 0, 0, reduced.width, reduced.height);
      const pixels = new Uint32Array(
        reduced.getContext('2d').getImageData(0, 0, reduced.width, reduced.height).data.buffer,
      );
      let hash = 2166136261;
      for (const pixel of pixels) hash = Math.imul(hash ^ pixel, 16777619);
      const signature = reduced.width + 'x' + reduced.height + ':' + (hash >>> 0);
      if (this.images.get(file)?.signature === signature) {
        this.metrics.unchanged++;
        return false;
      }
      const blob = await new Promise(resolve => reduced.toBlob(resolve, 'image/webp', 0.65));
      if (!blob || this.host.document() !== owner) return false;
      const image = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      this.metrics.captured++;
      if (this.images.get(file)?.image === image) {
        this.metrics.unchanged++;
        return false;
      }
      await this.host.store(file, image);
      this.images.delete(file);
      this.images.set(file, { image, signature });
      while (this.images.size > 40) this.images.delete(this.images.keys().next().value);
      this.metrics.written++;
      return true;
    } finally {
      this.pending = false;
    }
  }
  dispose() {
    clearInterval(this.timer);
  }
}
