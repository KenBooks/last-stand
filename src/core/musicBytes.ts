// The music's files as they came (src/core/music.ts), by address, kept for the page's life: each is fetched once
// however often it's played (a loop's next lap, a track let go and wanted again, the battle track run after run), so
// the page asks for no file twice. Small beside what they decode to: the four tracks' chunks are 1.84 MB, their whole
// MP3s (where Opus won't decode) 4.9; decoded, a minute of music is 20 MB, and that alone is let go.

/** each file asked for, by address: its bytes, or on their way */
const kept = new Map<string, Promise<ArrayBuffer>>();

/** `url`'s bytes, fetched the first time, a copy each time (decoding takes the bytes it's given away). A fetch that
 *  fails is forgotten, so the next ask tries again. */
export async function musicBytes(url: string): Promise<ArrayBuffer> {
  let bytes = kept.get(url);
  if (!bytes) {
    bytes = fetchBytes(url);
    kept.set(url, bytes);
    bytes.catch(() => kept.delete(url));
  }
  return (await bytes).slice(0);
}

/** Every file let go (the lab's: a visit measured as a first one, and a canary played as before they were kept). */
export function forgetMusicBytes(): void {
  kept.clear();
}

async function fetchBytes(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`music: ${url}: ${response.status}`);
  return response.arrayBuffer();
}
