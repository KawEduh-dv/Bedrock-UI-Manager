import test from 'node:test';
import assert from 'node:assert/strict';
import { documentationTarget } from '../documentation.mjs';
import { documentationLink } from '../src/documentation-link.js';
import { referenceCatalog } from '../src/reference-book-model.js';
import { propertyHelp, propertyMetadata } from '../src/ui-schema.js';

test('BIB-12: every Library entry opens exactly the source it shows', () => {
  const failures = [];
  for (const entry of referenceCatalog().filter(row => row.source))
    try {
      if (documentationTarget(entry.source) !== new URL(entry.source).href) failures.push(entry.id);
    } catch (error) {
      failures.push(entry.id + ': ' + error.message);
    }
  assert.deepEqual(failures, []);
});

test('BIB-12: help opened by property name uses the displayed source, digits and capitals included', () => {
  for (const name of ['color1', 'color2', 'ttsSectionContainer', 'looping', 'size', '#toggle_state']) {
    const metadata = propertyMetadata(name);
    if (!metadata) continue;
    assert.equal(documentationLink(name), metadata.source, name);
    assert.doesNotThrow(() => documentationTarget(documentationLink(name)), name);
  }
  for (const name of Object.keys(propertyHelp))
    assert.doesNotThrow(() => documentationTarget(documentationLink(name)), name);
  assert.equal(documentationLink(''), 'https://wiki.bedrock.dev/json-ui/json-ui-documentation');
});

test('BIB-12: addresses outside the documentation sites stay refused', () => {
  for (const bad of [
    'https://other.invalid/json-ui',
    'http://wiki.bedrock.dev/json-ui/json-ui-documentation',
    'https://user@wiki.bedrock.dev/',
    'https://wiki.bedrock.dev:8443/',
    'file:///C:/Windows/notepad.exe',
    'javascript:alert(1)',
    'Texture',
    '../path',
  ])
    assert.throws(() => documentationTarget(bad), bad);
});
