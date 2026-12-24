import test from 'node:test';
import assert from 'node:assert/strict';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';

// FID-14: alvos de binding usados nos samples oficiais chegam à propriedade do controle.
test('#grayscale, #font_type, #font_scale_factor, #text_alignment e #nineslice_size viram propriedade', () => {
  const data = {
    namespace: 'fid14',
    main: {
      type: 'panel',
      size: [100, 100],
      controls: [
        {
          icon: {
            type: 'image',
            texture: 'textures/ui/x',
            size: [10, 10],
            property_bag: { '#is_locked': true, '#border': 4 },
            bindings: [
              { binding_type: 'view', source_property_name: '(#is_locked)', target_property_name: '#grayscale' },
              { binding_type: 'view', source_property_name: '(#border)', target_property_name: '#nineslice_size' },
            ],
          },
        },
        {
          caption: {
            type: 'label',
            text: 'Oi',
            property_bag: { '#font': 'MinecraftTen', '#scale': 2, '#align': 'right' },
            bindings: [
              { binding_type: 'view', source_property_name: '(#font)', target_property_name: '#font_type' },
              { binding_type: 'view', source_property_name: '(#scale)', target_property_name: '#font_scale_factor' },
              { binding_type: 'view', source_property_name: '(#align)', target_property_name: '#text_alignment' },
            ],
          },
        },
      ],
    },
  };
  const scene = layout(data, 'main', new Registry([data]), 100, 100);
  const icon = scene.items.find((n) => n.runtimeName === 'icon').value,
    caption = scene.items.find((n) => n.runtimeName === 'caption').value;
  assert.equal(icon.grayscale, true);
  assert.equal(icon.nineslice_size, 4);
  assert.equal(caption.font_type, 'MinecraftTen');
  assert.equal(caption.font_scale_factor, 2);
  assert.equal(caption.text_alignment, 'right');
});
