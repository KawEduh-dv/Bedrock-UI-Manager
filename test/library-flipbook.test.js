import test from 'node:test';
import assert from 'node:assert/strict';
import { referenceExample } from '../src/reference-book-model.js';
import { lessons, lessonText } from '../src/learning-content.js';

test('BIB-06: the flip_book demo of the Library writes frame_step as a number', () => {
  const data = referenceExample({ category: 'animation', name: 'flip_book' });
  const flipbooks = Object.values(data).filter(value => value?.anim_type === 'flip_book');
  assert.equal(flipbooks.length, 1);
  assert.equal(flipbooks[0].frame_step, 16);
});

test('BIB-06: the flipbook lesson shows frame_step as a number in both languages', () => {
  for (const locale of ['pt-BR', 'en']) {
    const snippets = lessons
      .flatMap(lesson => lessonText(lesson, locale).parts)
      .filter(part => part.includes('"frame_step"'));
    assert.ok(snippets.length >= 1, locale);
    for (const snippet of snippets) assert.equal(typeof JSON.parse(snippet).frame_step, 'number', snippet);
  }
});
