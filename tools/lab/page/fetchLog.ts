// The bytes of what the page fetches, by address, while a measure listens (`musicstream`'s visits, `music`'s rounds):
// `fetch` wrapped, each response read from a clone so the page's own reading is untouched.

/** `url` as a whole address (the bundle's are relative to the page). */
export function hrefOf(url: string): string {
  return new URL(url, location.href).href;
}

/** The bytes of each address `wanted` takes, fetched while it's on, by address. */
export class FetchLog {
  readonly bytes = new Map<string, number>();
  /** how many times each was fetched */
  readonly counts = new Map<string, number>();
  private readonly original = window.fetch;

  constructor(private readonly wanted: (url: string) => boolean) {
    const log = this;
    window.fetch = async function fetchLogged(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      const response = await log.original.call(window, input, init);
      const url = hrefOf(input instanceof Request ? input.url : String(input));
      if (!log.wanted(url)) return response;
      log.counts.set(url, (log.counts.get(url) ?? 0) + 1);
      log.bytes.set(url, (await response.clone().arrayBuffer()).byteLength);
      return response;
    };
  }

  /** Every byte fetched of the addresses taken. */
  total(): number {
    return [...this.bytes.values()].reduce((sum, bytes) => sum + bytes, 0);
  }

  /** The page's own `fetch` put back. */
  remove(): void {
    window.fetch = this.original;
  }
}
