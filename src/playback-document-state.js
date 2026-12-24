import { replacePlayback } from './playback-running.js';

// Playback belongs to a document, just like simulation values. Hidden documents
// retain their transport position/events but never keep an animation loop running.
export class PlaybackDocumentState {
  constructor(playback) {
    this.playback = playback;
    this.defaults = structuredClone({ ...playback, running: false });
    this.states = new WeakMap();
    this.current = null;
  }
  setDocument(document) {
    if (this.current === document) return false;
    if (this.current) this.states.set(this.current, structuredClone({ ...this.playback, running: false }));
    const next = structuredClone(this.states.get(document) || this.defaults);
    replacePlayback(this.playback, { ...next, running: false });
    this.current = document;
    return true;
  }
}
