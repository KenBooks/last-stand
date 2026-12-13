// `npm run lab -- draglift`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { fixtureFrom, asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab draglift`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'an item dragged as a hand takes it: its cell drawn empty, the item hovered drawn in that cell and back '
    + 'as the pointer moves on, all back where nothing takes the drop, a drop swapping at once; a pick-up with the '
    + 'inventory full worn in an empty slot; `--canary`',
  help: 'at the chest, the hero drags an inventory item over two items in a row and an empty cell, lets it go on '
    + 'the inventory\'s title, then drops it onto an item, and drags a worn helm over a full inventory\'s helm, '
    + 'reading where the engine draws each item while held and after; then with the inventory full picks a helm '
    + 'off the floor with the helm slot empty (worn) and filled (refused, said).',
  options: {
    canary: { kind: 'switch', help: 'the lift switched off (`DRAG_LIFT`), which the hover steps must catch' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  keepsPage: 'own',
  each(side, options) {
    return side.command('dragLifts', { fixture: fixtureFrom(options), canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('draglift'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
