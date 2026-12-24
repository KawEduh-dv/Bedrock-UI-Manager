// Shared documented vocabulary. Version support is verified separately; an
// unlisted target is unknown rather than implicitly compatible.
export const anchors = Object.freeze([
  'top_left',
  'top_middle',
  'top_right',
  'left_middle',
  'center',
  'right_middle',
  'bottom_left',
  'bottom_middle',
  'bottom_right',
]);
export const controlKinds = Object.freeze([
  'panel',
  'stack_panel',
  'collection_panel',
  'grid',
  'label',
  'image',
  'input_panel',
  'button',
  'toggle',
  'dropdown',
  'slider',
  'slider_box',
  'edit_box',
  'scroll_view',
  'scrollbar_track',
  'scrollbar_box',
  'carousel_label',
  'factory',
  'screen',
  'custom',
  'selection_wheel',
]);
// Preview implementation coverage is distinct from the documented vocabulary.
// text_edit stays readable without being offered for new controls. scroll_track is
// the type ui_common.json declares; the wiki lists scrollbar_track instead.
export const previewControlKinds = Object.freeze([
  'panel',
  'input_panel',
  'screen',
  'image',
  'label',
  'button',
  'toggle',
  'scroll_view',
  'stack_panel',
  'grid',
  'factory',
  'custom',
  'edit_box',
  'text_edit',
  'slider',
  'dropdown',
  'slider_box',
  'scroll_track',
]);
export const animationKinds = Object.freeze([
  'alpha',
  'offset',
  'size',
  'color',
  'uv',
  'clip',
  'wait',
  'flip_book',
  'aseprite_flip_book',
]);
export const easingNames = Object.freeze([
  'linear',
  'spring',
  ...['in', 'out', 'in_out'].flatMap(direction =>
    ['quad', 'cubic', 'quart', 'quint', 'sine', 'expo', 'circ', 'back', 'bounce', 'elastic'].map(
      name => direction + '_' + name,
    ),
  ),
]);
export const vocabularySource = 'https://wiki.bedrock.dev/json-ui/json-ui-documentation';
export function targetCompatibility(target, verifiedTargets = []) {
  return {
    target: target || null,
    status: target && verifiedTargets.includes(target) ? 'verified' : 'unknown',
    source: vocabularySource,
  };
}
