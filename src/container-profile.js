// Values supplied by the container screen controller in game. These are
// editable scenario inputs, never properties added to the resource pack.
export function containerProfile(data, values = {}) {
  if (data?.namespace !== 'data_driven_container') return {};
  const collection = values['#container_items'];
  const requested = values.$container_size ?? (Array.isArray(collection) ? collection.length : 27);
  const count = Number.isInteger(requested) && requested > 0 ? requested : 27;
  const rows = Math.min(6, Math.max(1, Math.ceil(count / 9)));
  const result = { $container_size: count, $container_title: 'Contêiner de teste', $localize_title: false };
  const explicitRows = Array.from({ length: 6 }, (_, i) => '$container_rows_' + (i + 1));
  const hasRows = explicitRows.some(key => Object.hasOwn(values, key));
  for (const [index, key] of explicitRows.entries())
    result[key] = hasRows ? values[key] === true : index + 1 === rows;
  return result;
}
