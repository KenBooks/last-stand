// Shared by the audio on the page and the bill poses in the furniture worker.
export const DOVE_CUES = { coo: .63, flutter: 5.06 };
export type Bird = 'macaw' | 'blueTit' | 'barnOwl';
export const songTimes = { macaw: 2.04, blueTit: 3.34, barnOwl: 4.16 };
export const cycles = { macaw: 17.2, blueTit: 13.8, barnOwl: 21.6 };

// Offset, length, start and end frequency, pitch arc, relative level.
export const calls = {
  macaw: [[0, .27, 918, 1450, 430, .82], [.335, .39, 1390, 815, 237, 1]],
  blueTit: [[0, .108, 4410, 3270, 560, .84], [.187, .102, 4150, 3560, 703, .9],
    ...Array.from({ length: 8 }, (_, i) => [.38 + .068 * i, .06, 3720 + 147 * Math.sin(i), 2640, 380, .85 - i * .054])],
  barnOwl: [[0, .57, 820, 558, 266, .94], [.71, .29, 710, 510, 87, .57]],
};

export function calling(id: Bird, phase: number) {
  let open = 0;
  for (const [at, len] of calls[id]) {
    const u = (phase - songTimes[id] - at) / len;
    if (u > 0 && u < 1) open = Math.sin(Math.PI * u);
  }
  return open;
}
