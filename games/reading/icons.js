/* Drawn icons in place of the big emoji, in the look of each theme (icons/<name>_<theme>).
   The rest of the game goes on writing emoji: here they become pictures as soon as they appear in one of the PLACES.
   If a picture cannot be loaded, the emoji shows instead. */
'use strict';

(() => {
  const PLACES = '.coin-spin, .diff-pill .ico, #hud-score, #fb-icon, #fin-badge, #fin-stars';
  const NAMES = { '🪙':'coin', '⭐':'star', '💪':'strong', '🏆':'trophy', '🥇':'gold', '🥈':'silver', '🌱':'easy', '⚡':'medium', '🔥':'hard' };
  const EMOJI = new RegExp(Object.keys(NAMES).join('|'), 'u');
  const theme = document.documentElement.dataset.theme;
  const type = theme === 'neon-arcade' || theme === 'gameboy' ? 'png' : 'webp';
  const here = new URL(document.currentScript.src), version = here.search;     // the pictures are next to this file, not to the page

  // loaded now, so that nothing pops in late during the game
  const pictures = {};
  for(const [emoji, name] of Object.entries(NAMES)){
    const img = new Image();
    img.className = 'icon'; img.alt = emoji; img.decoding = 'sync'; img.draggable = false;
    img.onerror = () => { delete pictures[emoji]; document.querySelectorAll(`img.icon[alt="${emoji}"]`).forEach(i => i.replaceWith(emoji)); };
    img.src = new URL(`icons/${name}_${theme}.${type}${version}`, here).href;
    pictures[emoji] = img;
  }

  function draw(place){
    const texts = [], walk = document.createTreeWalker(place, NodeFilter.SHOW_TEXT);
    while(walk.nextNode()) texts.push(walk.currentNode);
    for(let text of texts){
      for(let found; (found = EMOJI.exec(text.data)) && pictures[found[0]]; ){
        const emoji = text.splitText(found.index);
        text = emoji.splitText(found[0].length);
        emoji.replaceWith(pictures[found[0]].cloneNode());
      }
    }
  }
  document.querySelectorAll(PLACES).forEach(place => {
    draw(place);
    new MutationObserver(() => draw(place)).observe(place, { childList:true, characterData:true, subtree:true });
  });
})();
