// The four-seat film uses the deployed preview. Eight seats use this checkout's relay and preview build.
export default {
  summary: 'seat four players on the live Wordwatch PR preview, verify hidden seals and record both Sun seats',
  help: 'play a private four-player round on the live Wordwatch preview and film the Sun keeper and reader',
  options: { battles: { kind: 'switch', help: 'split a village across the Crypt and Thornwood' }, eight: { kind: 'switch', help: 'two rendered clients and six socket guests on a local relay' } },
  async run(options) {
    const { liveGame, localTable } = await import('../wordwatchPreview.mjs');
    return options.battles ? localTable(3) : options.eight ? localTable() : liveGame();
  },
};
