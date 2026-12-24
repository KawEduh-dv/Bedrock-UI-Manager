// Controller state is independent from authored keyframes and scene geometry.
export class AnimationController {
  constructor() {
    this.instances = new Map();
    this.serial = 0;
  }

  play(id, clip, { priority = 0, group = id, interrupt = true, transition = 0 } = {}) {
    if (!(clip.duration >= 0) || !Number.isFinite(clip.duration))
      throw Error('Duração de animação inválida.');
    if (!(transition >= 0) || !Number.isFinite(transition)) throw Error('Transição de animação inválida.');
    let previous;
    if (interrupt) {
      const interrupted = [...this.instances.values()].filter(instance => instance.group === group);
      if (interrupted.some(instance => instance.priority > priority)) return false;
      for (const instance of interrupted) {
        previous = instance;
        this.instances.delete(instance.id);
      }
    }
    this.instances.set(id, {
      id,
      clip,
      priority,
      group,
      time: 0,
      state: 'playing',
      serial: ++this.serial,
      transition,
      transitionTime: 0,
      previous,
    });
    return true;
  }

  pause(id) {
    const instance = this.instances.get(id);
    if (instance?.state === 'playing') instance.state = 'paused';
  }

  resume(id) {
    const instance = this.instances.get(id);
    if (instance?.state === 'paused') instance.state = 'playing';
  }

  seek(id, time) {
    if (!Number.isFinite(time)) throw Error('Tempo de animação inválido.');
    const instance = this.instances.get(id);
    if (!instance) return;
    instance.time = Math.max(0, time);
    instance.previous = undefined;
    instance.transitionTime = instance.transition;
    if (instance.state === 'finished') instance.state = 'paused';
  }

  reset(id) {
    const instance = this.instances.get(id);
    if (!instance) return;
    instance.time = 0;
    instance.state = 'stopped';
    instance.previous = undefined;
    instance.transitionTime = 0;
  }

  advance(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) throw Error('Intervalo de animação inválido.');
    for (const instance of this.instances.values()) {
      if (instance.state !== 'playing') continue;
      instance.time += seconds;
      instance.transitionTime += seconds;
      if (instance.transitionTime >= instance.transition) instance.previous = undefined;
      if (!instance.clip.loop && instance.time >= instance.clip.duration) {
        instance.time = instance.clip.duration;
        instance.state = 'finished';
      }
    }
  }

  remove(id) {
    this.instances.delete(id);
  }
  clear() {
    this.instances.clear();
  }

  layers() {
    return [...this.instances.values()].sort((a, b) => a.priority - b.priority || a.serial - b.serial);
  }
}

// The inspector owns edited channels temporarily. Other channels keep playing.
export function composeAnimationLayers(layers) {
  const properties = new Map();
  const priorities = new Map();
  for (const { target, values, priority = 0 } of layers) {
    if (!properties.has(target)) {
      properties.set(target, {});
      priorities.set(target, new Map());
    }
    const assigned = priorities.get(target);
    for (const [property, value] of Object.entries(values)) {
      if (assigned.has(property) && assigned.get(property) > priority) continue;
      properties.get(target)[property] = value;
      assigned.set(property, priority);
    }
  }
  return properties;
}
