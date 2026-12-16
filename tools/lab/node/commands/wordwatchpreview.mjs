// The four-seat film uses the deployed preview. Eight seats use this checkout's relay and preview build.
export default {
  summary: 'seat four players on the live Wordwatch PR preview, verify hidden seals and record both Sun seats',
  help: 'play a private four-player round on the live Wordwatch preview and film the Sun keeper and reader',
  options: { eight: { kind: 'switch', help: 'exercise eight seats against this checkout and its local relay' } },
  async run(options) {
    const { liveGame, localTable } = await import('../wordwatchPreview.mjs');
    return options.eight ? localTable() : liveGame();
  },
};
