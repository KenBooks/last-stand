// `npm run check:kit`'s rules (scripts/kit-usage.mjs), each on a planted fault it must catch: a root of the page no
// module of the kit names, an element code puts on the page unlisted, a screen `lab ui` never sees.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bodyOf,
  codeProblems,
  drawsWithKit,
  names,
  putsOnPage,
  rootsOf,
  stateProblems,
  unportedRoots,
} from '../kit-usage.mjs';

/** A module that draws its panel `#id` with the kit, as a screen's sheet does. */
const kitModule = (id) => [
  'import { sheetOf } from \'../../kit/sheet\';',
  `const page = document.querySelector('#${id}');`,
  'page.classList.toggle(\'kit-mirror\', true);',
].join('\n');

/** A module that makes a panel `#id` and puts it on the page itself. */
const appender = (id) => [
  'const panel = document.createElement(\'div\');',
  `panel.id = '${id}';`,
  'document.body.appendChild(panel);',
].join('\n');

/** The ids of a piece of markup's roots, in order. */
const rootIds = (markup) => rootsOf(markup).map((root) => root.id);

test('the roots of markup are its top elements alone', () => {
  const markup = [
    '<div id="first"><p id="inside">a <b>word</b></p></div>',
    '<section id="second" class="panel wide">',
    '  <div id="deep"></div>',
    '</section>',
  ].join('\n');
  assert.deepEqual(rootIds(markup), ['first', 'second']);
  assert.deepEqual(rootsOf(markup)[1], { tag: 'section', id: 'second', cls: 'panel', line: 2 });
});

test('void and self-closed elements open nothing', () => {
  const markup = [
    '<div id="a"><img src="x.png"><br><input id="field"></div>',
    '<svg id="b"><path d="M0 0"/></svg>',
    '<p id="c">',
  ].join('');
  assert.deepEqual(rootIds(markup), ['a', 'b', 'c']);
});

test('comments, scripts and styles are passed over', () => {
  const markup = [
    '<!-- <div id="commented"> -->',
    '<script>const text = \'<div id="scripted">\';</script>',
    '<style>#styled > div { color: red }</style>',
    '<div id="real" data-note="a > b"></div>',
  ].join('\n');
  assert.deepEqual(rootIds(markup), ['real']);
});

test('an end tag with nothing open is ignored, and one closes the nearest of its name', () => {
  assert.deepEqual(rootIds('</div><div id="a"><ul><li>one<li>two</ul></div><div id="b"></div>'), ['a', 'b']);
});

test('a root with no id is known by its first class', () => {
  assert.deepEqual(rootsOf('<svg class="svg-defs hidden"></svg>'), [{ tag: 'svg', id: '', cls: 'svg-defs', line: 1 }]);
});

test('a page\'s body keeps its lines\' numbers', () => {
  const page = [
    '<!doctype html>',
    '<html>',
    '<head><title>x</title></head>',
    '<body class="boot">',
    '<div id="hud"></div>',
    '</body>',
    '</html>',
  ].join('\n');
  const body = bodyOf(page);
  assert.deepEqual(rootsOf(body), [{ tag: 'div', id: 'hud', cls: '', line: 5 }]);
  assert.ok(!body.includes('title'));
});

test('a module draws with the kit when its code imports it or marks an element as its own', () => {
  assert.ok(drawsWithKit('import { sheetOf } from \'../kit/sheet\';'));
  assert.ok(drawsWithKit('import type { SheetTree } from "../../kit/sheets/tree";'));
  assert.ok(drawsWithKit('element.classList.add(\'kit-ghost\');'));
  assert.ok(!drawsWithKit('import { toolkit } from \'../toolkit/sheet\';'));
  assert.ok(!drawsWithKit('// the kit draws it: see kit-mirror\nconst panel = 1;'));
  assert.ok(!drawsWithKit('/**\n * marked kit-mirror elsewhere\n */\nconst panel = 1;'));
});

test('an id is named in quotes or as a selector, whole', () => {
  assert.ok(names('const chat = byId(\'chat\');', 'chat'));
  assert.ok(names('document.querySelector("#chat .log")', 'chat'));
  assert.ok(names('const where = `#chat`;', 'chat'));
  assert.ok(!names('const log = byId(\'chat-log\');', 'chat'));
  assert.ok(!names('document.querySelector(\'#chatter\')', 'chat'));
  assert.ok(!names('// byId(\'chat\')\nconst other = 1;', 'chat'));
});

test('code that puts an element on the page is told from a comment about it', () => {
  assert.ok(putsOnPage('document.body.appendChild(panel);'));
  assert.ok(putsOnPage('document.body.append(first, second);'));
  assert.ok(putsOnPage('document.body.insertAdjacentHTML(\'beforeend\', markup);'));
  assert.ok(!putsOnPage('// document.body.appendChild(panel);'));
  assert.ok(!putsOnPage('document.body.classList.add(\'playing\');'));
  assert.ok(!putsOnPage('panel.appendChild(row);'));
});

test('a root some module of the kit names passes', () => {
  const markup = new Map([['src/ui/html/bag.html', '<div id="bag"><div id="bag-grid"></div></div>']]);
  const sources = new Map([['src/ui/bagSheet.ts', kitModule('bag')]]);
  assert.deepEqual(unportedRoots(markup, sources, new Map()), []);
});

test('planted: a page-painted panel no module of the kit names is caught', () => {
  const markup = new Map([['src/ui/html/ledger.html', '<div id="bag"></div>\n<div id="ledger"></div>']]);
  const sources = new Map([
    ['src/ui/bagSheet.ts', kitModule('bag')],
    ['src/ui/ledger.ts', 'const ledger = document.querySelector(\'#ledger\');\nledger.hidden = false;'],
  ]);
  const problems = unportedRoots(markup, sources, new Map());
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^src\/ui\/html\/ledger\.html:2: <div id="ledger"> is named by no module/);
});

test('planted: a root with no id is caught, and one listed by its class is let by', () => {
  const markup = new Map([['index.html', '<div class="banner"></div><svg class="svg-defs"></svg>']]);
  const listed = new Map([['.svg-defs', 'nothing drawn']]);
  const problems = unportedRoots(markup, new Map(), listed);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /<div> has no id/);
});

test('what is listed as not the kit\'s is let by', () => {
  const markup = new Map([['index.html', '<div id="loading"></div>']]);
  assert.deepEqual(unportedRoots(markup, new Map(), new Map([['loading', 'before the engine']])), []);
});

test('a listed module whose element the kit draws passes', () => {
  const sources = new Map([
    ['src/ui/chat.ts', appender('chat')],
    ['src/ui/chatSheet.ts', kitModule('chat')],
    ['src/ui/probe.ts', 'document.body.appendChild(hiddenProbe);'],
  ]);
  const listed = new Map([
    ['src/ui/chat.ts', { ids: ['chat'] }],
    ['src/ui/probe.ts', { why: 'a hidden probe' }],
  ]);
  assert.deepEqual(codeProblems(sources, listed, new Map()), []);
});

test('planted: a module that puts an element on the page unlisted is caught', () => {
  const sources = new Map([['src/ui/ledger.ts', appender('ledger')]]);
  const problems = codeProblems(sources, new Map(), new Map());
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^src\/ui\/ledger\.ts puts an element on the page/);
});

test('planted: a listed element no module of the kit names is caught', () => {
  const sources = new Map([['src/ui/ledger.ts', appender('ledger')]]);
  const listed = new Map([['src/ui/ledger.ts', { ids: ['ledger'] }]]);
  const problems = codeProblems(sources, listed, new Map());
  assert.equal(problems.length, 1);
  assert.match(problems[0], /adds #ledger, which no module that draws with the kit names/);
  assert.deepEqual(codeProblems(sources, listed, new Map([['ledger', 'owed']])), []);
});

test('planted: a stale entry of the list is caught', () => {
  const sources = new Map([['src/ui/chat.ts', 'const chat = document.querySelector(\'#chat\');']]);
  const gone = codeProblems(sources, new Map([['src/ui/old.ts', { why: 'a probe' }]]), new Map());
  assert.match(gone[0], /^src\/ui\/old\.ts is in PUT_BY_CODE and puts nothing on the page/);
  const idle = codeProblems(sources, new Map([['src/ui/chat.ts', { ids: ['chat'] }]]), new Map());
  assert.match(idle[0], /^src\/ui\/chat\.ts is in PUT_BY_CODE and puts nothing on the page/);
});

test('planted: an id its module doesn\'t name is caught', () => {
  const sources = new Map([['src/ui/chat.ts', appender('chat-log')]]);
  const problems = codeProblems(sources, new Map([['src/ui/chat.ts', { ids: ['chat'] }]]), new Map());
  assert.equal(problems.length, 1);
  assert.match(problems[0], /listed as adding #chat, which it doesn't name/);
});

test('a screen is seen by a state named after it', () => {
  const states = ['talk', 'talkTouch', 'inviteJoin', 'scores'];
  assert.deepEqual(stateProblems(['talk', 'invite'], states, new Set()), []);
});

test('planted: a screen with no state is caught, and a longer name is no state of it', () => {
  const problems = stateProblems(['trade', 'curio'], ['trader', 'curios', 'talk'], new Set());
  assert.equal(problems.length, 2);
  assert.match(problems[0], /the screen trade has no state of lab ui/);
  assert.match(problems[1], /the screen curio has no state of lab ui/);
});

test('a screen owed its state is let by, till it has one or is gone', () => {
  assert.deepEqual(stateProblems(['trade'], [], new Set(['trade'])), []);
  const has = stateProblems(['trade'], ['trade'], new Set(['trade']));
  assert.match(has[0], /the screen trade has its state of lab ui: take it out of STATES_OWED/);
  const gone = stateProblems([], [], new Set(['trade']));
  assert.match(gone[0], /trade is in STATES_OWED and is no screen/);
});
