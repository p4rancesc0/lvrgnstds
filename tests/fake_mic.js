// A microphone and a voice for the tests. They behave like an iPad with WebKit bug 321436 (see shared/mic.js): after the first session
// it is deaf until a phrase was spoken, and for ever after a session was cut. It hears `guesses`, or `answer`, or the word of the reading game.
const FAKE_MIC = () => {
  const m = window.fakeMic = { cuts: 0, sessions: 0, phrases: 0, fresh: false, error: null, answer: null, permission: 'granted', asked: 0, loud: 0, running: 0 };
  class Rec {
    start() {
      m.sessions++;
      const deaf = m.cuts > 0 || (m.sessions > 1 && !m.fresh);
      m.fresh = false; this.on = true; m.running++; m.lastStart = performance.now();
      setTimeout(() => { if (this.on && !m.error) { m.hears = true; this.onaudiostart?.(); } }, 300);
      setTimeout(() => {
        if (!this.on) return;
        if (m.error) { this.onerror?.({ error: m.error, message: 'fake' }); this.end(); return; }
        if (deaf) return;                                   // no result, no error, no end
        m.hears = false;
        const guesses = m.guesses || [m.answer ?? G.cword.toLowerCase()];
        this.onresult?.({ results: [Object.assign(guesses.map(transcript => ({ transcript })), { isFinal: true })] });
        setTimeout(() => this.end(), 60);
      }, 700);
    }
    end() { if (this.on) { this.on = false; m.running--; this.onend?.(); } }
    stop() { if (this.on) { m.cuts++; this.end(); } }
    abort() { this.stop(); }
  }
  window.SpeechRecognition = window.webkitSpeechRecognition = Rec;
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { if (u.volume !== 0) m.loud++; const quiet = !m.running; setTimeout(() => { m.phrases++; if (quiet) m.fresh = true; u.onend?.(); }, 60); } } });
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => { m.asked++; if (m.permission !== 'granted') throw Object.assign(new Error('no'), { name: 'NotAllowedError' }); return { getTracks: () => [{ stop() {} }] }; } } });
};

module.exports = { FAKE_MIC };
