// Original vocabulary grouped for practice clues. Draw multiplayer hands uniformly across all groups.
// Use one lower-case word per card. A family name is only a hint, never part of the draw.
export const THEMES = [
  'Highland summit cliff crag ridge peak crest slope bluff ledge foothill mountain pass glacier gorge chasm '
    + 'ravine canyon valley hill knoll scree ridgeback avalanche boulder outcrop fell upland saddle pinnacle plateau '
    + 'cairn precipice hillside height crevasse highland gap ascent descent path trail stone',
  'Wildwood wood grove thicket clearing sapling twig stump root bark trunk knot burl growth ring timber lumber '
    + 'log woodchip brushwood undergrowth bramble thorn briar wildflower fern carpet lichen fungus mushroom '
    + 'toadstool spore sprout ivy vine creeper shade canopy glade woodland copse hollow bower briarwood hedgerow '
    + 'acorn pinecone resin sap stick branch',
  'Trees elm cedar ash willow birch hazel beech yew poplar maple alder fir cypress elder chestnut hawthorn '
    + 'laurel holly larch olive walnut juniper spruce lime oak pine hemlock sycamore rowan mulberry aspen palm fig '
    + 'almond pear apple plum cherry dogwood redwood teak ebony thornbush sandalwood boxwood tamarisk balsam acacia '
    + 'privet myrtle cork',
  'Blossom daisy tulip violet daffodil crocus buttercup clover bluebell snowdrop orchid rose lily poppy lavender '
    + 'iris jasmine marigold primrose dandelion hyacinth heather peony thistle nettle reed rush lotus broom foxglove '
    + 'butterwort tansy blossom bud bloom nectar pollen petal stem pistil stamen posy wreath bouquet garland leaf '
    + 'moss rosebud',
  'Meadow grass field hay weed pasture lawn turf sod heath moor plain grassland fen marsh swamp bog marshland '
    + 'wetland peat mire mud marshes flock wilds wilderness bracken nettles seedling burr pond stream pool windmill '
    + 'hedgehog hare burrow molehill firefly cricket meadowlark ox herd grazing dew',
  'Coast beach tide shore pearl inlet bay cove cape sand dune reef coral foam driftwood lagoon rock salt sea '
    + 'ocean wave spray coast gulf surf shell pebble island isle strait channel headland spit coastland estuary '
    + 'atoll beachcomb seashore tidepool sandbar archipelago shoal coastline whirlpool current brine seaweed kelp '
    + 'harbour mussel conch deep horizon shallows',
  'Waters brook river waterfall spring well delta creek ford rapids flow flood bank bend lake ditch millpond '
    + 'basin splash water drop trickle ripple backwater shallow fountain canal dam reservoir oxbow rain rainwater '
    + 'wellspring riverbed rivulet puddle icicle ice frost snowflake snow sleet steam mist spout tunnel bridge',
  'Earth land ground dirt soil clay loam dust gravel chalk shale limestone sandstone saltstone marble granite '
    + 'flint slate bedrock lava volcano crater earthquake tremor cavern cave hole pit crevice crack sinkhole mineral '
    + 'mound desert oasis forest wasteland',
  'Weather breeze gust wind gale storm thunder lightning cloud sky air moon sun star fog hail rainbow tempest '
    + 'thunderbolt blizzard whirlwind snowstorm rainstorm drizzle downpour drought heat cold autumn winter summer '
    + 'chill shadow sunrise sunset thunderclap raindrop hailstone snowfall flash moonlight starlight daylight '
    + 'snowdrift',
  'Heavens dawn dusk noon morning evening night midnight twilight nightfall daybreak light darkness sunlight '
    + 'beam ray glow halo eclipse comet planet heaven meteor nightshade crescent orbit stardust north south east '
    + 'west firmament omen day season sundown shooting skyward equinox solstice',
  'Hounds dog hound puppy pup mastiff wolf fox jackal wildcat lynx beagle greyhound terrier spaniel sheepdog '
    + 'watchdog lapdog collar paw fang fur tail nose howl whisker muzzle kennel cub den pack rabbit hunt chase track '
    + 'footprint claw scent snout pelt trap bait leash bone growl yelp snarl chain bite snare foxhound',
  'Beasts bear badger boar stag elk deer fawn moose bull cow calf horse goat sheep ram ewe lamb donkey mule pony '
    + 'pig sow hog squirrel beaver weasel mink stoat mole mouse rat shrew otter bat seal whale dolphin walrus lion '
    + 'tiger leopard panther elephant camel monkey ape hyena bison buffalo antelope gazelle ibex reindeer sloth '
    + 'mongoose mammoth brindle ferret marten roe buck doe',
  'Flock sparrow robin swallow crow raven blackbird magpie finch wren gull goose duck swan heron crane stork '
    + 'falcon hawk eagle owl dove pigeon peacock hen rooster chick chicken lark thrush nightingale cuckoo jay '
    + 'starling parrot vulture pelican pheasant partridge grouse quail barnowl woodpecker kite songbird goldfinch '
    + 'canary kingfisher mallard tern osprey buzzard capon duckling gosling fledgling feather wing beak nest egg '
    + 'flight plume talon song chirp squawk perch',
  'Swarm ant beetle bee hornet wasp fly gnat flea moth butterfly dragonfly grasshopper locust spider centipede '
    + 'millipede scorpion louse tick worm caterpillar silkworm larva maggot ladybird mosquito leech snail slug '
    + 'earthworm honey hive comb wax sting web cocoon silk swarm buzz dung glowworm',
  'Scales adder serpent viper cobra snake python lizard gecko turtle tortoise frog toad newt salamander '
    + 'crocodile dragon basilisk scale tongue venom poison slither hiss skin tadpole chameleon boa eel',
  'Catch fish salmon trout carp herring pike cod haddock bass shark minnow sardine sturgeon tuna anchovy lobster '
    + 'crab clam oyster shrimp prawn squid octopus jellyfish starfish seahorse sponge scallop fin gill hook net line '
    + 'rod float sinker lure catch fishmonger fisherman fishing boat weir',
  'Herd colt filly stallion mare gelding foal ass heifer oxen bullock steer piglet kid bell fodder grain straw '
    + 'wool fleece horn hoof mane bridle harness shepherd swineherd herdsman stable manger barn fold pen paddock '
    + 'horseshoe cart',
  'Farm stall orchard vineyard garden shed gate fence wall hedge yard farmhouse cottage mill trough bucket '
    + 'manure haystack sheaf sickle scythe hoe plough rake spade fork shovel flail wagon wheel axle yoke farmer '
    + 'milkmaid harvest seed crop wheat barley oat oats rye flour corn chaff threshing hayloft granary scarecrow '
    + 'byre coop dovecote sty',
  'Orchard fruit peach apricot date grape raisin berry strawberry blueberry blackberry raspberry gooseberry '
    + 'currant melon lemon orange quince elderberry damson medlar crabapple pomegranate nut hazelnut juice peel rind '
    + 'pip basket cider',
  'Vegetables turnip onion garlic leek cabbage carrot pea bean lentil radish parsnip beet celery spinach lettuce '
    + 'cucumber gourd kale artichoke stalk bulb herb pod greens broth soup dish bowl knife kitchen',
  'Herbalist sage mint thyme parsley basil fennel dill rosemary sorrel rue clove cinnamon nutmeg pepper ginger '
    + 'saffron spice cumin mustard anise coriander horseradish chive marjoram balm pennyroyal yarrow borage wormwood '
    + 'mandrake salve sprig mortar pestle powder potion',
  'Bakery bread loaf crust crumb dough yeast oven fire hearth cake pastry tart pie bun biscuit sugar butter milk '
    + 'eggs pudding custard cheese oil rolling knead bake baker pan tray meal gruel porridge slice roll batch '
    + 'pancake wafer scone',
  'Feast meat venison pork beef mutton ham bacon sausage roast steak fat rib liver marrow breast leg chop stew '
    + 'gravy sauce cream curd whey jam jelly vinegar pickle feast banquet supper dinner breakfast lunch snack hunger '
    + 'taste smell serving platter plate spoon napkin guest',
  'Brewing ale beer wine mead hops malt froth draught drink brew bitter vintage barrel cask keg vat tub bottle '
    + 'flask pitcher jug tankard mug cup goblet chalice bung tap cellar tavern inn keeper brewer press toast thirst '
    + 'flagon stein',
  'Cookery pot kettle cauldron skillet griddle grate stove firewood tinder coal smoke soot boil simmer fry mix '
    + 'stir pour grind pound crush scoop drain strain apron towel rag ladle skewer cleaver board jar cover lid sieve '
    + 'cloth crock table cook chef',
  'Village house hovel hut cabin shack farm bakery forge shop market square statue church chapel shrine tower '
    + 'door road alley street lane crossroads signpost courtyard hall workshop school graveyard meadow neighbour '
    + 'family home roof village hamlet town city settlement district borough monument',
  'Dwelling floor ceiling window shutter threshold key lock bolt latch hinge knocker porch arch chimney '
    + 'fireplace mantel stairs step ladder attic loft basement pantry bedroom chamber closet cupboard shelf drawer '
    + 'chest chair stool bench bed cot cradle blanket quilt sheet pillow mattress rug curtain drape footboard mirror '
    + 'candle lamp brush mat tile plank rafter nail peg cobweb',
  'Masonry brick plaster post pillar column vault thatch scaffold rope pulley hammer mallet chisel saw axe '
    + 'trowel spike level rule wedge block slab mason builder carpenter quarry millstone foundation rubble ruin '
    + 'carving',
  'Fortress castle keep turret battlement parapet rampart moat drawbridge gatehouse portcullis dungeon cell '
    + 'prison passage stair stairway throne armory barracks lookout guard banner flag shield crown arrow slit torch '
    + 'sentry garrison watchtower citadel bastion palace fortress fort outpost stronghold stockade palisade siege '
    + 'breach trench balcony gallery spire steeple',
  'Royalty king queen prince princess duke duchess earl baron lord lady knight squire page noble emperor empress '
    + 'count countess heir sceptre orb robe jewel gold silver treasure court servant maid herald jester bard '
    + 'standard scroll decree law tax tribute oath loyalty kingdom empire realm royal marriage wedding treaty '
    + 'alliance council peasant subject rebellion ruler reign dynasty bloodline honour duty power',
  'Justice judge justice trial jury witness thief crime theft fine fee debt punishment jail chains gallows sword '
    + 'executioner sentence mercy pardon guilt innocence truth lie proof document edict ban exile outlaw reward '
    + 'bounty sheriff bailiff magistrate constable prisoner captive confession plea verdict duel stock shame '
    + 'disgrace',
  'Faith temple abbey monastery cathedral parish altar cross prayer hymn chant choir monk nun abbot priest '
    + 'bishop saint pilgrim hermit angel demon god hell faith spirit soul ghost miracle blessing curse holy relic '
    + 'idol icon incense book scripture sermon veil vow sanctuary pilgrimage charity offering tithe fasting festival '
    + 'burial tomb',
  'Burial grave crypt coffin shroud earth skull skeleton ashes urn flower cemetery funeral procession death life '
    + 'gravekeeper mourner sorrow tears widow orphan plague illness silence memory mausoleum headstone marker',
  'Learning spine paper parchment vellum quill ink stamp letter word name title tale story poem verse rhyme '
    + 'chapter fable legend myth riddle proverb history record chronicle map chart drawing sketch picture library '
    + 'teacher scholar student scribe clerk reader poet language lesson wisdom knowledge secret question answer '
    + 'number measure sum writing rune sign mark symbol alphabet',
  'Guild tailor weaver dyer spinner cobbler tanner smith blacksmith goldsmith silversmith locksmith cooper '
    + 'woodworker carver joiner potter sculptor painter artist glazier roofer thatcher miner collier quarryman '
    + 'huntsman fisher sailor captain merchant trader banker peddler butcher miller vintner innkeeper steward '
    + 'chamberlain courtier gardener herbalist healer surgeon midwife alchemist apothecary juggler minstrel actor '
    + 'acrobat dancer wrestler trainer stableboy ratcatcher beekeeper falconer groom porter apprentice master '
    + 'craftsman labourer worker foreman journeyman',
  'Weaving linen cotton leather velvet satin felt lace canvas flax hemp yarn thread cord string ribbon needle '
    + 'pin scissors shears shuttle loom spindle dye pattern tapestry embroidery stitch seam hem patch button buckle '
    + 'belt weaving spinning fabric woollen spool bobbin braid threadbare fringe tassel shawl',
  'Clothes gown dress tunic shirt cloak hood coat trousers breeches skirt stocking sock boot shoe sandal slipper '
    + 'hat cap bonnet glove mitten scarf mask sash pouch pocket purse brooch necklace earring bracelet bead pendant '
    + 'tiara corset sleeve cuff mantle garter girdle doublet jerkin tabard leggings undercoat uniform rags nightgown '
    + 'bandage turban headdress cloakpin',
  'Workshop awl hatchet drill handsaw file screw clamp vice tongs pliers blade punch compass weight sawdust '
    + 'shaving chip splinter splint joint frame padlock handle shaft crank lever winch glue pitch tar grindstone '
    + 'whetstone pick pickaxe',
  'Metal iron steel copper bronze tin lead brass mercury ore rust ingot scrap wire rivet coin anvil charcoal '
    + 'bellows furnace mould cast armour helmet smithy link bar tool alloy chainmail gong',
  'Gemstone diamond ruby sapphire emerald amber jade opal garnet crystal quartz amethyst onyx ivory jet agate '
    + 'gem charm glass sparkle glitter shine mine nugget shard sulphur obsidian turquoise topaz jasper',
  'Alchemy elixir vial crucible flame acid antidote remedy paste liquid mixture essence vapour spark magic spell '
    + 'formula experiment wizard cure dragonblood',
  'Market vendor trade sale price cost bargain wealth fortune loan rent payment scales balance bag sack crowd '
    + 'tent fair guild auction offer profit loss wage work buyer seller change money barter exchange tally ledger '
    + 'parcel goods crate wares cargo',
  'Travel crossing ferry coach sled sleigh carriage caravan journey voyage traveller wanderer stranger guide '
    + 'direction distance mile league satchel bundle camp bedroll lantern waterskin staff destination return arrival '
    + 'departure border hostel shelter route shortcut detour landmark archway milestone toll',
  'Riding reins bit stirrup horseman jockey whip spur mount steed gallop trot canter pace walk jump race charger '
    + 'joust rider halter saddlebag corral hoofprint livery stablehand',
  'Voyage ship skiff raft canoe galley barge vessel sail mast anchor rudder oar helm deck hull keel bow stern '
    + 'hold port dock pier wharf pirate crew fleet shipwreck wreck keelboat buoy windward leeward waters shipyard '
    + 'rower mate navigator sailcloth',
  'Outlaws bandit brigand robber burglar pickpocket beggar smuggler spy traitor rebel fugitive rogue dagger '
    + 'hideout lair woods loot ransom ambush raid escape patrol danger threat whisper disguise alibi trick betrayal '
    + 'greed bribe hide sneak sneakthief',
  'Chivalry tournament lance emblem courage glory kindness service victory defeat champion hero heroism rescue '
    + 'quest adventure giant love romance favour token challenge contest rival prize fame pavilion bravery '
    + 'knighthood respect heraldry',
  'Battle army soldier warrior general archer spearman scout watchman squad troop legion cavalry infantry attack '
    + 'defence battle war peace truce surrender retreat charge rank flank march drum spear club mace mail blood '
    + 'wound scar enemy ally battlefield skirmish clash conflict invasion revolt',
  'Ranger quiver bowstring crossbow longbow target range boots hunter prey pawprint whistle game',
  'Healing doctor nurse sickness fever cough infection pain ache bruise cut burn scratch injury fracture '
    + 'medicine tonic tea ointment sleep rest care health breath pulse heart tooth treatment disease recovery '
    + 'comfort blindness headache rash blister limp',
  'Body head hair face forehead eye eyelid brow eyebrow lash ear cheek mouth lip chin jaw beard moustache neck '
    + 'shoulder back waist belly stomach lung throat brain flesh muscle vein hand finger thumb knuckle wrist arm '
    + 'elbow hip knee ankle foot toe heel sole thigh shin tendon gut fist lap grin tear sweat voice gaze touch '
    + 'movement',
  'Family mother father son daughter brother sister aunt uncle cousin nephew niece grandchild grandson bride '
    + 'husband wife child baby parent youth adult man woman boy girl infant twin widower kin ancestor birth '
    + 'household fatherhood sisterhood friend godmother godfather grandparent relative bridegroom childhood',
  'Feelings joy delight happiness sadness anger rage fear terror dread surprise disgust envy pride hate grief '
    + 'worry hope despair calm patience trust doubt jealousy pity wonder curiosity folly madness pleasure desire '
    + 'longing relief regret cheer laughter smile cry friendship luck trouble fury bliss anxiety awe spite gratitude '
    + 'concern passion cruelty',
  'Dreams dream nightmare monster wish mind vision illusion sleepwalker lullaby waking thought mystery '
    + 'sleepiness fairy past future',
  'Music melody tune rhythm beat note chord harmony echo hum dance flute harp lute lyre pipe fiddle trumpet '
    + 'tambourine cymbal bagpipe organ singer musician ballad chorus noise sound serenade rattle chime',
  'Stage actress play stage costume clown fool puppet comedy tragedy joke applause audience performance speech '
    + 'stagehand spectacle',
  'Games chess pawn rook check move piece dice card chance draw turn score win skill strategy bet wager stake '
    + 'puzzle ball toy doll hoop swing top match player team',
  'Festival celebration music parade gift bonfire sweet holiday ceremony ritual storyteller performer',
  'Art paint colour portrait sculpture mosaic pottery vase design shape circle form image beauty studio craft '
    + 'detail mural fresco woodcut panel',
  'Colours red yellow green blue purple pink black white grey brown scarlet crimson indigo tan azure ochre',
  'Numbers one two three four five six seven eight nine ten eleven twelve twenty hundred thousand dozen half '
    + 'quarter third pair double triple single whole part share notch length width depth inch ounce handful pinch '
    + 'heap pile load cartload',
  'Time hour minute second week month year age century afternoon yesterday today tomorrow present lifetime '
    + 'beginning end start finish delay wait moment instant pause cycle sundial hourglass clock',
  'Direction left right front up down bottom middle centre side edge corner point curve triangle spiral round '
    + 'flat straight crooked narrow wide long short tall low high far near inside outside above below beyond between',
  'Motion run leap climb crawl swim dive ride tumble fall rise slide slip spin twist stretch kneel sit stand '
    + 'flee follow drag carry lift throw kick push pull hit strike clap shake nod drift sink break split grow shrink '
    + 'vanish reach',
  'Speech speak say shout scream sing laugh sigh weep roar knock crash call promise command order warning '
    + 'greeting farewell message rumour news gossip advice argument debate',
  'Tradecraft build make create carve weave sew mend polish sharpen bind tie wrap open close bring buy sell give '
    + 'take pay borrow lend steal save lose find seek gather collect dig plant reap eat wash clean sweep scrub write '
    + 'read teach learn weigh show',
  'Enchantment wand prophecy fate portal witch sorcerer mage elf familiar enchantment amulet talisman',
  'Legends dwarf goblin troll ogre wyvern unicorn griffin phoenix mermaid siren centaur minotaur cyclops vampire '
    + 'werewolf spectre phantom banshee wraith imp sprite nymph dryad pixie necromancer druid oracle prophet seer '
    + 'beast hydra kraken golem gargoyle chimera pegasus satyr faun gnome kobold genie djinn mummy zombie fiend '
    + 'giantess changeling wisp',
  'Dragon ember hoard maiden',
  'Mystery clue box hidden code cipher maze labyrinth corridor discovery search',
  'Pilgrimage sacrifice healing',
  'Winter dark hot mistletoe evergreen antler frozen snowball snowman thaw',
  'Summer warmth tree bird',
  'Hearth cinder wick cat',
  'Pets kitten tame wild cage food purr meow lick companion',
  'Cloister abbess acolyte alms archbishop belfry breviary canon censer chancel chaplain choirboy cloister '
    + 'convent creed crucifix deity devotion disciple doctrine font friar gospel grace heresy hermitage kneeler '
    + 'litany mass nave novice organist parable penance pew psalm pulpit repentance rosary sacrament sin vestment '
    + 'vigil virtue worship',
  'Fief bail bond borderland boundary burgess charter chief clan commander conquest consort county courtship '
    + 'dowry estate fealty fief freedom gentry grant inheritance kinship landlord liege lineage manor messenger '
    + 'office parliament pledge property province serf shire tenant vassal',
  'Household ashpan bedding bedpost bolster broomstick candlestick chamberpot clothesline coffer cushion '
    + 'doorstep doorway doormat eaves flagstone floorboard footstool gatepost hearthstone keyhole latchkey '
    + 'mantelpiece nightshirt nursery oilcloth pillowcase rafters rushes scullery shutters stairwell stuffing '
    + 'tablecloth thatching trinket washbasin washtub waterwheel windowsill woodpile',
  'Farming acre alfalfa barnyard beehive bran buckwheat cartwheel cattle churn compost cowshed crook dairy '
    + 'drover fallow farmland farmstead furrow grange hayfield henhouse hop hornbeam husk kernel lambing millet '
    + 'oatcake oatmeal pitchfork ploughman poultry reaper rootstock seedbed seedtime shepherdess stubble swine '
    + 'wheelbarrow',
  'Gardens arbor asparagus bulbs bush calendula carnation chamomile chervil chicory chives cress delphinium '
    + 'elderflower flowerbed grapevine hollyhock honeysuckle hyssop lilac pruning shrub vegetable watercress',
  'Wildlife albatross barnacle blackthorn bluebird bullfrog chamois cockroach cougar crayfish curlew dormouse '
    + 'flamingo flounder geese horsefly lioness porcupine',
  'Caravan cartway convoy escort foreigner highway hostelry luggage nomad packhorse passenger provisions '
    + 'sandstorm supplies tollgate tribe wayfarer',
  'Textiles burlap brocade damask fibre garment hairpin hose kerchief sackcloth seamstress thimble',
  'Woodland brier deadwood',
  'Seafaring admiral aft ballast beacon bilge boarding boom bowsprit cable cutlass lighthouse mooring mutiny '
    + 'navigation paddle prow rigging seagull',
  'Siege armourer arrowhead battleaxe bombard catapult chariot defender trebuchet firebrand guardhouse halberd '
    + 'invader javelin lancer pikeman ramp spearhead swordplay swordsman warhorse warfare',
  'Nightfall candlelight firelight flicker gloom hush moonbeam moonshine nocturne sleepless slumber torchlight '
    + 'watch',
  'Emotions admiration affection agony ambition anguish annoyance appetite boredom caution compassion confidence '
    + 'confusion contentment cowardice eagerness excitement fondness frustration generosity gentleness hatred horror '
    + 'humour liberty lust malice misery misfortune modesty revenge shock sympathy thrill vanity wrath',
  'Fate destiny doom disaster triumph choice decision',
  'Quality ancient angry asleep awake bad bare blind bold brave bright broken burning busy careful cheap '
    + 'cheerful clear clever cool cruel dead dirty dry dull early easy empty evil faint false fast fierce foolish '
    + 'free fresh full gentle glad good great hard heavy hungry ill kind large last late little loud new old pale '
    + 'poor proud pure quick quiet rare raw rich ripe rough safe sharp shy sick silent simple slow small soft sour '
    + 'strange strong thick thin tired true warm weak wet wise wrong young',
  'Treasure anklet cameo carved circlet clasp diadem locket medal medallion',
  'Descent abyss entrance exit fissure underground',
].map(row => row.split(' '));

export const WORDS = THEMES.flatMap(row => row.slice(1));
