/* English: what goes wrong with the microphone (see explain() in shared/mic.js).
   Each problem has a text for the player and, when somebody can do something about it, one for whoever holds the device. */
Lang.add('en', { texts: {
  'mic.privacy': '🔒 To understand your voice, the browser may send it to Apple or Google.',
  'mic.no-speech': 'I heard nothing. Tap the microphone and try again!',
  'mic.deaf': 'The microphone fell asleep!',
  'mic.deaf.adult': 'Close {app} completely, open it and try again. It can happen with iPadOS 27.',
  'mic.audio-capture': 'I cannot find the microphone.',
  'mic.audio-capture.adult': 'Check that the microphone is connected and switched on.',
  'mic.network': 'I need the internet to hear you.',
  'mic.language': 'I do not understand English here.',
  'mic.language.adult': 'This device has no speech recognition for English.',
  'mic.not-allowed': 'The microphone is locked!',
  'mic.not-allowed.ios': 'Open Settings › Apps › {app} and turn on Microphone. Then reload this page and tap Allow.',
  'mic.not-allowed.adult': 'Tap the icon next to the address of the page and allow the microphone.',
  'mic.service': 'I cannot hear you yet.',
  'mic.service.adult': 'This browser does not allow speech recognition.',
  'mic.service.safari': 'Open Settings › General › Keyboard and turn on Enable Dictation. Then reload this page.',
  'mic.service.ios': 'Open Settings › Apps › {app} and turn on Microphone and Speech Recognition. If you do not see them, open google.com in {app}, tap the microphone and allow it. Then come back here.',
  'mic.unknown': 'Something is wrong with the microphone.',
  'mic.unknown.adult': 'Try again in a moment.',
} });
