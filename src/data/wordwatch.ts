// Wordwatch at the Ember & Oak. The Wisp draws four pairs, with decoys from other families.
export const FAMILIES = [
  'Orchard apple pear plum branch', 'Winter frost snow sleigh ice', 'Ocean tide wave salt reef',
  'Royal crown throne queen king', 'Sky cloud sun moon star', 'Smith anvil iron bellows hammer',
  'Bakery bread flour oven crust', 'Forest oak pine moss leaf', 'Harvest wheat scythe grain field',
  'Wizard wand rune spell robe', 'Voyage sail mast anchor helm', 'Music harp drum horn flute',
  'Stable horse saddle hay rein', 'Dawn dew rooster east dawnlight', 'Library book ink shelf quill',
  'Rain storm drop puddle mist', 'Fire spark ember coal ash', 'River stream bridge trout bank',
  'Bird wing beak nest feather', 'Tailor thread silk needle cloth', 'Castle gate wall moat tower',
  'Miner pick ore tunnel stone', 'Market stall trade coin price', 'Garden rose lily thorn seed',
  'Archer bow arrow target string', 'Tavern ale mug bench cask', 'Wolf fang paw howl pack',
  'Bee hive wax honey sting', 'Temple bell prayer monk shrine', 'Journey road boot map camp',
  'Light candle torch lamp beam', 'Healer balm herb wound tonic', 'Dream sleep pillow night bed',
  'Kitchen pot spoon onion broth', 'Time sand clock hour hand', 'Treasure chest key gold gem',
].map(row => row.split(' '));

export const SEALS = { sun: 'Sun', moon: 'Moon', fog: 'Fog', crow: 'Crow' } as const;
export const GOAL = 8;
export const DAWN = 6;
export const SIDE = 5;
