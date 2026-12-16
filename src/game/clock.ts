// The hour the village is lit for: the player's own clock, or in co-op the host's (its time zone, sent as a guest joins
// and with the lobby's choices: net/session.ts), so the party stands in the same light. `?hour=` sets it (the lab's
// pictures, a look at the night by day).

/** the host's offset from UTC as `Date.getTimezoneOffset` gives it (minutes), or null: the player's own */
let hostOffset: number | null = null;
let fixed = ((): number | null => {
  const asked = new URLSearchParams(location.search).get('hour');
  const h = asked === null ? NaN : Number(asked);
  return Number.isFinite(h) ? ((h % 24) + 24) % 24 : null;
})();

/** The hour held whatever the clock says (the lab's pictures at set hours), or null to follow the clock again. */
export function holdHour(h: number | null): void { fixed = h === null ? null : ((h % 24) + 24) % 24; }

/** The hour held (`holdHour`, `?hour=`), or null while the clock is followed. */
export const heldHour = (): number | null => fixed;

/** The co-op host's time zone (its `getTimezoneOffset`), or null to go by the player's own clock again. */
export function setHostOffset(minutes: number | null): void { hostOffset = minutes; }

/** This game's offset from UTC, as a host sends it (minutes). */
export const ownOffset = (): number => new Date().getTimezoneOffset();

/** The village clock runs continuously. Only the shadow camera samples it less often (world/skyClock.ts). */
export function hourNow(at?: Date): number {
  if (fixed !== null) return fixed;
  const now = at ?? new Date();
  const offset = hostOffset ?? now.getTimezoneOffset();
  const ms = now.getTime() % 86_400_000 - offset * 60_000;
  return ((ms + 86_400_000) % 86_400_000) / 3_600_000;
}
