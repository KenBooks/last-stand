// The game's contributors, as the village's contributors' board shows them (its place data/places/contributors.ts,
// its board world/places/contributors.ts, its window ui/screens/contributors/). From the owner: a board in the village
// for the game's biggest contributors, "people can read more details and nav to their socials via (E) Inspect".
//
// Adding a contributor: an entry below, after the owner's, in its alphabetical place by `login`, once the owner has
// approved it. Write
// only what the person has made public themselves (their GitHub login, the name and the links on their GitHub
// profile, or a link they gave the owner), and what they built here, as their merged PRs show it. No pictures here: the
// window fetches their GitHub one by their login as it opens, and the board's notes draw a badge from their initials
// and their `hue`. The board's notes and the window both read this list, so nothing else changes.

/** A link of a contributor's: what it's called on the window and where it goes (an https address). */
export interface ContributorLink {
  label: string;
  url: string;
}

/** A contributor, as the board's notes and the window show them. */
export interface Contributor {
  /** their GitHub login (the board's key, and its order) */
  login: string;
  /** the name their GitHub profile shows, if it shows one */
  name?: string;
  /** the badge's colour (a hue, 0 to 360) */
  hue: number;
  /** what they mostly work on, in a few words */
  role: string;
  /** when they began (a month and a year) */
  since: string;
  /** what they built, a sentence or three */
  blurb: string;
  /** a few things of theirs a player meets in the game */
  built: readonly string[];
  /** their links, their GitHub profile first (a known platform's shown by its mark: ui/screens/contributors) */
  links: readonly ContributorLink[];
}

/** Every contributor on the board: the owner first, then the rest by login (case aside). */
export const CONTRIBUTORS: readonly Contributor[] = [
  {
    login: 'VictorZakharov', name: 'Victor Zakharov', hue: 205,
    role: 'Creator and maintainer', since: 'September 2026',
    blurb: 'Started Last Stand and leads it: the heroes and their skills, the waves and the choice to bank or go on, '
      + 'the village, and Bulwark, the engine that draws it all.',
    built: [
      'Classes and their skills',
      'Balancing: the heroes, the foes and the loot',
      'The run: its waves, its hidden loot, Bank or Continue',
      'Bulwark, the Rust engine that draws the game',
      'The lab, the harness every change is judged by',
    ],
    links: [
      { label: 'GitHub', url: 'https://github.com/VictorZakharov' },
      { label: 'LinkedIn', url: 'https://www.linkedin.com/in/victor-zak/' },
      { label: 'X', url: 'https://x.com/victor_vibing' },
    ],
  },
  {
    login: 'KenBooks', name: 'Kenneth Z', hue: 32,
    role: 'Collaborator: the village, bosses and co-op', since: 'November 2026',
    blurb: 'Brought the village to life: the houses you walk into and the folk who live in them, a ladder of bosses for '
      + 'each battleground, and most of what makes playing together work.',
    built: [
      'Brother Hollis, Odo the merchant and Bertram of the Ember & Oak',
      'The Rootmother, the Stag of Ash, the Ossuary Cantor and the Ossuary Twins',
      'Rooms, friends, trading, chat and pings',
      'The tutorial, the in-game guide, photo mode and the skills’ sounds',
    ],
    links: [
      { label: 'GitHub', url: 'https://github.com/KenBooks' },
      { label: 'LinkedIn', url: 'https://www.linkedin.com/in/kenneth-zaharov-16607032a/' },
    ],
  },
  {
    login: 'ShamanicArts', name: 'Lucas', hue: 268,
    role: 'Contributor: performance', since: 'December 2026',
    blurb: 'Made the biggest fights run smoothly: swarms of foes drawn and posed on the GPU, a faster grid for how foes '
      + 'find and keep clear of each other, and combat numbers and health bars that cost next to nothing to draw.',
    built: [
      'Swarms of foes posed and drawn on the GPU',
      'Foes steering through a crowd on a flat grid',
      'Combat numbers and health bars drawn from ready-made strips',
    ],
    links: [
      { label: 'GitHub', url: 'https://github.com/ShamanicArts' },
      { label: 'X', url: 'https://x.com/shamanic_arts' },
    ],
  },
];

/** A contributor's initials, for their badge: their name's first two words' first letters, or their login's first
 *  two capitals (or letters). */
export function initialsOf(c: Contributor): string {
  const words = (c.name ?? '').split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  const capitals = c.login.replace(/[^A-Z]/g, '');
  return (capitals.length >= 2 ? capitals.slice(0, 2) : c.login.slice(0, 2)).toUpperCase();
}
