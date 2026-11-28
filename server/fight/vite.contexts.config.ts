// The fight's server build as one script with no imports (`dist/contexts/fight.cjs`), for rooms run as V8 contexts of
// one worker: each context runs the script for itself (its own `G`, its own modules' state) while the worker compiles
// it once. The boss chunks are inlined, as a context can't import a module. Otherwise the server's build as it is
// (vite.config.ts).
import { mergeConfig } from 'vite';
import { resolve } from 'node:path';
import base from './vite.config.ts';

export default mergeConfig(base, {
  build: {
    outDir: resolve(import.meta.dirname, 'dist/contexts'),
    rollupOptions: { output: { format: 'cjs', codeSplitting: false, entryFileNames: 'fight.cjs' } },
  },
});
