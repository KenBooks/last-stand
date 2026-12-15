// A live preview has its own clock and deployed server. No local game page is used.
export default {
  summary: 'seat four players on the live Wordwatch PR preview, verify hidden seals and record both Sun seats',
  help: 'play a private four-player round on the live Wordwatch preview and film the Sun keeper and reader',
  options: {},
  async run() {
    const { liveGame } = await import('../wordwatchPreview.mjs');
    return liveGame();
  },
};
