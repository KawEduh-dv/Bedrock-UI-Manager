/**
 * What a draft does about the file it came from, given the hash of the bytes it was read from
 * (`baseline`) and the hash of the bytes on disk now (`disk`, null when the file is gone).
 *
 * - `same`: nothing to do.
 * - `reload`: a clean draft follows the file.
 * - `conflict`: unsaved work is never replaced in silence; the person decides.
 * - `later`: a stroke is in progress, so the answer waits for it to end.
 * - `missing`: the draft is all that is left of the image, so it stays.
 *
 * Example: the file changed and the draft has no unsaved edits.
 *   draftAction({ baseline: 'a', disk: 'b' }); // 'reload'
 *
 * Example: the same change, with unsaved edits.
 *   draftAction({ baseline: 'a', disk: 'b', dirty: true }); // 'conflict'
 *
 * Warning: `stale` means the sidecar changed. It only matters to a clean draft: unsaved pixels are
 * not worth a warning about metadata.
 */
export function draftAction({ baseline, disk, dirty = false, painting = false, stale = false }) {
  if (disk === null) return 'missing';
  const moved = disk !== baseline;
  if (!moved && (dirty || !stale)) return 'same';
  if (painting) return 'later';
  return dirty ? 'conflict' : 'reload';
}
/**
 * The properties a control receives when a saved copy is applied to it: the texture, and nine-slice
 * only if the person changed it in the draft, because any other value would be invented.
 *
 * Example: a copy with the same slices.
 *   appliedTextureProperties({ texture: 'textures/ui/a', nineChanged: false }); // { texture }
 *
 * Example: new slices.
 *   appliedTextureProperties({ texture, nineChanged: true, metadata: { nineslice_size: [2, 2, 2, 2] } });
 *
 * Warning: slices removed in the draft are written as 0, to also override a value from a template.
 */
export function appliedTextureProperties({ texture, nineChanged, metadata }) {
  if (!nineChanged) return { texture };
  return {
    texture,
    nineslice_size: metadata?.nineslice_size ?? 0,
    ...(metadata?.base_size ? { base_size: metadata.base_size } : {}),
  };
}
