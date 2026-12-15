// A battleground title and a continuous hold indicator, drawn directly by the UI kit.
import { Panel, everyLayer, layer } from './kit/panel';
import { OUTLINE } from './overlay/paint';
import { holdToSkip } from './holdToSkip';

const LAYER = 60;
const GOLD = '#e3c693';

/** Give back only the layers the scene took away. Pause can return them temporarily. */
export function introCard(name: string) {
  const hidden = new Set<Panel>();
  const root = new Panel(layer(LAYER), { position: 'absolute', inset: 0 }, {}, 'ui');
  const title = new Panel(root, { position: 'absolute', inset: ['auto', 0, '16%', 0],
    direction: 'column', alignItems: 'center', gap: 8 }, { opacity: 0 });
  const label = new Panel(title).say(name, {
    face: 'display', size: 27, spacing: 5, upper: true, color: '#fff0d2', shadows: OUTLINE,
  });
  const trim = new Panel(title, { direction: 'row', alignItems: 'center', gap: 9 });
  const rule = () => new Panel(trim, { width: 54, height: 1 }, { fill: GOLD, opacity: 0.7 });
  rule();
  new Panel(trim, { width: 6, height: 6 }, { fill: GOLD, radius: 3 });
  rule();

  const skip = holdToSkip(root);

  function show(on: boolean): void {
    root.show(on);
    skip.show(on);
    if (on) {
      for (const [z, panel] of everyLayer()) {
        // Keep the phone's turn notice above the scene.
        if (z !== LAYER && z < 200 && panel.seen) {
          hidden.add(panel);
          panel.show(false);
        }
      }
    } else {
      for (const panel of hidden) panel.show(true);
      hidden.clear();
    }
  }

  show(true);
  return {
    label, prompt: skip.root, fill: skip.fill, show, updateSkip: skip.update,
    frame(opacity: number) {
      title.look({ opacity });
    },
    close() {
      show(false);
      skip.close();
      root.remove();
    },
  };
}
