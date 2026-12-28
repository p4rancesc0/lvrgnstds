/* Italian: the game with letters and syllables. English has its own ones: these sound like they are written only in Italian.

   The syllables are the ones that a school book for the third year puts next to each other because they look or sound alike.
   This is the only place to add or remove some.

   Each line: level, category, beginnings, vowels at the end, keys. The mini keyboard shows the keys and the last vowel, in alphabetical order.
   Syllables that can be mistaken for each other MUST have the same keys: CI, CHI, GI and GHI all get C G H I L N.
   If the N came only with CHI, the keyboard would give the answer away.
   Left out: CE and CIE, GE and GIE, SCE and SCIE, CU and QU. They sound the same, only a whole word tells them apart. */
Lang.add('it', { syllables: {
  categories: { vowels: 'VOCALI', similar: 'LETTERE SIMILI', 'c-g': 'C · G', 'sc-gl-gn': 'SC · GL · GN', two: 'DUE CONSONANTI', three: 'TRE CONSONANTI' },

  list: [
    [1, 'vowels',   '-',                'A E I O U', 'AEIOU'],
    // letters that look or sound alike. The sixth key is a second vowel (see OTHER)
    [1, 'similar',  'B P D T',          'A E I O U', 'BPDT+'],
    [1, 'similar',  'F V S Z',          'A E I O U', 'FVSZ+'],
    [1, 'similar',  'M N',              'A E O U',   'GHIMN'],         // the same as GN, below
    [1, 'similar',  'M',                'I',         'GHLMN'],
    // hard and soft C and G
    [1, 'c-g',      'C G',              'A O U',     'CGHIN'],
    [2, 'c-g',      'CI GI',            'A O U',     'CGHIN'],
    [2, 'c-g',      'C CH G GH',        'E',         'CGHIN'],
    [2, 'c-g',      'C CH G GH',        'I',         'CGHLN'],
    // SC, GLI and GN
    [2, 'sc-gl-gn', 'SC SCI',           'A O U',     'SCGHI'],
    [2, 'sc-gl-gn', 'SC SCH',           'E',         'SCGHI'],
    [2, 'sc-gl-gn', 'SC SCH',           'I',         'SCGHN'],
    [2, 'sc-gl-gn', 'GL L GN N',        'I',         'GHLMN'],
    [2, 'sc-gl-gn', 'GN',               'A E O U',   'GHIMN'],
    // two consonants
    [3, 'two',      'BR PR DR TR',      'A E I O U', 'BPDTR'],
    [3, 'two',      'CR GR',            'A E I O U', 'CGHLR'],
    [3, 'two',      'SB SP SD ST',      'A E I O U', 'BPDTS'],
    [3, 'two',      'SG',               'A O U',     'SCGHI'],
    // three consonants
    [3, 'three',    'SBR SPR',          'A E I O U', 'BPDRS'],
    [3, 'three',    'SDR STR',          'A E I O U', 'BDTRS'],
    [3, 'three',    'SFR',              'A E I O U', 'FVPRS'],
    [3, 'three',    'SCR SGR',          'A E I O U', 'CGHRS'],
  ],

  /* The way a text is read in Italian, to compare the sound and not the spelling (see games/syllables/hear.js).
     Small letters are read as they are. Capital ones are the sounds that need two or three letters:
     C as in CENA, J as in GELO, S as in SCENA, L as in FOGLIA, N as in GNOMO. K and G are the hard ones, as in CHI and GHI. */
  sound(text) {
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '')
      .replace(/j|y/g, 'i').replace(/w/g, 'v').replace(/x/g, 'ks')
      .replace(/([b-df-hj-np-tv-z])\1+/g, '$1')                    // a double letter alone changes nothing here
      .replace(/sci(?=[aeou])|sc(?=[ei])/g, 'S')
      .replace(/ci(?=[aeou])|c(?=[ei])/g, 'C').replace(/gi(?=[aeou])|g(?=[ei])/g, 'J')
      .replace(/gli(?=[aeou])|gl(?=i)/g, 'L').replace(/gn/g, 'N')
      .replace(/gh?/g, 'G').replace(/ch|c|q|k/g, 'K')
      .replace(/h/g, '');                                           // "ho" and "ha" sound like O and A
  },

  // CHI is CH and I, CIA is CI and A: the beginning with its silent I, and the vowel. For the page for grown-ups, which shows what took the place of what
  pieces(s) { const m = /^([^AEIOU]*)(I?)([AEIOU])$/.exec(s); return m && [m[1] + m[2], m[3]]; },
} });

// The texts of the reading game that are different here. This file is loaded after reading.js
Lang.add('it', { texts: {
  'game.tab': 'Sillabe!',
  'game.icon': '{name}: sillabe!',
  'game.title': 'SILLABE!',
  'game.keyboard.drawn': 'con poche lettere',
  'game.count': '🔢 NUMERO DI SILLABE',
  'game.level.1.note': 'vocali e simili',
  'game.level.2.note': '+ CHI, SCI, GLI',
  'game.level.3.note': '+ BRA, STRA',
  'game.pool': 'Qui ci sono solo {n} sillabe: partita corta!',
  'game.word': 'SILLABA',
  'game.letter': 'LETTERA',
  'game.mic.label': "Microfono: tocca e di' cosa hai visto",
  'game.mic.prompt': "Tocca il microfono e di' cosa hai visto",
} });

// The same for the page for grown-ups: these take the place of the text with the same name without ".syllables"
Lang.add('it', { texts: {
  'grown.empty.choice.syllables': 'Con queste scelte non ci sono sillabe. Prova con un periodo più lungo.',
  'grown.short.read.syllables': 'Sillabe lette',
  'grown.short.fixed.of.syllables': '{n|sillaba sistemata|sillabe sistemate} prima di confermare',
  'grown.practise.syllables': 'Sillabe da ripassare',
  'grown.word.syllables': 'Sillaba',
  'grown.won.syllables': 'Sillabe conquistate',
  'grown.by.screen.syllables': 'mini tastiera',
  'grown.by-day.syllables': 'Sillabe giuste, giorno per giorno',
  'grown.by-day.hint.syllables': 'Ci sono tutte le sillabe. Quando va bene il gioco ne propone di più difficili, quindi la percentuale può scendere anche se la lettura migliora.',
  'grown.by-day.label.syllables': 'Percentuale di sillabe giuste per giorno',
  'grown.fair.syllables': 'Nei grafici qui sotto ci sono solo le {n} sillabe scelte a caso. Le altre {others} erano scelte apposta, difficili o facili: cambierebbero la misura.',
  'grown.by-time.syllables': 'Sillabe giuste e tempo sullo schermo',
  'grown.by-time.label.syllables': 'Percentuale di sillabe giuste per tempo sullo schermo',
  'grown.by-length.syllables': 'Per categoria e per difficoltà',
  'grown.by-length.title.syllables': 'Categoria',
  'grown.by-level.title.syllables': 'Difficoltà',
  'grown.games.hint.syllables': 'Inizio: dalla scomparsa della sillaba alla prima lettera, o a quello che ha sentito il microfono. Conferma: fino al tasto CONFERMA.',

  // only for the syllables
  'grown.mixed': 'Che cosa si scambia',
  'grown.mixed.hint': "Prima quello che c'era, poi quello che è stato messo al suo posto. CH → C vuol dire che CHI è diventato CI, o CHE è diventato CE.",
  'grown.mixed.what': 'Scambio',
  'grown.mixed.examples': 'Esempi',
  'grown.mixed.none': 'Nessuno scambio.',
  'grown.mixed.others': '{n} {n|altra risposta sbagliata non è|altre risposte sbagliate non sono} qui: caselle vuote, o una parola intera sentita dal microfono.',
  'grown.mixed.more': 'Mostra tutti ({n})',
  'grown.mixed.less': 'Mostra solo i primi 12',
  'grown.short.mixed': 'Scambio più frequente',
  'grown.short.mixed.of': '{n} {n|volta|volte}',
  'grown.notes.test.syllables': '<b>Non è un test clinico.</b> Dice solo che cosa succede in questo gioco.',
  'grown.notes.sound': "<b>Con il microfono conta il suono.</b> Se il dispositivo scrive “c'è”, per il gioco è CE. Può anche confondersi da solo tra suoni vicini, come DA e TA: per gli scambi la tastiera è più sicura.",
} });
