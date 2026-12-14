// Times in the supplied Hollis recording. Cut only in the room tone. The voice and the captions
// share each added pause, so one can never run ahead of the other when the timing changes.
import { CHALLENGE_REWARD } from '../data/quests/challenges';

export const hollisLines = [
  { cut: 0, spoken: 0, delay: 0.28, level: 1.95, text: 'Forty winters, and no one’s ever asked to borrow this book.' },
  { cut: 4.51, spoken: 4.8, delay: 0.28, level: 1.18, text: 'A good place for a vault, wouldn’t you say?' },
  { cut: 7.78, spoken: 8.16, delay: 0.28, level: 1, text: 'There you are. The Marshal’s Medallion.' },
  { cut: 11, spoken: 11.27, delay: 0.28, level: 1.28, text: 'Watch the rim.' },
  { cut: 12.3, spoken: 12.59, delay: 0.28, level: 0.86, text: 'It remembers your victories.' },
  { cut: 14.4, spoken: 14.62, delay: 0.42, level: 1, text: 'Each new challenge won at the War Table lights one stone.' },
  { cut: 18.04, spoken: 18.24, delay: 0.46, level: 1,
    text: `Each stone gives all your heroes ${CHALLENGE_REWARD.energyPerClear}% more maximum energy.` },
  { cut: 22.4, spoken: 22.67, delay: 0.5, level: 1.24, text: 'Take it. You’ve earned that light.' },
];
