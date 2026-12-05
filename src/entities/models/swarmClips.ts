// The swarm's pose bank's clips: the rows each foe kind's bank holds, in order. The engine's kept swarm is told them
// (`SwarmKept.set_clip`: 0 idle, 1 walk, n + 1 the clip a slot's action n plays) and `swarmBank.ts` bakes them.

export const IDLE_FRAMES = 8;
export const WALK_FRAMES = 12;
export const ATTACK_FRAMES = 8;
export const SLAM_FRAMES = 8;
export const THROW_FRAMES = 8;
export const DEAD_FRAMES = 6;
export const IDLE_START = 0;
export const WALK_START = IDLE_START + IDLE_FRAMES;
export const ATTACK_START = WALK_START + WALK_FRAMES;
export const SLAM_START = ATTACK_START + ATTACK_FRAMES;
export const THROW_START = SLAM_START + SLAM_FRAMES;
export const DEAD_START = THROW_START + THROW_FRAMES;
export const TOTAL_ROWS = DEAD_START + DEAD_FRAMES;

/** In the engine's order: idle, walk, then an action's: attack (1), slam (2), throw (3), dead (4). */
export const SWARM_CLIPS: readonly { start: number; frames: number }[] = [
  { start: IDLE_START, frames: IDLE_FRAMES },
  { start: WALK_START, frames: WALK_FRAMES },
  { start: ATTACK_START, frames: ATTACK_FRAMES },
  { start: SLAM_START, frames: SLAM_FRAMES },
  { start: THROW_START, frames: THROW_FRAMES },
  { start: DEAD_START, frames: DEAD_FRAMES },
];
