// The medallion hanging above the launch button. Each distinct clear lights one pip and one stone.
// The first leads to Hollis. After collection show the current bonus and the charge limit.
import { CHALLENGE_REWARD } from '../data/quests/challenges';
import { challengeRewardDone, challengeRewardReady, challengesCleared, challengesNeed } from '../game/challengeReward';
import { CHALLENGE_IDS } from '../data/challenges';
import { medallionSvg } from './medallionArt';
import { onLobbyRender } from './menus';

/** the picture's own drawing's middle: the disc, its bale and its drop (its viewBox's x, y, width and height) */
const ICON_VIEW = '48 0 104 120';

// A continuous row of stones matches the count lit on the medallion, in any order of completion.
function stone(lit: boolean): string {
  return `<svg viewBox="0 0 18 18"><path d="M9 1 17 9 9 17 1 9Z" fill="#0a1017" stroke="${lit ? '#edca85' : '#78694e'}"/>
    ${lit ? '<path d="M9 3 15 9 9 15 3 9Z" fill="#36c8eb"/><path d="M3 9 9 3 15 9 9 7 9 15Z" fill="#d8ffff"/>'
      : '<path d="M9 6 12 9 9 12 6 9Z" fill="#49443b"/>'}</svg>`;
}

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
  const icon = card.querySelector('.wr-icon');
  const pips = card.querySelector('.wr-pips');
  const cleared = challengesCleared(), need = challengesNeed(), done = challengeRewardDone(), ready = challengeRewardReady();
  const key = `${cleared.join()}|${done}|${ready}`;
  if (key === said) return;
  said = key;
  if (icon) {
    const art = (layer: 'chain' | 'disc') => medallionSvg(`wr-${layer}`, 'wr-art', cleared.length, true, layer)
      .replace('viewBox="0 0 200 120"', `viewBox="${ICON_VIEW}"`)
      .replace('rx="90" ry="56"', 'rx="51" ry="51"');
    icon.innerHTML = `<span class="wr-pendant">${art('chain')}${art('disc')}</span>`;
  }
  card.classList.toggle('done', done);
  card.classList.toggle('ready', ready);
  if (pips) pips.innerHTML = CHALLENGE_IDS.map((_, i) => stone(i < cleared.length)).join('');
  const per = CHALLENGE_REWARD.energyPerClear;
  const bonus = cleared.length * per;
  const next = !cleared.length ? 'Clear any challenge to unlock'
    : ready ? 'Collect from Hollis in the library'
    : cleared.length === need ? 'Fully charged'
    : `+${per}% per new clear, up to +${need * per}%`;
  say(card.querySelector('.wr-name'), CHALLENGE_REWARD.rewardItem);
  say(card.querySelector('.wr-line'), done ? `+${bonus}% max energy for all heroes` : `+${per}% max energy per new clear`);
  say(card.querySelector('.wr-count'), `${cleared.length} / ${need}`);
  say(card.querySelector('.wr-next'), next);
}

onLobbyRender(renderWarReward);
