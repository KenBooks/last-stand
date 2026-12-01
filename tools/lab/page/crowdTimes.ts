// A wave's foes made many times as many (tools/lab: `perf --wave n --crowd k`): every group the wave sends holds each
// of its foes `k` times, and the most it lets stand at once is `k` times its own (`WAVES.maxAlive`, 38 at wave 36), so
// the fight is as crowded as a game `k` times as rich in foes would make it. What's measured is what a crowd that size
// costs the frame: the foes' update (their AI, their motion, their poses), their draws and the GPU (from the owner:
// "ok 40 foes is slow... how can we make 4000 foes fast?").
import { G } from '../../../src/state';
import { WAVES } from '../../../src/data/waves';
import { Player } from '../../../src/entities/player';

/** The wave's own most standing made `times` as many from here on, the hero unhurt (`heroUnhurt`); returns what
 *  puts both back. */
export function moreMayStand(times: number): () => void {
  const own = WAVES.maxAlive;
  WAVES.maxAlive = (wave: number, party?: number) => own(wave, party) * times;
  const hurtBack = heroUnhurt();
  return () => {
    WAVES.maxAlive = own;
    hurtBack();
  };
}

/**
 * The local hero takes no blow from here on, as the developer mode's God mode has it; returns what puts it back.
 * The lab's hold of his health refills him each frame, but ten times a wave's foes took more than his whole life
 * between two frames, and the run ended before the arena filled.
 */
export function heroUnhurt(): () => void {
  const take = Player.prototype.takeDamage;
  Player.prototype.takeDamage = function (this: Player, ...args: Parameters<Player['takeDamage']>) {
    if (this.local) return null;
    return take.apply(this, args);
  };
  return () => {
    Player.prototype.takeDamage = take;
  };
}

/** Every group still queued in the run's wave made to hold each of its foes `times` times. */
export function crowdQueued(times: number): void {
  const run = G.run;
  if (!run) throw new Error('lab: perf --crowd: no run');
  run.queue = run.queue.map((group) => group.flatMap((unit) => Array.from({ length: times }, () => ({ ...unit }))));
}
