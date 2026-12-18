// The screens of their own, a folder each (src/ui/screens/<id>/: its module, its panel's markup `<id>.html` and its
// styles `_<id>.scss`), found here, and by the build for their markup and styles (vite.config.ts `htmlParts` and
// `screenStyles`): a new screen is a folder, and touches neither main.ts, index.html nor the stylesheets' list. Each
// module registers itself (`screen` in screenKit.ts) and, if it's a dialog, its open and close (ui/dialogs.ts).
import { SCREENS } from './screenKit';

// Worker entry points run only in their own scope. Importing them here would
// install the chess search listener on window and build the Wisp mesh at boot.
import.meta.glob(['./screens/*/*.ts', '!./screens/*/*.worker.ts'], { eager: true });

/** Every screen started, as the game boots. */
export function initScreens(): void {
  for (const s of SCREENS) s.init();
}

/** Every screen's step for this frame. */
export function frameScreens(): void {
  for (const s of SCREENS) s.frame?.();
}
