// Use the deployed preview for the films and local builds for regression tests.
export default {
  summary: 'seat four players on the live Wordwatch PR preview, verify hidden seals and record both Sun seats',
  help: 'play a private four-player round on the live Wordwatch preview and film the Sun keeper and reader',
  options: {
    filmEight: { kind: 'switch', help: 'stage eight independent game pages on the live PR with a memory cutoff' },
    mixed: { kind: 'switch', help: 'record two preview clients with six simulated guests, labeled in the film' },
    rehearsal: { kind: 'switch', help: 'check the deployed site and local relay with just two pages' },
    battles: { kind: 'switch', help: 'split a village across the Crypt and Thornwood' },
    eight: { kind: 'switch', help: 'two rendered clients and six socket guests on a local relay' },
  },
  async run(options) {
    const { liveGame, localTable, filmTable } = await import('../wordwatchPreview.mjs');
    if (options.mixed) return filmTable(8, true);
    if (options.filmEight || options.rehearsal) return filmTable(options.rehearsal ? 2 : 8);
    return options.battles ? localTable(3) : options.eight ? localTable() : liveGame();
  },
};
