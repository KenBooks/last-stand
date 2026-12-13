// The medallion below the Challenges board. Each distinct clear lights one pip and one stone.
// The first leads to Hollis. After collection show the current bonus and how many challenges remain.
import { CHALLENGE_REWARD } from '../data/quests/challenges';
import { challengeRewardDone, challengeRewardReady, challengesCleared, challengesNeed } from '../game/challengeReward';
import { CHALLENGE_IDS } from '../data/challenges';
import { medallionSvg } from './medallionArt';
import { onLobbyRender } from './menus';

/** the picture's own drawing's middle: the disc, its bale and its drop (its viewBox's x, y, width and height) */
const ICON_VIEW = '56 10 88 106';

/** the words written last, so the page is only touched as they change */
let said = '';

/** `el`'s words, if they changed */
function say(el: Element | null, words: string): void {
  if (el && el.textContent !== words) el.textContent = words;
}

/** The card written as the reward stands. */
function renderWarReward(): void {
  const card = document.getElementById('war-reward');
  if (!card) return;
  // (its picture and its pips made once)
  const icon = card.querySelector('.wr-icon');
  const pips = card.querySelector('.wr-pips');
  if (pips && pips.children.length !== CHALLENGE_IDS.length) {
    pips.replaceChildren(...CHALLENGE_IDS.map((id) => {
      const pip = document.createElement('span');
      pip.className = 'wr-pip';
      pip.dataset.challenge = id;
      return pip;
    }));
  }
  const cleared = challengesCleared(), need = challengesNeed(), done = challengeRewardDone(), ready = challengeRewardReady();
  const key = `${cleared.join()}|${done}|${ready}`;
  if (key === said) return;
  said = key;
  if (icon) icon.innerHTML = medallionSvg('wr-med', 'wr-art', cleared.length, false)
    .replace('viewBox="0 0 200 120"', `viewBox="${ICON_VIEW}"`);
  card.classList.toggle('done', done);
  card.classList.toggle('ready', ready);
  pips?.querySelectorAll<HTMLElement>('.wr-pip').forEach((pip) => {
    pip.classList.toggle('on', cleared.includes(pip.dataset.challenge as (typeof CHALLENGE_IDS)[number]));
  });
  say(card.querySelector('.wr-name'), CHALLENGE_REWARD.rewardItem);
  say(card.querySelector('.wr-line'), CHALLENGE_REWARD.rewardShort);
  const left = need - cleared.length;
  const charge = `+${cleared.length * CHALLENGE_REWARD.energyPerClear}% energy`;
  const next = done ? `${charge} · ${left ? `${left} left` : 'Fully charged'}`
    : ready ? 'See Hollis in the library' : 'Clear one to unlock';
  say(card.querySelector('.wr-count'), `${cleared.length} / ${need} · ${next}`);
}

onLobbyRender(renderWarReward);
