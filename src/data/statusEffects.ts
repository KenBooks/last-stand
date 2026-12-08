// The status effects the HUD's status row shows on the local hero in a fight (ui/statusRow.ts): each one's name, what
// it does in a line, whether it hinders or helps him, its colour and its icon (an SVG path on a 24x24 grid, stroked).
// Pure data: what puts each on him is the game's (entities/player.ts, game/duel.ts, the skills).
import { ALE_BOOST, BITTER_BOOST, CIDER_BOOST } from './tavern.ts';

export type StatusId =
  | 'vines' | 'caged' | 'stunned' | 'seized' | 'guardBroken' | 'hemmed' | 'chilled' | 'frozen' | 'dazed'
  | 'ward' | 'unchained' | 'mending' | 'ale' | 'cider' | 'bitter';

export interface StatusDef {
  name: string;
  /** what it does to him; where the way out depends on the hero's skills, ui/statusWords.ts says it instead */
  does: string;
  /** a hindrance (red-framed, first in the row) or a help */
  bane: boolean;
  color: string;
  /** the icon: SVG path data on a 24x24 grid, stroked in `color` */
  path: string;
}

/** in the row's order: what holds him first (the answer to "why can't I move"), then what slows him, then his helps */
export const STATUS: Record<StatusId, StatusDef> = {
  vines: {
    name: 'Vinebound', bane: true, color: '#8fd060',
    does: 'Vines hold your feet: you can’t walk, but you can still fight.',
    path: 'M12 22V3M12 18c-4-1-6-3-5-6 3 0 5 2 5 5M12 12c4-1 6-3 5-6-3 0-5 2-5 5M12 7c-2-1-3-2-3-4',
  },
  caged: {
    name: 'Root-caged', bane: true, color: '#c89a5a',
    does: 'Roots ring you in. Break a root to make a gap before the great root falls.',
    path: 'M3 21c0-10 4-16 9-16s9 6 9 16M8 21c0-8 2-12 4-12s4 4 4 12M2 21h20',
  },
  stunned: {
    name: 'Stunned', bane: true, color: '#ffd860',
    does: 'Dazed: you can’t move, attack or cast until it passes.',
    path: 'M12 3l1.6 3.4 3.7.4-2.8 2.5.8 3.7L12 11.2 8.7 13l.8-3.7-2.8-2.5 3.7-.4zM5 18a7 3 0 0 0 14 0',
  },
  seized: {
    name: 'Seized', bane: true, color: '#c0a0ff',
    does: 'Something has you in its grip: you can’t move or act until it lets you go.',
    path: 'M6 21v-7l-2-4M9 13V4M12 13V3M15 13V4M18 14V7M6 14h12c0 4-2 7-6 7',
  },
  guardBroken: {
    name: 'Guard broken', bane: true, color: '#ff8a5a',
    does: 'Your guard is broken: you can walk, but can’t attack or cast until you recover.',
    path: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM12 3l-2 6 4 3-3 5',
  },
  hemmed: {
    name: 'Hemmed in', bane: true, color: '#e0a070',
    does: 'Foes crowd your way and slow your stride: more of them, and bigger ones, slow you more.',
    path: 'M4 12h9M10 8l4 4-4 4M18 5a2 2 0 1 0 0 .1M18 12a2 2 0 1 0 0 .1M18 19a2 2 0 1 0 0 .1',
  },
  chilled: {
    name: 'Chilled', bane: true, color: '#8fd8ff',
    does: 'Frost slows your pace.',
    path: 'M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5',
  },
  frozen: {
    name: 'Frozen', bane: true, color: '#b8ecff',
    does: 'Frozen in place: you can’t move, attack or cast until the ice lets go.',
    path: 'M5 5h14v14H5zM5 12h14M12 5v14M8 8l8 8',
  },
  dazed: {
    name: 'Dazed', bane: true, color: '#ffe08a',
    does: 'Reeling: you can’t move, attack or cast until it passes.',
    path: 'M12 12a2 2 0 1 1 2 2 4 4 0 1 1-4-4 6 6 0 1 1 6 6 8 8 0 0 1-8-8',
  },
  ward: {
    name: 'Ward', bane: false, color: '#c9b8ff',
    does: 'A ward takes the blows meant for you until it’s spent or its time runs out. '
      + 'The number is what it still holds.',
    path: 'M12 2l8 10-8 10-8-10zM12 7l4 5-4 5-4-5z',
  },
  unchained: {
    name: 'Unchained', bane: false, color: '#ff6a3a',
    does: 'Your Frenzy is let loose: it won’t decay over time and builds past its usual cap while this lasts (skills like Wrath still spend it).',
    path: 'M9 15l-3 3a3 3 0 0 1-4-4l3-3M15 9l3-3a3 3 0 0 1 4 4l-3 3M8 8l-2-3M16 16l2 3M11 6V3M13 21v-3',
  },
  mending: {
    name: 'Mending', bane: false, color: '#6dff7a',
    does: 'A healing thread flows into you, restoring health as it holds.',
    path: 'M12 5v14M5 12h14M12 21c-5-3-9-6-9-11a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 5-4 8-9 11',
  },
  ale: {
    name: 'Oakheart Ale', bane: false, color: '#f0c060',
    does: `The tavern’s ale: ${Math.round(ALE_BOOST.life * 100)}% more health, for the waves shown.`,
    path: 'M5 6h11v14H5zM16 9h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2M5 9h11M8 12v5M12 12v5M6 6a3 3 0 0 1 5-2 3 3 0 0 1 5 2',
  },
  cider: {
    name: 'Quickstep Cider', bane: false, color: '#9ad85a',
    does: `The tavern’s cider: you walk ${Math.round(CIDER_BOOST.speed * 100)}% faster, for the waves shown.`,
    path: 'M9 3h6v9l5 3a3 3 0 0 1 1 3v2H9zM9 17h12M2 8h4M3 12h3M2 16h4',
  },
  bitter: {
    name: 'Bramblebite Bitter', bane: false, color: '#c878e0',
    does: `The tavern’s bitter: your hits deal ${Math.round(BITTER_BOOST.damage * 100)}% more damage, for the waves shown.`,
    path: 'M4 20l4-4M6 14l4 4M8 16L19 5V3h-2L6 14M14 12l4 1M10 8l-1-4M17 15l-1 4',
  },
};

/** the row's order (`STATUS`'s keys as written) */
export const STATUS_ORDER = Object.keys(STATUS) as StatusId[];
