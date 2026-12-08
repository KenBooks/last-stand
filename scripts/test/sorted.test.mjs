// The sorted lists' check on planted lists (scripts/sorted.mjs): what it must catch, and what it must leave be.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unsortedIn } from '../sorted.mjs';

/** A file's text from its lines. */
const file = (...lines) => lines.join('\n');

test('a list in order has nothing out of place', () => {
  const text = file('// sorted', 'const LIST = [', "  'alder',", "  'birch',", "  'Cedar',", '];');
  assert.deepEqual(unsortedIn(text), []);
});

test('an entry after one it should come before is named by its line', () => {
  const text = file('// sorted', 'const LIST = [', "  'birch',", "  'alder',", '];');
  assert.deepEqual(unsortedIn(text), ['4: "alder" comes after "birch"']);
});

test('the first entry is held to the order too', () => {
  const text = file('// sorted', 'const LIST = [', "  'cedar',", "  'alder',", "  'birch',", '];');
  assert.equal(unsortedIn(text).length, 1);
});

test('an empty list ends at its closing line: the code after it is no part of it', () => {
  const text = file(
    '// sorted',
    'export const OWED = new Set([',
    ']);',
    '',
    'const zebra = 1;',
    'const alder = 2;',
    'function birch() {}',
  );
  assert.deepEqual(unsortedIn(text), []);
});

test('a list ends where its indent does', () => {
  const list = ['  // sorted', '  const LIST = [', "    'alder',", "    'birch',", '  ];'];
  const text = file(...list, "  const after = 'aaa';");
  assert.deepEqual(unsortedIn(text), []);
});

test('a Markdown list is held to its bullets', () => {
  const text = file('<!-- sorted -->', '- `birch.ts`: a note', '  that runs on', '- `alder.ts`: another');
  assert.deepEqual(unsortedIn(text), ['4: "alder.ts" comes after "birch.ts"']);
});
