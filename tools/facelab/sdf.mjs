// Face harness: our head's distance field (src/entities/models/face.ts) loaded in Node through Vite, for the fitter
// (fit.mjs) and the head's sections (section.mjs). The analysis page evaluates the same module in the browser
// (analysis/dense/headField.ts).
import { createServer } from 'vite';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');

/** face.ts as a module, through a Vite server with no HTTP side (close it when done) */
export async function loadFace() {
  const server = await createServer({
    root: ROOT,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  });
  const face = await server.ssrLoadModule('/src/entities/models/face.ts');
  return { face, close: () => server.close() };
}
