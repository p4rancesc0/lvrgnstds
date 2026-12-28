/* Italian: the reading game. The game with letters and syllables uses the same texts and changes some of them, see syllables.js. */
Lang.add('it', { texts: {
  'game.tab': 'Leggi!',                           // name of the browser tab, without the player
  'game.icon': '{name} legge!',                   // name of the icon on the home screen
  'game.home': 'Torna alla sala giochi',

  // first screen
  'game.hello': 'CIAO {name}! 👾',
  'game.title': 'LEGGE!',                         // below the name
  'game.tap': '▸ TOCCA PER INIZIARE ◂',
  'game.tap.coin': '▸ TOCCA LA MONETA PER INIZIARE ◂',

  // settings
  'game.settings': '⚙️ IMPOSTAZIONI',
  'game.how': '🎛 COME RISPONDERE',
  'game.keyboard': 'TASTIERA',
  'game.keyboard.device': 'del dispositivo',
  'game.keyboard.drawn': 'disegnata',
  'game.mic': 'MICROFONO',
  'game.mic.note': 'solo voce',
  'game.mic.missing': '🎤 Il microfono non è supportato da questo browser',
  'game.count': '🔢 NUMERO DI PAROLE',
  'game.count.10': 'veloce',
  'game.count.15': 'normale',
  'game.count.20': 'lungo',
  'game.level': '📚 DIFFICOLTÀ',
  'game.level.1': 'FACILE',
  'game.level.1.note': 'bisillabe piane',
  'game.level.2': 'MEDIO',
  'game.level.2.note': '+ doppie e ponti',
  'game.level.3': 'DIFFICILE',
  'game.level.3.note': '+ trisillabe',
  'game.category': '🗂 CATEGORIA (opzionale)',
  'game.category.all': 'TUTTE',
  'game.time': '⏱ TEMPO DI VISUALIZZAZIONE',
  'game.time.unit': 'sec',
  'game.time.fast': '⚡ Velocissimo — sfida!',
  'game.time.normal': '🎯 Velocità normale',
  'game.time.slow': '🐢 Lento — tempo per leggere',
  'game.time.min': '0.1s ⚡ FLASH',
  'game.time.middle': 'MEDIA',
  'game.time.max': '⏳ 5s LENTO',
  'game.pool': 'Qui ci sono solo {n} parole: partita corta!',
  'game.start': '▶ INIZIA IL GIOCO!',

  // the test of the microphone in the settings
  'check.try': '🎤 PROVA IL MICROFONO',
  'check.allow': '🔓 DAI IL PERMESSO',
  'check.speak': "PARLA! Di': CIAO",
  'check.heard': '✅ Ti sento! Hai detto: {word}',
  'check.sound': '(suono: {state})',
  'check.nothing': 'Non ho sentito. Riprova!',
  'check.allowed': 'Permesso dato! Ora tocca di nuovo PROVA IL MICROFONO.',

  // playing. {noun} is game.word
  'game.go': 'SI PARTE!',
  'game.now': 'VIA!',
  'game.word': 'PAROLA',
  'game.ready': '👀 PRONTI…',
  'game.look': '👀 GUARDA LA {noun}!',
  'game.write': '✏️ SCRIVI LA {noun} CHE HAI VISTO!',
  'game.say': "🎤 DI' LA {noun} CHE HAI VISTO!",
  'game.keys': 'Tastiera',
  'game.confirm': 'CONFERMA ✓',
  'game.enter': 'oppure premi INVIO',
  'game.to-keyboard': '🔤 USA LA TASTIERA',
  'game.to-mic': '🎤 TORNA AL MICROFONO',
  'game.mic.label': "Microfono: tocca e di' la parola",
  'game.mic.prompt': "Tocca il microfono e di' la parola",
  'game.mic.wait': 'Aspetta…',
  'game.mic.speak': 'PARLA!',
  'game.mic.unclear': 'Non ho capito. Tocca il microfono e riprova!',
  'game.mic.heard': 'Ho sentito: {word}. Tocca CONFERMA ✓ oppure riprova 🎤',

  // after an answer
  'game.right': '{cheer} {name}!',
  'game.wrong': 'CI RIESCI!',
  'game.was': 'ERA:',
  'game.won': '{noun} CONQUISTATA!',              // it was wrong the last time

  // the end, from the best result to the worst
  'game.end': 'FINE DEL GIOCO!',
  'game.end.100': '🏆 PERFETTO! {perfect}',
  'game.end.90': '🎉 Quasi perfetto!',
  'game.end.80': '🌟 Ottimo!',
  'game.end.70': '👍 Molto bene!',
  'game.end.60': '😄 {cheer} {name}!',
  'game.end.50': '💪 Bene!',
  'game.end.40': '🙂 Quasi! Riprova!',
  'game.end.30': '🌱 Stai crescendo!',
  'game.end.20': '🤗 Non mollare!',
  'game.end.0': '💖 Riprova, {name}!',
  'game.practise': 'DA RIPASSARE:',
  'game.practise.wrote': '{word}  (hai scritto: {got})',
  'game.practise.said': '{word}  (hai detto: {got})',
  'game.again': '🔄 GIOCA ANCORA!',
} });
