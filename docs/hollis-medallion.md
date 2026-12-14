# Brother Hollis and the Marshal’s Medallion

The film runs for 26 seconds from **Take the medallion**. It ends on the artifact card. Hollis speaks through timed subtitles in the game. Use the following brief for a recorded performance and an orchestral version of the in-game cue.

## Voice prompt

> Play Brother Hollis, the elderly keeper of a village library. You are speaking to one visitor across a candlelit desk. A low, slightly weathered voice, clear consonants, soft breath, no theatrical growl. Let a smile through the opening joke. Keep the next question conspiratorial, almost a whisper. When you finally see the medallion, say “There you are” to an old friend. Turn back to the visitor on “Watch the rim.” Give them a moment to see the light. Speak plainly and warmly about what it does. Put the weight on “all” and take quiet pride in “earned.” Deliver the seven lines below as separate clean, dry takes. No narration, sound effects, music or added words.

| Start | Hollis | Direction |
| --- | --- | --- |
| 0.0 s | Forty winters, and no one’s ever asked to borrow this book. | A private joke. Look down at the last word. |
| 3.9 s | A good place for a vault, wouldn’t you say? | Let the latch answer. |
| 7.6 s | There you are. The Marshal’s Medallion. | Pause as his hands close under the rim. |
| 11.3 s | Watch the rim. It remembers your victories. | Finish before the first light at 14 s. |
| 14.6 s | Each new challenge won at the War Table lights one stone. | Emphasize “new.” Repeating a win adds nothing. |
| 18.7 s | Each stone gives all your heroes one percent more maximum energy. | A promise to every hero on this save. |
| 23.0 s | Take it. You’ve earned that light. | Finish by 25.6 s. |

## Music prompt

> Write an original 26-second instrumental fantasy chamber cue for a secret in a candlelit library. D minor, 60 BPM, intimate and close. Leave room in the middle register for an older man speaking. Open with a breath of room tone and a soft bowed D and A. At 3.8 seconds, pluck D, F, A on a gut-string harp as the leather cover opens and a brass dial turns. Leave space for the two latch clicks. At 6.5 seconds, let a low B-flat and F bloom beneath the reveal. At 9 seconds, bring in viola as two hands lift a small gold medallion. At 11 seconds, bring back the opening fifth. At 14 seconds, let one clear glass harmonic answer the first light. Warm the harmony under the blessing. At 22 seconds resolve quietly to D major, let the last line stand alone and decay to silence by 26 seconds. No drums, vocals, choir, trailer hits or loop. Deliver a 48 kHz stereo WAV and a separate dry glass-note stem.

Keep the glass notes separate from the backing track. The game sounds one at 14 seconds and one every 0.42 seconds thereafter for each additional distinct win. A single win makes one light. Ten fill the rim. The first clear of a challenge counts once across all heroes and battlegrounds in a save slot.

## Review

- `npm run lab -- training --gift 1` follows the offer, the vault, the lift, the lights and the reward card.
- `npm run lab -- training --gift 10 --film --screen 960x540@1` writes a 20 fps sequence and `score.wav` in `tools/lab/out/training/frames`. The WAV contains the cutscene music and latch sounds, without the surrounding village music.
- `npm run lab -- training --gift 1 --skip --screen 751x298@1` checks a reduced-motion run and a touch skip while the vault is open.
