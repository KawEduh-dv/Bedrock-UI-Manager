// Shared by the source renderer and the prepared native renderer.
// Keep all locale keys available while decoding dictionaries only on access.
export function createLanguageCatalog(parse) {
  return new class extends Map {
    constructor() { super(); this.layers = new Map(); this.builds = 0; }
    addLayer(locale, text) {
      const cached = super.get(locale);
      if (cached !== undefined) this.layers.set(locale, [{value: cached}]);
      if (!this.layers.has(locale)) this.layers.set(locale, []);
      this.layers.get(locale).push({text});
      super.set(locale, undefined);
      return this;
    }
    get(locale) {
      let value = super.get(locale);
      if (value === undefined && this.layers.has(locale)) {
        value = {};
        for (const layer of this.layers.get(locale)) {
          value = {...value, ...(layer.value ?? parse(layer.text))};
        }
        super.set(locale, value);
        this.builds++;
      }
      return value;
    }
    set(locale, value) { this.layers.delete(locale); return super.set(locale, value); }
    delete(locale) { this.layers.delete(locale); return super.delete(locale); }
    clear() { this.layers.clear(); super.clear(); }
    *values() { for (const key of super.keys()) yield this.get(key); }
    *entries() { for (const key of super.keys()) yield [key, this.get(key)]; }
    [Symbol.iterator]() { return this.entries(); }
    forEach(callback, receiver) { for (const key of super.keys()) callback.call(receiver, this.get(key), key, this); }
  }();
}
