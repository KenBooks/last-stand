// `fightCameraWall`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { FightCameraOptions } from '../fightCameraWall';

/** `lab camerawall`: the camera kept on his side of each battleground's outer wall. */
export async function fightCameraWall(lab: Lab, command: FightCameraOptions): Promise<Report> {
  const { fightCameraWall: measure } = await import('../fightCameraWall');
  return measure(lab, command);
}
