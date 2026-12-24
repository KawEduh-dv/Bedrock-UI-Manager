import { findNodeAtLocation } from 'jsonc-parser';
export function diagnosticRange(document, issue) {
  if (issue.category !== 'syntax' && issue.path?.length) {
    const node = document.tree && findNodeAtLocation(document.tree, issue.path);
    if (!node) return null;
    const key = node.parent?.type === 'property' ? node.parent.children[0] : node;
    return { from: key.offset, to: Math.min(document.text.length, key.offset + Math.max(1, key.length)) };
  }
  if (!Number.isInteger(issue.offset) || issue.offset < 0 || issue.offset > document.text.length) return null;
  return {
    from: issue.offset,
    to: Math.min(document.text.length, issue.offset + Math.max(1, Math.min(80, issue.length || 1))),
  };
}
