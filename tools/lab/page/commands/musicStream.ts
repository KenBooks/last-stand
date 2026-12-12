// `musicStream`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { MusicStreamOptions } from '../musicStream';

/**
 * `lab musicstream`: each track's chunks checked at their joins as this browser decodes them, and a visit to it
 * streamed (what it fetched, what it held); a join heard, a budget passed or a canary missed is a problem.
 */
export async function musicStream(lab: Lab, command: MusicStreamOptions): Promise<Report> {
  const { musicStream: streamRound } = await import('../musicStream');
  return streamRound(lab, command);
}
