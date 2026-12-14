// Record a real cast. Keep game imports lazy for lab comparisons.
import type { Lab } from '../lab';
export interface BoltTake { film: boolean; close: boolean; canary: boolean }

export async function boltswat(lab: Lab, options: BoltTake) {
  const { recordBolt } = await import('../boltTake');
  return recordBolt(lab, options);
}
