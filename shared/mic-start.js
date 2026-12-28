/* Short words in Chrome on a computer.

   Chrome closes a listening session very soon after a voice. When somebody waits a second and then says a word as short as PAD,
   it often answers nothing at all, although it heard the voice. The same word at the very start of a session is understood.
   So this file starts the session when the voice begins, and lets the sound arrive a few tenths of a second later: for Chrome,
   every word is at the start. The sound waits in the memory of the page for that moment only. It is never kept.

   It behaves like the recognizer of the browser, and shared/mic.js uses it in its place. Phones, iPads and browsers that
   cannot recognise a sound given by the page do not have it: there nothing changes. */
(() => {
  'use strict';

  const API = window.SpeechRecognition || window.webkitSpeechRecognition;
  const device = navigator.userAgentData;
  // available() came to Chrome after start(track), so who has the first also has the second
  if (!API || typeof API.available !== 'function' || !device || device.mobile || !window.AudioContext || !navigator.mediaDevices) return;

  const LEAD = .2;            // seconds of silence that Chrome hears before the word
  const SOFT = .06;           // a word begins a little before it is loud
  const WAIT = 5;             // the longest delay: the time that Chrome may need to open
  const QUIET = 1.3;          // so long after the word, Chrome must have understood
  const WORD = .12;           // a sound that is shorter is a click or a knock, not a word
  const EVERY = 15;           // ms between two looks at the sound

  let ctx = null;

  class RecognitionFromTheStart extends EventTarget {
    lang = ''; continuous = false; interimResults = false; maxAlternatives = 1;

    #fire(name, data) {
      const e = Object.assign(new Event(name), data);
      this[`on${name}`]?.(e);
      this.dispatchEvent(e);
    }

    start() { this.#open().catch(err => this.#over(err.name === 'NotFoundError' ? 'audio-capture' : 'not-allowed', err.message)); }

    async #open() {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (this.done) return this.#release();
      ctx ||= new AudioContext();
      await ctx.resume();
      if (this.done) return this.#release();
      this.source = ctx.createMediaStreamSource(this.stream);
      this.meter = new AnalyserNode(ctx, { fftSize: 1024 });
      this.delay = new DelayNode(ctx, { maxDelayTime: WAIT, delayTime: WAIT });
      this.out = ctx.createMediaStreamDestination();
      this.source.connect(this.meter);
      this.source.connect(this.delay).connect(this.out);
      this.wave = new Float32Array(this.meter.fftSize);
      this.floor = .01;
      this.looking = setInterval(() => this.#look(), EVERY);
    }

    // how loud is it now?
    #look() {
      this.meter.getFloatTimeDomainData(this.wave);
      const loud = Math.sqrt(this.wave.reduce((sum, x) => sum + x * x, 0) / this.wave.length), now = ctx.currentTime;
      if (!loud) return;                                          // the microphone gives nothing yet
      if (!this.opened) { this.opened = true; this.#fire('audiostart'); }
      this.floor = Math.min(loud, this.floor * 1.002);            // the noise of the room
      const voice = loud > Math.max(.006, this.floor * 3);
      if (!this.rec) {
        if (!voice) this.since = null;
        else if (!this.since) this.since = now;
        else this.#recognise();
      } else if (voice) this.last = now;
      else if (this.shift && now > this.last + this.shift + QUIET) this.#enough();
    }

    #recognise() {
      const begin = this.since - SOFT, rec = this.rec = new API();
      this.last = this.since; this.shift = this.asked = this.part = null;
      Object.assign(rec, { lang: this.lang, continuous: false, interimResults: true, maxAlternatives: this.maxAlternatives });
      rec.onaudiostart = () => {
        this.shift = Math.min(WAIT, Math.max(0, ctx.currentTime + LEAD - begin));
        this.delay.delayTime.value = this.shift;
      };
      rec.onresult = e => {
        const last = e.results[e.results.length - 1];
        if (!Array.from(last).some(r => r.transcript.trim())) return;
        this.part = e.results;                                    // sometimes the final result never comes
        if (last.isFinal) this.#answer();
      };
      rec.onerror = e => { if (!['no-speech', 'aborted'].includes(e.error)) this.#over(e.error, e.message); };
      rec.onend = () => {
        if (this.done) return;
        if (this.part) return this.#answer();
        if (this.last - this.since > WORD || this.stopped) return this.#over();
        this.rec = this.since = null; this.delay.delayTime.value = WAIT;       // it was only a noise: listen again
      };
      this.#fire('speechstart');
      rec.start(this.out.stream.getAudioTracks()[0]);
    }

    #enough() { if (!this.asked) { this.asked = true; this.rec.stop(); } }
    #answer() { if (!this.done) { this.#fire('result', { results: this.part }); this.#over(); } }

    #over(error, message) {
      if (this.done) return;
      this.done = true;
      this.#release();
      if (error) this.#fire('error', { error, message });
      this.#fire('end');
    }

    #release() {
      clearInterval(this.looking);
      this.stream?.getTracks().forEach(t => t.stop());
      this.source?.disconnect(); this.delay?.disconnect();
    }

    stop() {
      this.stopped = true;
      if (this.rec) this.#enough(); else this.#over();
    }
    abort() {
      const rec = this.rec;
      this.#over();
      try { rec?.abort(); } catch { /* already stopped */ }
    }
  }

  window.RecognitionFromTheStart = RecognitionFromTheStart;
})();
