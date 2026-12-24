import test from 'node:test';
import assert from 'node:assert/strict';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';
import { beginAnimationEventSession, dispatchAnimationEvents } from '../src/animation-event-clock.js';
import { advanceTimeline } from '../src/animation-timeline.js';
import { practicalRecipes } from '../src/reference-recipes.js';
import { buttonAnimationConnection } from '../src/button-animation-connection.js';
import { controlProperties, parseControlProperty, allowedControlProperty } from '../src/control-properties.js';

// Alpha of the visible children of the target, at a given time after the event.
function childAlphas(data, event, seconds) {
  const registry = new Registry();
  registry.set([data]);
  const playback = { enabled: true, time: 0, running: true, speed: 1 };
  beginAnimationEventSession(playback);
  dispatchAnimationEvents(playback, [event]);
  advanceTimeline(playback, seconds);
  const scene = layout(data, 'main', registry, 320, 180, {}, { playback });
  const target = scene.items.find(node => node.runtimeName === 'target');
  return scene.items.filter(node => node.parent === target).map(node => node.alpha);
}

test('BIB-05: the fade recipes change the alpha of the children of the target panel', () => {
  for (const id of ['button_fade_in', 'button_fade_out']) {
    const data = practicalRecipes.find(recipe => recipe.id === id).make();
    const middle = childAlphas(data, 'button.reference.fade', 0.5);
    assert.ok(middle.length >= 2, id);
    for (const alpha of middle) assert.ok(Math.abs(alpha - 0.5) < 1e-9, id + ' ' + alpha);
    const start = childAlphas(data, 'button.reference.fade', 0)[0],
      end = childAlphas(data, 'button.reference.fade', 1)[0];
    assert.deepEqual([start, end], id === 'button_fade_in' ? [0, 1] : [1, 0], id);
  }
});

function connect(target) {
  const data = {
    namespace: 'demo',
    main: {
      type: 'panel',
      size: [320, 180],
      controls: [{ trigger: { type: 'button', size: [80, 20] } }, { target }],
    },
  };
  const registry = new Registry();
  registry.set([data]);
  const scene = layout(data, 'main', registry, 320, 180, {});
  const find = name => scene.items.find(node => node.runtimeName === name);
  return buttonAnimationConnection({ data }, find('trigger'), find('target'), '__new_alpha_in', registry, {
    newAnimation: { anim_type: 'alpha', duration: 1, easing: 'linear', from: 0, to: 1 },
  });
}

test('BIB-05: a new fade on a control with children also writes propagate_alpha', () => {
  const withChildren = connect({
    type: 'panel',
    size: [100, 60],
    controls: [{ fill: { type: 'image', texture: 'textures/ui/white', size: ['100%', '100%'] } }],
  });
  assert.equal(withChildren.targetProperties.propagate_alpha, true);
  assert.equal(withChildren.targetProperties.anims.length, 1);
  const alone = connect({ type: 'image', texture: 'textures/ui/white', size: [100, 60] });
  assert.equal(alone.targetProperties.propagate_alpha, undefined);
  const already = connect({
    type: 'panel',
    size: [100, 60],
    propagate_alpha: true,
    controls: [{ fill: { type: 'image', texture: 'textures/ui/white', size: ['100%', '100%'] } }],
  });
  assert.equal(already.targetProperties.propagate_alpha, undefined);
});

test('BIB-05: propagate_alpha can be added and edited in the Inspector', () => {
  assert.equal(controlProperties.propagate_alpha.kind, 'boolean');
  assert.equal(parseControlProperty('propagate_alpha', 'true'), true);
  assert.equal(allowedControlProperty('propagate_alpha', { value: { type: 'panel' } }), true);
});

test('BIB-32: a new fade keeps a propagate_alpha the person already wrote and says so', () => {
  const child = { fill: { type: 'image', texture: 'textures/ui/white', size: ['100%', '100%'] } };
  const explicitFalse = connect({ type: 'panel', size: [100, 60], propagate_alpha: false, controls: [child] });
  assert.equal(explicitFalse.targetProperties.propagate_alpha, undefined);
  assert.equal(explicitFalse.propagateAlphaKept, true);
  const fromVariable = connect({
    type: 'panel',
    size: [100, 60],
    propagate_alpha: '$fade_children',
    $fade_children: false,
    controls: [child],
  });
  assert.equal(fromVariable.targetProperties.propagate_alpha, undefined);
  assert.equal(fromVariable.propagateAlphaKept, true);
  const absent = connect({ type: 'panel', size: [100, 60], controls: [child] });
  assert.equal(absent.targetProperties.propagate_alpha, true);
  assert.equal(absent.propagateAlphaKept, false);
});
