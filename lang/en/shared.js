/* English: what every page needs. */
Lang.add('en', {
  name: 'English',
  locale: 'en-GB',
  speech: (navigator.languages || []).find(l => /^en-[A-Z]{2}$/.test(l)) || 'en-GB',         // an American iPad listens for American English

  // The player picks a cheer, never a gender. The first one is the default.
  cheers: {
    awesome:  { word: 'Awesome',   great: 'Fantastic!',        perfect: 'What a perfect game!' },
    welldone: { word: 'Well done', great: 'Really well done!', perfect: 'You are a champion!' },
    rock:     { word: 'You rock',  great: 'You rock!',         perfect: 'You are a superstar!' },
  },

  texts: {
    'player.nobody': 'Superstar',                 // when a game is opened directly, without a name
  },
});
