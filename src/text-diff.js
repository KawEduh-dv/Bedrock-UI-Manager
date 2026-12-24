const lines = text => text.split(/\r\n|\r|\n/);
const row = kind => text => ({ kind, text });
const same = row('same'),
  removed = row('removed'),
  added = row('added');
const largestTable = 4_000_000;
// Longest common subsequence of the part that differs. Past the limit the table would cost
// more than it tells, so the part is shown as one block replaced by the other.
function middle(before, after) {
  if (before.length * after.length > largestTable) return [...before.map(removed), ...after.map(added)];
  const width = after.length + 1,
    table = new Uint32Array((before.length + 1) * width);
  for (let i = before.length - 1; i >= 0; i--)
    for (let j = after.length - 1; j >= 0; j--)
      table[i * width + j] =
        before[i] === after[j]
          ? table[(i + 1) * width + j + 1] + 1
          : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
  const rows = [];
  let i = 0,
    j = 0;
  while (i < before.length && j < after.length)
    if (before[i] === after[j]) {
      rows.push(same(before[i]));
      i++;
      j++;
    } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) rows.push(removed(before[i++]));
    else rows.push(added(after[j++]));
  return [...rows, ...before.slice(i).map(removed), ...after.slice(j).map(added)];
}
/**
 * Compares two texts line by line. Line endings do not count as a difference.
 *
 * Example: what changed from the disk to the tab.
 *   lineDiff('a\nb', 'a\nc');
 *   // [{ kind: 'same', text: 'a' }, { kind: 'removed', text: 'b' }, { kind: 'added', text: 'c' }]
 *
 * Example: lines shared at both ends cost nothing, so a small edit in a long file stays cheap.
 *   lineDiff(longFile, longFile.replace('old', 'new'));
 *
 * Warning: when the part that differs is too long for a line by line answer, it comes back as
 * every removed line followed by every added line. Nothing is left out.
 */
export function lineDiff(before, after) {
  const a = lines(before),
    b = lines(after);
  let start = 0,
    end = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end])
    end++;
  return [
    ...a.slice(0, start).map(same),
    ...middle(a.slice(start, a.length - end), b.slice(start, b.length - end)),
    ...a.slice(a.length - end).map(same),
  ];
}
// Keeps what changed and a few lines around it. The rest becomes `{ kind: 'skip', count }`.
export function diffExcerpt(rows, { context = 3, limit = 400 } = {}) {
  const kept = new Set();
  rows.forEach((row, index) => {
    if (row.kind === 'same') return;
    for (let i = Math.max(0, index - context); i <= Math.min(rows.length - 1, index + context); i++)
      kept.add(i);
  });
  const excerpt = [];
  let skipped = 0;
  rows.forEach((row, index) => {
    if (!kept.has(index)) {
      skipped++;
      return;
    }
    if (skipped) excerpt.push({ kind: 'skip', count: skipped });
    skipped = 0;
    excerpt.push(row);
  });
  if (kept.size && skipped) excerpt.push({ kind: 'skip', count: skipped });
  return { rows: excerpt.slice(0, limit), changed: kept.size > 0, truncated: excerpt.length > limit };
}
