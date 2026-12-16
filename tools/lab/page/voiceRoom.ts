import { VoiceRoom } from '../../../src/audio/voiceRoom';

// Three identical clicks in one stream. Turn the camera round for the second, back away for
// the third and close the door during its decay. Read the rendered samples in both ears.
export async function checkVoiceRooms(lines: string[], problems: string[], canary: boolean): Promise<void> {
  const rate = 48000;
  for (const room of ['merchant', 'tavern', 'library'] as const) {
    const ctx = new OfflineAudioContext(2, rate * 2, rate);
    const space = new VoiceRoom(room, ctx.destination);
    const source = ctx.createBufferSource();
    const clicks = ctx.createBuffer(1, rate * 1.25, rate);
    for (const ms of [0, 600, 1200]) clicks.getChannelData(0)[ms * 48] = 0.5;
    source.buffer = clicks;
    const bypass = canary && room !== 'library';
    source.connect(bypass ? ctx.destination : space.input);
    space.place(-1.5, 0, 0, 1, 0, true);
    source.start();
    const turn = ctx.suspend(0.3), move = ctx.suspend(0.9), leave = ctx.suspend(1.25);
    const result = ctx.startRendering();
    await turn;
    space.place(-1.5, 0, 0, -1, 0, false);
    await ctx.resume();
    await move;
    space.place(-7.5, 0, 0, -1, 0, false);
    await ctx.resume();
    await leave;
    if (!canary) space.disconnect();
    await ctx.resume();
    const buffer = await result;
    function energy(from: number, to: number, ears = [0, 1]): number {
      let sum = 0;
      for (const ear of ears) {
        const samples = buffer.getChannelData(ear);
        for (let i = from * 48; i < to * 48; i++) sum += samples[i] ** 2;
      }
      return sum;
    }
    const db = (a: number, b: number) => 10 * Math.log10(a / b);
    const left = db(energy(0, 8, [0]), energy(0, 8, [1]));
    const right = db(energy(600, 608, [1]), energy(600, 608, [0]));
    const drop = db(energy(600, 648), energy(1200, 1248));
    const tail = db(energy(8, 250), energy(0, 8));
    const outside = energy(1260, 2000);
    lines.push(`${room}: left ${left.toFixed(1)} / right ${right.toFixed(1)} dB, drop ${drop.toFixed(1)} dB, reflections ${tail.toFixed(1)} dB, outside ${outside}`);
    for (const [name, pass] of Object.entries({
      bearing: left > 6 && right > 6, distance: drop > 8, reflections: tail > -30 && tail < -12,
    })) {
      if (bypass && pass) problems.push('canary: missed bypassed ' + name + ' in ' + room);
      if (!canary && !pass) problems.push(room + ': voice ' + name);
    }
    if (!canary && outside !== 0) problems.push(room + ': audible reflections outside');
    if (canary && !bypass && !(outside > 0)) problems.push('canary: missed the library echo outside');
  }
}
