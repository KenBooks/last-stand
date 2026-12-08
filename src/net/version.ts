// Whether two pages are on versions that can play together, and what the player is told where they aren't (from
// Kenneth: an invite to a friend on another version must say it didn't work, and which of the two is on the older
// one). Co-op's protocol (`protocol.ts`) says whether they can; being a hash it says nothing of which came first, so
// the builds' times do.

/** A page's build as its presence says it: its co-op protocol and when it was built (ms). */
export interface Build { v: number; at: number }

/** What `mine` is told of inviting or joining `name`, whose page is `theirs`; '' where they can play together, or
 *  where nothing is known of theirs (`undefined`: a saves service from before it passed builds on). A page that
 *  says none (`null`) is from before pages did, which this game's protocol can't play with. */
export function versionProblem(mine: Build, theirs: Build | null | undefined, name: string): string {
  if (theirs === undefined || theirs?.v === mine.v) return '';
  return theirs && theirs.at > mine.at
    ? 'You\'re on an older version. Reload the page, then try again.'
    : `${name} is on an older version. Ask them to reload the page.`;
}
