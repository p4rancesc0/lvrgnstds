/* English: the game with letters and syllables. The syllables are not the Italian ones: an open syllable such as BA or CE has no single sound in English.

   These are closed syllables: they end with a consonant, so the vowel is always the short one and every letter group has one sound. That is how English
   children learn to read them. They are real words, because a microphone can only write down what is in its dictionary.
   This is the only place to add or remove some. A new one must sound like it is written, in Britain and in America.

   Each line: level, category, syllables, keys of the mini keyboard in alphabetical order, always six.
   Syllables that can be mistaken for each other MUST have the same keys: SHIP and CHIP both get C H I P S Z, or the keyboard would give the answer away.
   Left out: number words (a microphone writes 10 for TEN), and one of every two that are easily confused but need more than six keys together. */
Lang.add('en', { syllables: {
  categories: { vowels: 'VOWELS', similar: 'SIMILAR LETTERS', inside: 'VOWEL INSIDE', 'sh-ch-th': 'SH · CH · TH · CK', two: 'TWO CONSONANTS', three: 'THREE CONSONANTS' },

  list: [
    [1, 'vowels',   'A E I O U',                                'AEIOU'],
    // letters that look or sound alike: B D P T, F V S Z, M N
    [1, 'similar',  'BAD DAD PAD BAT PAT TAP TAB BED BET PET',  'ABDEPT'],
    [1, 'similar',  'BIG DIG PIG BID DID BIT PIT DIP TIP BIB',  'BDGIPT'],
    [1, 'similar',  'DOG DOT POT POD TOP',                      'BDGOPT'],
    [1, 'similar',  'BUG TUG BUD BUT TUB PUP',                  'BDGPTU'],
    [1, 'similar',  'FAN VAN FAT VAT',                          'AFNSTV'],
    [1, 'similar',  'SAP ZAP',                                  'AFPSVZ'],
    [1, 'similar',  'SIP ZIP',                                  'CHIPSZ'],
    [1, 'similar',  'SET VET FIT',                              'EFISTV'],
    [1, 'similar',  'MAP NAP MAN MEN PAN PEN PIN',              'AEIMNP'],
    [1, 'similar',  'MET NET WET',                              'AEMNTW'],
    [1, 'similar',  'FIN',                                      'DFHINT'],
    // the same consonants, another vowel
    [1, 'inside',   'HAT HIT HOT HUT',                          'AHIOTU'],
    [1, 'inside',   'LEG LOG',                                  'AEGLOU'],
    [1, 'inside',   'HAM HEM HIM HUM',                          'AEHIMU'],
    [1, 'inside',   'JIG JOG JUG',                              'AGIJOU'],
    [1, 'inside',   'RED RID ROD',                              'ADEIOR'],
    [1, 'inside',   'RAG RIG RUG',                              'AEGIRU'],
    [1, 'inside',   'CAT COT CUT',                              'ACIOTU'],
    [1, 'inside',   'LAP LIP',                                  'AILOPU'],
    [1, 'inside',   'NOT',                                      'AIMNOT'],
    [1, 'inside',   'RAN RUN',                                  'AENRUW'],
    // two letters, one sound
    [2, 'sh-ch-th', 'SHIP CHIP',                                'CHIPSZ'],
    [2, 'sh-ch-th', 'SHOP CHOP',                                'CHOPSU'],
    [2, 'sh-ch-th', 'SHIN CHIN',                                'ACHINS'],
    [2, 'sh-ch-th', 'THIN',                                     'DFHINT'],
    [2, 'sh-ch-th', 'THEN THEM',                                'DEHMNT'],
    [2, 'sh-ch-th', 'CASH CATCH MASH MATCH',                    'ACHMST'],
    [2, 'sh-ch-th', 'DISH FISH',                                'CDFHIS'],
    [2, 'sh-ch-th', 'MUCH MUSH SUCH',                           'CHMOSU'],
    [2, 'sh-ch-th', 'BUNCH PUNCH',                              'BCHNPU'],
    [2, 'sh-ch-th', 'SHED',                                     'DEHRST'],
    [2, 'sh-ch-th', 'CHICK KICK TICK THICK',                    'CHIKRT'],
    [2, 'sh-ch-th', 'DUCK LUCK',                                'CDKLTU'],
    [2, 'sh-ch-th', 'BACK PACK TACK',                           'ABCKPT'],
    // two consonants together, at the beginning or at the end
    [3, 'two',      'GLASS GRASS CLASS',                        'ACGLRS'],
    [3, 'two',      'CRAB GRAB',                                'ABCGLR'],
    [3, 'two',      'CLUB GRUB',                                'BCGLRU'],
    [3, 'two',      'CLASH CRASH',                              'ACHLRS'],
    [3, 'two',      'SLASH',                                    'AHLPRS'],
    [3, 'two',      'BLUSH BRUSH',                              'BHLRSU'],
    [3, 'two',      'FLESH FRESH',                              'EFHLRS'],
    [3, 'two',      'CLAM CRAM SLAM',                           'ACLMRS'],
    [3, 'two',      'CLIP GRIP',                                'CGILPR'],
    [3, 'two',      'TRIP TRAP',                                'AIPRST'],
    [3, 'two',      'FLIP SLIP LIFT',                           'FILPST'],
    [3, 'two',      'FROG FOG',                                 'FGLORS'],
    [3, 'two',      'DRESS PRESS',                              'DEPRST'],
    [3, 'two',      'DRILL',                                    'DHILRT'],
    [3, 'two',      'TRICK',                                    'CHIKRT'],
    [3, 'two',      'TRUCK STUCK',                              'CKRSTU'],
    [3, 'two',      'STOP SPOT',                                'BDOPST'],
    [3, 'two',      'SNAP SPAN',                                'AMNPST'],
    [3, 'two',      'SKIN SPIN SNIP',                           'IKNPST'],
    [3, 'two',      'STEP STEM',                                'BEMPST'],
    [3, 'two',      'SMELL SPELL',                              'ELMPST'],
    [3, 'two',      'SLIM SWIM',                                'ILMNSW'],
    [3, 'two',      'PLUM PLUG',                                'BGLMPU'],
    [3, 'two',      'BLINK BRINK LINK',                         'BIKLNR'],
    [3, 'two',      'BLAND BRAND BAND LAND',                    'ABDLNR'],
    [3, 'two',      'SAND STAND',                               'ADNRST'],
    [3, 'two',      'BEND BENT SEND SENT TENT DENT',            'BDENST'],
    [3, 'two',      'BEST PEST TEST',                           'BDEPST'],
    [3, 'two',      'FAST VAST LAST FLAT',                      'AFLSTV'],
    [3, 'two',      'BUMP DUMP JUMP PUMP',                      'BDJMPU'],
    [3, 'two',      'CAMP DAMP LAMP CLAMP',                     'ACDLMP'],
    [3, 'two',      'MILK SILK',                                'IKLMNS'],
    [3, 'two',      'BANK TANK THANK',                          'ABHKNT'],
    [3, 'two',      'RUST CRUST TRUST',                         'CHRSTU'],
    [3, 'two',      'CRISP',                                    'CIPRST'],
    [3, 'two',      'CHEST',                                    'CEHRST'],
    [3, 'two',      'PRINT',                                    'INPRST'],
    [3, 'two',      'STING',                                    'GINRST'],
    [3, 'two',      'SONG',                                     'GNORST'],
    // three consonants together
    [3, 'three',    'STRIP STRAP',                              'AIPRST'],
    [3, 'three',    'SPLIT',                                    'FILPST'],
    [3, 'three',    'SPLASH',                                   'AHLPRS'],
    [3, 'three',    'SCRUB SHRUB',                              'BCHRSU'],
    [3, 'three',    'SHRED',                                    'DEHRST'],
    [3, 'three',    'THRILL',                                   'DHILRT'],
    [3, 'three',    'STRESS',                                   'DEPRST'],
    [3, 'three',    'STRUCK',                                   'CKRSTU'],
    [3, 'three',    'SPRINT',                                   'INPRST'],
    [3, 'three',    'STRAND',                                   'ADNRST'],
    [3, 'three',    'STRING',                                   'GINRST'],
    [3, 'three',    'STRONG',                                   'GNORST'],
    [3, 'three',    'SCRAM',                                    'ACLMRS'],
    [3, 'three',    'THRUST',                                   'CHRSTU'],
    [3, 'three',    'SCRIPT',                                   'CIPRST'],
    [3, 'three',    'STRETCH',                                  'CEHRST'],
    [3, 'three',    'SCRATCH TRASH',                            'ACHRST'],
  ],

  /* What the microphone writes is not always what the game shows: BUTT for BUT, KNOT for NOT. Two texts are the same syllable when they sound the same.
     A double letter makes no difference here, and C, K and CK are one sound. The others are in TWINS, found with the CMU Pronouncing Dictionary. */
  sound: (() => {
    const TWINS = `A AY EH|E EE|I EYE AYE|O OH OWE|U YOU YEW EWE|RED READ|WET WHET|HIM HYMN|NOT KNOT|COT CAUGHT|FAN PHAN|CASH CACHE|SENT SCENT CENT|BAND BANNED|PLUM PLUMB|STEP STEPPE|TRUST TRUSSED|HUT HUTT`;
    const plain = text => text.normalize('NFD').toUpperCase().replace(/[^A-Z]/g, '').replace(/([B-DF-HJ-NP-TV-Z])\1+/g, '$1').replace(/CK/g, 'K').replace(/C(?![EHIY])/g, 'K');
    const twins = new Map(TWINS.split('|').map(l => l.split(' ')).flatMap(([s, ...same]) => same.map(w => [plain(w), plain(s)])));
    return text => { const p = plain(text); return twins.get(p) || p; };
  })(),

  // STRAP is STR, A and P: for the page for grown-ups, which shows what took the place of what
  pieces(s) { const m = /^([^AEIOU]*)([AEIOU])([^AEIOU]*)$/.exec(s); return m && [m[1], m[2], m[3] && `-${m[3]}`]; },
} });

// The texts of the reading game that are different here. This file is loaded after reading.js
Lang.add('en', { texts: {
  'game.tab': 'Syllables!',
  'game.icon': '{name}: syllables!',
  'game.title': 'SYLLABLES!',
  'game.keyboard.drawn': 'only a few letters',
  'game.count': '🔢 NUMBER OF SYLLABLES',
  'game.level.1.note': 'vowels, BAD, PAD',
  'game.level.2.note': '+ SHIP, CHIP',
  'game.level.3.note': '+ CRAB, STRAP',
  'game.pool': 'There are only {n} syllables here: a short game!',
  'game.word': 'SYLLABLE',
  'game.letter': 'LETTER',
  'game.mic.label': 'Microphone: tap and say what you saw',
  'game.mic.prompt': 'Tap the microphone and say what you saw',
} });

// The same for the page for grown-ups: these take the place of the text with the same name without ".syllables"
Lang.add('en', { texts: {
  'grown.empty.choice.syllables': 'There are no syllables for these choices. Try a longer period.',
  'grown.short.read.syllables': 'Syllables read',
  'grown.short.fixed.of.syllables': '{n|syllable|syllables} corrected before confirming',
  'grown.practise.syllables': 'Syllables to practise',
  'grown.word.syllables': 'Syllable',
  'grown.won.syllables': 'Syllables conquered',
  'grown.by.screen.syllables': 'mini keyboard',
  'grown.by-day.syllables': 'Right syllables, day by day',
  'grown.by-day.hint.syllables': 'All syllables are here. When things go well the game offers harder ones, so the percentage can go down even if the reading gets better.',
  'grown.by-day.label.syllables': 'Percentage of right syllables per day',
  'grown.fair.syllables': 'The graphs below hold only the {n} syllables chosen at random. The other {others} were chosen on purpose, hard or easy ones: they would change the measure.',
  'grown.by-time.syllables': 'Right syllables and time on the screen',
  'grown.by-time.label.syllables': 'Percentage of right syllables by time on the screen',
  'grown.by-length.syllables': 'By category and by level',
  'grown.by-length.title.syllables': 'Category',
  'grown.by-level.title.syllables': 'Level',
  'grown.games.hint.syllables': 'Start: from the moment the syllable disappears to the first letter, or to what the microphone heard. Confirm: until the CONFIRM button.',

  // only for the syllables
  'grown.mixed': 'What takes the place of what',
  'grown.mixed.hint': 'First what was there, then what came in its place. SH → CH means that SHIP became CHIP. A line in front stands for the end: -ND → -NT means that BEND became BENT.',
  'grown.mixed.what': 'Swap',
  'grown.mixed.examples': 'Examples',
  'grown.mixed.none': 'No swaps.',
  'grown.mixed.others': '{n} {n|other wrong answer is|other wrong answers are} not here: empty boxes, or a longer word heard by the microphone.',
  'grown.mixed.more': 'Show all ({n})',
  'grown.mixed.less': 'Show only the first 12',
  'grown.short.mixed': 'Most frequent swap',
  'grown.short.mixed.of': '{n} {n|time|times}',
  'grown.notes.test.syllables': '<b>This is not a clinical test.</b> It only says what happens in this game.',
  'grown.notes.sound': '<b>With the microphone the sound counts.</b> If the device writes “knot”, the game takes it as NOT. It can also confuse sounds that are close, such as BAD and BED: for the swaps the keyboard is more reliable.',
} });
