// What the village's folk say when talked to (ui/screens/talk shows it): each speaker's name, what he is, where his
// talk starts, and his talk as nodes, each what he says and the replies the hero can pick, each leading to another
// node or ending it. A card shows his words and the replies together, so he gets right to it (from play: "why do you
// need to click to get to the next text option... Just get right to it, remove some fluff"): a greeting is one brief
// line, an answer a line or two, and every answer offers the topics again, none a step back to ask for more. A line or
// a reply may read the talk's context (`TalkContext`), and a node asked before may say something else the second time
// (`again`). What's been asked is kept in the hero's profile (`Profile.talk`) and marked. The village's names are
// read from its data, so none goes stale.
import { HOUSES } from './houses';
import { BIOMES } from './biomes';
import { ENEMIES } from './enemies';
import type { FolkId } from '../ui/guide/folkPortraits';
import { KEEPER } from './tavern';

/** What a talk knows as it's had: whether this is the first meeting, and whether a node was heard (in an earlier talk
 *  or this one). */
export interface TalkContext {
  first: boolean;
  heard: (node: string) => boolean;
  /** Hollis's hunt (game/hollisQuest.ts, told by ui/talk.ts: data stays pure) */
  questAvailable: boolean;
  questStarted: boolean;
  questDone: boolean;
  /** every page found, the circlet not yet given */
  questFound: boolean;
  questCount: number;
  questNeed: number;
  /** the curio of Odo's the hero asked about at its stand (its name and his price in words), or none */
  curio: { name: string; price: string } | null;
  /** how many of the day's curios still stand on his spots for this hero */
  curiosLeft: number;
}
/** A line, as it is or as the talk's context has it. */
export type Said = string | ((c: TalkContext) => string);
/** What a reply does besides leading on (ui/talk.ts tells main.ts): `ale`, the tavern's keeper pours one;
 *  `quest`, Hollis's hunt is taken up (game/hollisQuest.ts); `reward`, the circlet taken from his hand; `trade`, Odo's
 *  trade opened; `curios`, his curios of the day listed; `buyCurio`, the curio asked about shown to buy
 *  (ui/screens/decor). */
export type TalkAct = 'ale' | 'buyCurio' | 'curios' | 'quest' | 'reward' | 'trade';
/** A reply the hero can pick: what he says, the node it leads to (none: the talk ends), when it's offered, what it
 *  does, and whether it's the quest's own (shown with its mark: ui/talk.ts). */
export interface TalkReply { text: Said; to: string | null; when?: (c: TalkContext) => boolean; act?: TalkAct; quest?: boolean }
/** A node of a talk: what's said, a paragraph each (`again` instead when it was heard before), and the replies. */
export interface TalkNode { says: Said[]; again?: Said[]; replies: TalkReply[] }
/** Someone talked to: his name, what he is, the node his talk starts at, and his nodes. */
export interface Speaker {
  id: string; name: string; title: string;
  /** his portrait's picture, made of his own model (ui/guide/portraits.ts) */
  portrait?: FolkId;
  start: (c: TalkContext) => string;
  nodes: Record<string, TalkNode>;
}

/** what a line or a reply says in `c` */
export const said = (s: Said, c: TalkContext): string => (typeof s === 'string' ? s : s(c));

const BYE: TalkReply = { text: 'Farewell.', to: null };
/** what he can be asked, offered at every node: his three topics, the third the rumour (lab `houses` asks it by its
 *  key), then his quest's own where there's one */
const TOPICS: TalkReply[] = [
  { text: 'The village?', to: 'village' },
  { text: 'The battlegrounds?', to: 'fields' },
  { text: 'Any rumours?', to: 'rumour' },
  // (his side quest, once wave 10 stands anywhere: a marked quest option, issue #929)
  { text: 'A loose page? (Quest)', to: 'quest', when: (c) => c.questAvailable && !c.questDone && !c.questFound, quest: true },
  // (every page found: handed in to him, and the circlet given, issue #929)
  { text: 'I found all ten pages. (Quest)', to: 'questHand', when: (c) => c.questFound, quest: true },
  { text: 'About the circlet. (Quest)', to: 'questDone', when: (c) => c.questDone, quest: true },
  BYE,
];

export const HOLLIS: Speaker = {
  id: 'scholar',
  name: 'Brother Hollis',
  title: 'Keeper of the Library',
  portrait: 'scholar',
  start: (c) => (c.first ? 'meet' : 'back'),
  nodes: {
    meet: { says: ['Hollis, keeper of these books. Mind the candle.'], replies: TOPICS },
    back: { says: ['Back again? Good. Ask away.'], replies: TOPICS },
    village: {
      says: [`Odo trades gear, the ${HOUSES.tavern.name} pours ale, the ${HOUSES.records.roomName} keeps your runs, and the great hall changes your hero.`],
      replies: TOPICS,
    },
    fields: {
      says: [`Bosses: ${ENEMIES.colossus.name} (${BIOMES.crypt.title}) and ${ENEMIES.thornheart.name} (${BIOMES.forest.title}).`,
        'Bank after a wave, or push on. Die, and all you have not banked is lost.'],
      replies: TOPICS,
    },
    rumour: {
      says: ['There is a sealed door behind the great hall. The masons swear it is nothing. Masons swear a lot.'],
      replies: TOPICS,
    },

    // --- his lost parchments (the side quest, issue #929) ---
    quest: {
      says: [(c) => (c.questStarted
        ? `${c.questCount} of ${c.questNeed} pages. Look by water, board, fire, fence, both roads, the stair, and four indoors.`
        : 'Quest: Hollis’s Lost Parchments. Bring me all 10 pages, lost round the village and its houses.'),
      'Reward: Hollis’s Circlet, +2% movement speed for every hero, forever.'],
      replies: [{ text: 'I’ll find them all.', to: 'questTake', act: 'quest', when: (c) => !c.questStarted, quest: true },
        ...TOPICS.filter((r) => r.to !== 'quest')],
    },
    questTake: {
      says: ['Look low and look high. Quest taken: 0 of 10 pages.'],
      replies: TOPICS.filter((r) => r.to !== 'quest'),
    },
    // (he holds the circlet out to the hero while this shows: world/scholarRounds.ts `offer`, told by ui/talk.ts)
    questHand: {
      says: ['All ten! The circlet is yours. Not for wearing: set it in your homestead, and every hero moves faster.'],
      again: ['The circlet still waits for you.'],
      replies: [{ text: 'Take the circlet.', to: null, act: 'reward', quest: true }, { text: 'Not yet.', to: null }],
    },
    questDone: {
      says: ['The circlet rests in your homestead: +2% movement speed for every hero, forever.'],
      replies: TOPICS,
    },
  },
};

/** The tavern's keeper (entities/models/keeper.ts): a free ale offered, and a word about his house. */
const BEER: TalkReply = { text: 'A free beer, please.', to: null, act: 'ale' };
const DONE: TalkReply = { text: 'Another time.', to: null };
export const TUNWELL: Speaker = {
  id: 'keeper',
  name: KEEPER.name,
  title: KEEPER.title,
  portrait: 'bertram',
  start: () => 'start',
  nodes: {
    start: {
      says: ['Come in! First one is on the house.'],
      replies: [BEER, { text: 'About this place?', to: 'house' }, DONE],
    },
    house: {
      says: ['Form a party at the round table by the hearth. The board by the door has the notices.'],
      replies: [BEER, DONE],
    },
  },
};

/** Odo behind his counter (entities/models/merchant.ts): his trade and his curios, each bought through him (from
 *  Victor's review of #1076: a curio used walks the hero to the counter and he talks of it, then the buy; his talk has
 *  a Curios choice). His id is his counter's object's, which opens it (data/houses/merchant.ts). */
const TRADE: TalkReply = { text: 'Show me your gear.', to: null, act: 'trade' };
const CURIOS: TalkReply = { text: 'Show me your curios.', to: null, act: 'curios', when: (c) => c.curiosLeft > 0 };
const SO_LONG: TalkReply = { text: 'Not today.', to: null };
export const ODO: Speaker = {
  id: 'shopCounter',
  name: 'Odo',
  title: 'Merchant of fine things',
  portrait: 'odo',
  start: (c) => (c.curio ? 'ask' : 'start'),
  nodes: {
    start: {
      says: [(c) => (c.curiosLeft > 0 ? 'Gear for gear, no coin. What will it be?'
        : 'Gear for gear, no coin. Curios are sold out today.')],
      replies: [TRADE, CURIOS, { text: 'About the curios?', to: 'curios' }, SO_LONG],
    },
    curios: {
      says: ['Up to four a day, fresh every day. What you buy goes to your homestead’s living room.'],
      replies: [TRADE, CURIOS, SO_LONG],
    },
    ask: {
      says: [(c) => `The ${c.curio?.name ?? 'piece'}: ${c.curio?.price ?? 'gear'}, or gear worth as much. No change given.`],
      replies: [{ text: 'I\'ll take it.', to: null, act: 'buyCurio' },
        { text: 'Show me your other curios.', to: null, act: 'curios' }, TRADE, SO_LONG],
    },
  },
};

export const SPEAKERS: Record<string, Speaker> = { keeper: TUNWELL, scholar: HOLLIS, shopCounter: ODO };
