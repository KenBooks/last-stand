// `npm run music -- <command>`: the music tool (README.md), its TypeScript run by Node itself, below normal priority
// as every harness runs (its analysis takes the CPU a few seconds a piece). Needs ffmpeg on the path.
import { lowerProcess } from '../lab/node/priority.mjs';
import { main } from './cli.ts';

lowerProcess();
main(process.argv.slice(2));
