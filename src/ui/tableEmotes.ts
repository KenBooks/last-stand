// Short, seated reactions for tabletop screens. The normal village emote system
// takes care of gear, animation and sending the reaction to nearby players.
import { EMOTES } from '../data/emotes';
import { playEmote } from '../game/emotes';
import { G } from '../state';
import { emoteIcon } from './screens/emotes/emoteIcons';

export function tableEmotes(container: HTMLElement, done: () => void, busy: () => void): void {
  container.replaceChildren(...EMOTES.filter(e => e.lasts).map(({ id, name }) => {
    const button = document.createElement('button');
    button.className = 'table-emote';
    button.innerHTML = emoteIcon(id) + '<span>' + name + '</span>';
    button.onclick = () => {
      if (!G.player.sitting.sat || G.player.chessPose || G.player.casting || !playEmote(id)) busy();
      else done();
    };
    return button;
  }));
}
