/* Speech recognition, shared by every game that listens.

   Two problems on iPhone and iPad shape this file:

   1. WebKit bug 321436 (iOS/iPadOS 27): only the first listening session works, the next ones hear nothing.
      https://bugs.webkit.org/show_bug.cgi?id=321436
      The workaround reported there needs both of these:
        - the device speaks a short phrase between one session and the next;
        - a session is never cut with stop() or abort(): it ends by itself.
      Here the phrase has volume 0 and is spoken early, when prepare() is called or when a session fails.
      Nobody hears it, and the microphone opens as soon as the player taps.
      The phrase also stops the other sounds of the page for a moment, so there is only one for each session,
      and never right after a good answer, when the game plays its jingle.
   2. The browser app itself (Chrome, for example) needs the microphone and speech recognition permissions
      of the iPad, on top of the permission for this site. explain() tells the two cases apart. */
(() => {
  'use strict';

  const API = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const app = /CriOS/.test(ua) ? 'Chrome' : /FxiOS/.test(ua) ? 'Firefox' : /EdgiOS/.test(ua) ? 'Edge' : 'Safari';
  const LISTEN_MS = isIOS ? 15000 : 9000;

  const sleep = ms => new Promise(ok => setTimeout(ok, ms));
  let current = null;                   // the session the game is waiting for
  let lastEnded = Promise.resolve();    // resolves when the last recognizer has really stopped
  let open = null;                      // the recognizer that is running
  let fresh = true;                     // a phrase was spoken after the last session (the first one needs none)
  let speaking = false, wanted = false;
  let phrase = Promise.resolve();       // resolves when the last silent phrase is over

  // tells the page that it can have its sound back
  const closed = () => window.dispatchEvent(new Event('mic-closed'));

  function silentPhrase() {
    return new Promise(ok => {
      const synth = window.speechSynthesis;
      if (!synth || !window.SpeechSynthesisUtterance) return ok();
      synth.cancel();                   // a phrase that never ended would block the queue
      const u = silentPhrase.keep = new SpeechSynthesisUtterance('a');   // keep a reference, or 'end' may never fire
      u.lang = 'it-IT'; u.volume = 0; u.rate = 2;
      const timer = setTimeout(() => { synth.cancel(); ok(); }, 1200);
      u.onend = u.onerror = () => { clearTimeout(timer); ok(); };
      synth.speak(u);
    });
  }

  /* Get the microphone ready before the player needs it. Call it once from a tap, because iOS allows the first
     phrase only there, and then whenever the player is about to speak. If a recognizer is still running,
     the phrase is spoken when it ends. */
  function prepare() {
    if (!isIOS || !API || speaking) return;
    if (open) wanted = true; else speak();
  }
  function speak() {
    wanted = false; speaking = true;
    phrase = silentPhrase().then(() => { speaking = false; fresh = true; closed(); });
  }

  /* Listen once. Call it from a tap. Exactly one of onHeard / onFail is called, unless cancel() comes first.
       onOpen()              the microphone is really open: speak now
       onHeard(guesses)      list of possible transcripts, best first
       onFail(code, detail)  see explain() */
  async function listen({ onOpen, onHeard, onFail }) {
    cancel();
    const me = current = {};
    const active = () => current === me;
    const finish = (fn, ...args) => {
      if (!active()) return;
      clearTimeout(me.timer);
      current = null;
      fn(...args);
    };

    const fail = (...why) => {
      if (!active()) return;
      finish(onFail, ...why);
      prepare();                        // the player will try again
    };

    if (isIOS) {
      // usually there is nothing to wait for, and the microphone opens at once
      await Promise.race([lastEnded, sleep(1500)]);
      if (active() && !fresh && !speaking) speak();
      await phrase;
      if (!active()) return;
    }

    const rec = me.rec = new API();
    rec.lang = 'it-IT'; rec.continuous = false; rec.interimResults = false; rec.maxAlternatives = 5;
    lastEnded = new Promise(ok => {
      rec.onend = () => {
        if (open === rec) open = null;
        ok();
        fail('no-speech', '');                    // after a result this does nothing
        if (open) return;                         // an old one ended late, a new one is listening
        if (wanted) speak(); else closed();
      };
    });
    // start() returns long before the device listens (2 seconds the first time on an iPad)
    rec.onaudiostart = rec.onspeechstart = () => {
      if (active() && !me.opened) { me.opened = true; onOpen(); }
    };
    rec.onresult = e => {
      const last = e.results[e.results.length - 1];
      finish(onHeard, Array.from(last, r => String(r.transcript || '')));
    };
    // On iOS a deaf session ends with 'aborted' although nobody aborted it
    rec.onerror = e => fail(e.error === 'aborted' ? 'no-speech' : e.error || 'unknown', e.message || '');
    open = rec; fresh = false;
    try { rec.start(); } catch (err) { open = null; lastEnded = Promise.resolve(); fail('start-failed', String(err && err.message || err)); return; }
    me.timer = setTimeout(() => {
      if (isIOS) fail('deaf', '');
      else try { rec.stop(); } catch { /* already stopped */ }
    }, LISTEN_MS);
  }

  // Forget the current session. On iOS the recognizer is left to end by itself (see problem 1).
  function cancel() {
    const s = current;
    current = null;
    if (!s) return;
    clearTimeout(s.timer);
    if (s.rec && !isIOS) try { s.rec.abort(); } catch { /* already stopped */ }
  }

  /* Ask for the microphone directly. This shows the permission prompts of the app and of the site.
     Call it from a tap. Returns 'granted', 'denied' or 'missing'. */
  async function askPermission() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return 'missing';
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(t => t.stop());
      return 'granted';
    } catch (err) {
      return err && err.name === 'NotFoundError' ? 'missing' : 'denied';
    }
  }

  const needsPermission = code => code === 'not-allowed' || code === 'service-not-allowed';

  // What went wrong, in Italian: `kid` for the player, `adult` for whoever holds the iPad.
  function explain(code) {
    switch (code) {
      case 'no-speech': return { kid: 'Non ho sentito. Tocca il microfono e riprova!', adult: '' };
      case 'deaf': return {
        kid: 'Il microfono si è addormentato!',
        adult: `Chiudi del tutto ${app}, riaprilo e riprova. Può succedere con iPadOS 27.` };
      case 'audio-capture': return { kid: 'Non trovo il microfono.', adult: 'Controlla che il microfono sia collegato e acceso.' };
      case 'network': return { kid: 'Serve internet per ascoltarti.', adult: '' };
      case 'language-not-supported': return { kid: "Qui non capisco l'italiano.", adult: 'Il riconoscimento vocale in italiano non è disponibile su questo dispositivo.' };
      case 'not-allowed': return {
        kid: 'Il microfono è chiuso a chiave!',
        adult: isIOS ? `Apri Impostazioni › App › ${app} e attiva Microfono. Poi ricarica questa pagina e tocca Consenti.`
                     : "Tocca l'icona accanto all'indirizzo della pagina e consenti il microfono." };
      case 'service-not-allowed': return {
        kid: 'Non riesco ancora ad ascoltarti.',
        adult: !isIOS ? 'Questo browser non permette il riconoscimento vocale.'
          : app === 'Safari' ? 'Apri Impostazioni › Generali › Tastiera e attiva Dettatura. Poi ricarica questa pagina.'
          : `Apri Impostazioni › App › ${app} e attiva Microfono e Riconoscimento vocale. Se non li vedi, apri google.it in ${app}, tocca il microfono e consenti. Poi torna qui.` };
      default: return { kid: 'Qualcosa non va con il microfono.', adult: 'Riprova tra poco.' };
    }
  }

  window.Mic = { supported: !!API, isIOS, prepare, listen, cancel, listening: () => !!current,
    running: () => !!(open || current), closed: () => Promise.race([lastEnded, sleep(1500)]),
    askPermission, needsPermission, explain };
})();
