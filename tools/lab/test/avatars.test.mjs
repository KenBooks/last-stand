// The lab's answer to GitHub's pictures of the contributors (node/avatars.mjs): the login read off an address, and a
// colour of each login's own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colourOf, loginOf } from '../node/avatars.mjs';

test('a picture\'s login is read off its address, its size asked or not', () => {
  assert.equal(loginOf('https://avatars.githubusercontent.com/VictorZakharov?size=144'), 'VictorZakharov');
  assert.equal(loginOf('https://avatars.githubusercontent.com/some%20one'), 'some one');
  assert.equal(loginOf('https://avatars.githubusercontent.com/u/12345?v=4'), '12345');
});

test('each login has a colour of its own, the same every time', () => {
  assert.equal(colourOf('KenBooks'), colourOf('KenBooks'));
  assert.notEqual(colourOf('KenBooks'), colourOf('VictorZakharov'));
  assert.match(colourOf(''), /^hsl\(\d+ 45% 45%\)$/);
});
