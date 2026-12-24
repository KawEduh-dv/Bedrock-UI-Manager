import { identifier } from './expression.js';

// Collection names identify a data source. A leading # is part of the native
// declaration convention, not a request to substitute the entire row array.
export function collectionName(value, vars = {}) {
  const name = identifier(value, vars);
  return typeof name === 'string' && /^#?[\w.]+$/.test(name) ? name.replace(/^#/, '') : undefined;
}
