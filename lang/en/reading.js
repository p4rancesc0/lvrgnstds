/* English: the reading game. */
Lang.add('en', { texts: {
  'game.tab': 'Read!',                            // name of the browser tab, without the player
  'game.icon': '{name} reads!',                   // name of the icon on the home screen
  'game.home': 'Back to the arcade',

  // first screen
  'game.hello': 'HELLO {name}! 👾',
  'game.title': 'READS!',                         // below the name
  'game.tap': 'TAP TO START',
  'game.tap.coin': '▸ TAP THE COIN TO START ◂',

  // settings
  'game.settings': '⚙️ SETTINGS',
  'game.how': '🎛 HOW TO ANSWER',
  'game.keyboard': 'KEYBOARD',
  'game.keyboard.device': 'of the device',
  'game.keyboard.drawn': 'on the screen',
  'game.mic': 'VOICE',
  'game.mic.note': 'microphone',
  'game.mic.missing': '🎤 This browser does not support the microphone',
  'game.count': '🔢 NUMBER OF WORDS',
  'game.count.10': 'quick',
  'game.count.15': 'normal',
  'game.count.20': 'long',
  'game.level': '📚 LEVEL',
  'game.level.1': 'EASY',
  'game.level.1.note': 'three letters',
  'game.level.2': 'MEDIUM',
  'game.level.2.note': '+ one syllable',
  'game.level.3': 'HARD',
  'game.level.3.note': '+ long words',
  'game.category': '🗂 CATEGORY (optional)',
  'game.category.all': 'ALL',
  'game.time': '⏱ TIME ON THE SCREEN',
  'game.time.unit': 'sec',
  'game.time.fast': '⚡ Super fast: a challenge!',
  'game.time.normal': '🎯 Normal speed',
  'game.time.slow': '🐢 Slow: time to read',
  'game.time.min': '0.1s ⚡ FLASH',
  'game.time.middle': 'MEDIUM',
  'game.time.max': '⏳ 5s SLOW',
  'game.pool': 'There are only {n} words here: a short game!',
  'game.start': '▶ START THE GAME!',

  // the test of the microphone in the settings
  'check.try': '🎤 TRY THE MICROPHONE',
  'check.allow': '🔓 GIVE PERMISSION',
  'check.speak': 'SPEAK! Say: HELLO',
  'check.heard': '✅ I can hear you! You said: {word}',
  'check.sound': '(sound: {state})',
  'check.nothing': 'I heard nothing. Try again!',
  'check.allowed': 'Permission given! Now tap TRY THE MICROPHONE again.',

  // playing. {noun} is game.word
  'game.go': 'HERE WE GO!',
  'game.now': 'GO!',
  'game.word': 'WORD',
  'game.ready': '👀 READY…',
  'game.look': '👀 LOOK AT THE {noun}!',
  'game.write': '✏️ WRITE THE {noun} YOU SAW!',
  'game.say': '🎤 SAY THE {noun} YOU SAW!',
  'game.keys': 'Keyboard',
  'game.confirm': 'CONFIRM ✓',
  'game.enter': 'or press ENTER',
  'game.to-keyboard': '🔤 USE THE KEYBOARD',
  'game.to-mic': '🎤 BACK TO THE MICROPHONE',
  'game.mic.label': 'Microphone: tap and say the word',
  'game.mic.prompt': 'Tap the microphone and say the word',
  'game.mic.wait': 'Wait…',
  'game.mic.speak': 'SPEAK!',
  'game.mic.unclear': 'I did not understand. Tap the microphone and try again!',
  'game.mic.heard': 'I heard: {word}. Tap CONFIRM ✓ or try again 🎤',

  // after an answer
  'game.right': '{cheer} {name}!',
  'game.wrong': 'YOU CAN DO IT!',
  'game.was': 'IT WAS:',
  'game.won': '{noun} CONQUERED!',                // it was wrong the last time

  // the end, from the best result to the worst
  'game.end': 'END OF THE GAME!',
  'game.end.100': '🏆 PERFECT! {perfect}',
  'game.end.90': '🎉 Almost perfect!',
  'game.end.80': '🌟 Excellent!',
  'game.end.70': '👍 Very good!',
  'game.end.60': '😄 {cheer} {name}!',
  'game.end.50': '💪 Good!',
  'game.end.40': '🙂 Almost! Try again!',
  'game.end.30': '🌱 You are growing!',
  'game.end.20': '🤗 Do not give up!',
  'game.end.0': '💖 Try again, {name}!',
  'game.practise': 'TO PRACTISE:',
  'game.practise.wrote': '{word}  (you wrote: {got})',
  'game.practise.said': '{word}  (you said: {got})',
  'game.again': '🔄 PLAY AGAIN!',
} });
