/* Drawn icons in place of the big emoji, in the look of each theme (icons/<name>_<theme>).
   The rest of the game goes on writing emoji: here they become pictures as soon as they appear in one of the PLACES.
   If a picture cannot be loaded, the emoji shows instead.
   Other pages use it too. They say on the script tag where to look and what to load: data-places=".rules i" data-names="die castle". */
'use strict';

(() => {
  const page = document.currentScript.dataset;
  const PLACES = page.places || `.home-link, .coin-spin, .coin-hello, .set-title, .set-lbl, .diff-pill .ico, #im-note, #mic-check-btn, #mic-check-out, .mic-privacy, #speed-hint, .slider-ends span,
    #hud-score, .phase-lbl, .mic-status, .mode-switch, #fb-icon, #fin-badge, #fin-stars, #fin-msg, #btn-again`;
  const GAME = { '🪙':'coin', '⭐':'star', '💪':'strong', '🏆':'trophy', '🥇':'gold', '🥈':'silver', '🌱':'easy', '⚡':'medium', '🔥':'hard',
    '⌨':'keys', '🔤':'drawn', '🎤':'mic', '🏠':'home', '👾':'invader', '⚙':'gear', '🎛':'sliders', '🔢':'cards', '📚':'books', '🗂':'folder', '⏱':'watch', '🎯':'target', '🐢':'turtle', '⏳':'hourglass',
    '👀':'eyes', '✏':'pencil', '🎉':'party', '🌟':'shine', '👍':'thumb', '😄':'grin', '🙂':'smile', '🤗':'hug', '💖':'heart', '🔄':'again', '🔓':'unlock', '🔒':'lock', '✅':'check' };
  const OTHER = { '🦊':'fox', '🎲':'die', '🏰':'castle', '💡':'bulb', '📍':'pin', '❓':'question', '↩':'back' };                                // not in this game: one look only
  const NAMES = !page.names ? GAME : Object.fromEntries(Object.entries({ ...GAME, ...OTHER }).filter(([, name]) => page.names.split(' ').includes(name)));
  const EMOJI = new RegExp(`(${Object.keys(NAMES).join('|')})\\ufe0f?`, 'u');           // some emoji carry an invisible sign after them
  const theme = document.documentElement.dataset.theme || 'original';
  const type = theme === 'neon-arcade' || theme === 'gameboy' ? 'png' : 'webp';
  const here = new URL(document.currentScript.src), version = here.search;     // the pictures are next to this file, not to the page

  // loaded now, so that nothing pops in late during the game
  const pictures = {};
  for(const [emoji, name] of Object.entries(NAMES)){
    const img = new Image();
    img.className = 'icon'; img.alt = emoji; img.decoding = 'sync'; img.draggable = false;
    img.onerror = () => { delete pictures[emoji]; document.querySelectorAll(`img.icon[alt^="${emoji}"]`).forEach(i => i.replaceWith(i.alt)); };
    img.src = new URL(`icons/${name}_${theme}.${type}${version}`, here).href;
    pictures[emoji] = img;
  }

  function draw(place){
    const texts = [], walk = document.createTreeWalker(place, NodeFilter.SHOW_TEXT);
    while(walk.nextNode()) texts.push(walk.currentNode);
    for(let text of texts){
      for(let found; (found = EMOJI.exec(text.data)) && pictures[found[1]]; ){
        const emoji = text.splitText(found.index);
        text = emoji.splitText(found[0].length);
        const img = pictures[found[1]].cloneNode(); img.alt = found[0];
        emoji.replaceWith(img);
      }
    }
  }
  document.querySelectorAll(PLACES).forEach(place => {
    draw(place);
    new MutationObserver(() => draw(place)).observe(place, { childList:true, characterData:true, subtree:true });
  });
})();
