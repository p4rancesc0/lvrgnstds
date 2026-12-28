/* Writes down what the browser really does while it listens: every event of the recognizer and of the silent phrase, with its time.
   Only for the microphone test. It must load before shared/mic.js, which stays as it is. */
const Watch = (() => {
  'use strict';

  const EVENTS = ['start', 'audiostart', 'soundstart', 'speechstart', 'speechend', 'soundend', 'audioend', 'result', 'nomatch', 'error', 'end'];
  let log = [], tap = 0;
  const note = (name, more) => log.push([name + (more ? ` ${more}` : ''), performance.now()]);

  const API = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (API) {
    let count = 0;
    const Watched = function () {
      const r = new API(), id = ++count;                            // the number tells an old session that ends late from the new one
      for (const e of EVENTS) r.addEventListener(e, x => note(`${e}#${id}`, e === 'error' ? x.error : ''));
      return r;
    };
    Watched.available = API.available;                              // or shared/mic-start.js would think that this is an old browser
    window.SpeechRecognition = window.webkitSpeechRecognition = Watched;
  }
  const synth = window.speechSynthesis;
  if (synth) try {
    const speak = synth.speak.bind(synth);
    synth.speak = u => { note('phrase'); for (const e of ['end', 'error']) u.addEventListener(e, x => note(`phrase-${e}`, x.error)); speak(u); };
  } catch { /* the test works without these times */ }

  return {
    tapped() { tap = performance.now(); note('tap'); },
    // did the device notice a voice after the last tap?
    voice: () => log.some(([name, t]) => t >= tap && /^(sound|speech)start/.test(name)),
    // everything since the last call, in milliseconds from the tap
    take() { const l = log.map(([name, t]) => `${name} ${Math.round(t - tap)}`).join(', '); log = []; return l; },
  };
})();
