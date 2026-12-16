// Short, seated reactions for tabletop screens. The normal village emote system
// takes care of gear, animation and sending the reaction to nearby players.
import { CHESS_REACTIONS, EMOTES, type EmoteDef } from '../data/emotes';
import { emoteFree, playEmote } from '../game/emotes';
import { G } from '../state';
import { emoteIcon } from './screens/emotes/emoteIcons';

export const handsFree = () => G.player.sitting.sat && !G.player.chessPose && !G.player.casting && emoteFree('wave');

export function tableEmotes(container: HTMLElement, done: () => void, busy: () => void): void {
  function choice({ id, name }: EmoteDef) {
    const button = document.createElement('button');
    button.className = 'table-emote';
    button.dataset.emote = id;
    button.innerHTML = emoteIcon(id) + '<span>' + name + '</span>';
    button.onclick = () => {
      if (!handsFree() || !playEmote(id)) busy();
      else done();
    };
    return button;
  }
  function row(gestures: readonly EmoteDef[]) {
    const group = document.createElement('div');
    group.className = 'ww-reactions';
    group.append(...gestures.map(choice));
    return group;
  }
  container.replaceChildren(row(EMOTES.filter(e => e.lasts)), row(CHESS_REACTIONS));
}
