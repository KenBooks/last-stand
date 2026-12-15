// Record a real cast. Keep game imports lazy for lab comparisons.
import type { Lab } from '../lab';
export type Timing = 'timed' | 'early' | 'late' | 'idle' | 'leftIn' | 'leftEdge' | 'leftOut' | 'rightIn' | 'rightEdge' | 'rightOut' | 'turnIn' | 'turnOut' | 'held' | 'charged' | 'diagonal' | 'side' | 'away' | 'rampage' | 'equipped';
export interface BoltTake { film: boolean; close: boolean; overhead: boolean; timing: Timing }

export async function boltswat(lab: Lab, options: BoltTake) {
  const { recordBolt } = await import('../boltTake');
  return recordBolt(lab, options);
}
