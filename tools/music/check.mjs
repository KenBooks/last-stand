// `npm run check:music`: the music's gate (gate.ts), its TypeScript run by Node itself, below normal priority as
// every harness runs. The rules that decode need ffmpeg on the path; `--files-only` needs nothing.
import { lowerProcess } from '../lab/node/priority.mjs';
import { main } from './gate.ts';

lowerProcess();
await main(process.argv.slice(2));
