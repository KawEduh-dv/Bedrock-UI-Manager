import { Registry } from './model.js';
import { layout } from './layout.js';
import { Preview } from './renderer.js';

// Isolated, on-demand scene. It shares only the resource cache with the project.
export class PresetPreview {
  constructor(parent, host) {
    this.host = host;
    this.generation = 0;
    this.element = document.createElement('figure');
    this.element.className = 'vanilla-preset-preview';
    this.canvas = document.createElement('canvas');
    this.canvas.ariaLabel = 'Prévia visual do preset vanilla';
    this.caption = document.createElement('figcaption');
    this.caption.setAttribute('role', 'status');
    this.element.append(this.canvas, this.caption);
    parent.append(this.element);
    this.preview = new Preview(this.canvas, host.assets);
  }
  async show(preset, value) {
    const generation = ++this.generation;
    this.caption.textContent = 'Preparando prévia…';
    try {
      const data = {
          namespace: 'studio_preset_preview',
          main: {
            type: 'panel',
            size: [320, 180],
            controls: [
              {
                ['sample@' + preset.ref]: {
                  ...structuredClone(value),
                  anchor_from: 'center',
                  anchor_to: 'center',
                  offset: [0, 0],
                },
              },
            ],
          },
        },
        registry = new Registry();
      registry.set([...this.host.registry.documents, data]);
      const scene = layout(data, 'main', registry, 320, 180, this.host.globals?.() || {});
      this.scene = scene;
      const paint = () => {
        if (generation !== this.generation) return;
        this.preview.draw(scene, {
          width: 320,
          height: 180,
          zoom: 1,
          grid: true,
          debug: false,
          clean: false,
          quality: 'auto',
          overlays: false,
        });
      };
      paint();
      const textures = [
        ...new Set(
          scene.items
            .filter(n => !n.hidden)
            .flatMap(n => [
              n.value.texture,
              ...(n.value.type === 'custom' ? this.preview.customTextures(n) : []),
            ])
            .filter(v => typeof v === 'string' && !v.startsWith('$') && !v.startsWith('#')),
        ),
      ];
      for (let i = 0; i < Math.min(textures.length, 48); i += 8) {
        await Promise.allSettled(textures.slice(i, i + 8).map(texture => this.host.assets.load(texture)));
        if (generation !== this.generation) return;
      }
      paint();
      const missing = textures.filter(t => !this.host.assets.images.get(t)?.naturalWidth).length;
      this.caption.textContent =
        'Prévia isolada · centralizada para inspeção' +
        (missing ? ' · ' + missing + ' textura(s) indisponível(is)' : '') +
        ' · dados e renderers do jogo podem diferir.';
    } catch (error) {
      if (generation === this.generation) {
        this.canvas.getContext('2d').clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.caption.textContent = 'Prévia indisponível: ' + error.message;
      }
    }
  }
  clear() {
    this.generation++;
    this.scene = null;
    this.canvas.getContext('2d').clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.caption.textContent = 'Carregue a definição vanilla para visualizar este preset.';
  }
  dispose() {
    this.clear();
    this.element.remove();
  }
}
