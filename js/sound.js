/*
 * Optional sound effects, made on the spot with WebAudio (no sound files).
 * Off by default; the toggle is saved in this browser. Purely cosmetic.
 */
(function (root) {
  "use strict";
  let ctx = null, on = false;

  function audio() {
    if (!on) return null;
    try {
      if (!ctx) ctx = new (root.AudioContext || root.webkitAudioContext)();
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }
  /** One short tone: frequency (Hz), length (s), wave type, volume, start delay (s), slide to frequency. */
  function tone(freq, len, type = "sine", vol = 0.08, delay = 0, to = null) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + delay;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(a.destination);
    o.start(t); o.stop(t + len + 0.02);
  }

  const Sound = {
    get on() { return on; },
    set(v) { on = !!v; if (on) audio(); },
    tick() { tone(1400, 0.03, "triangle", 0.035); },
    thud() { tone(140, 0.12, "sine", 0.18, 0, 70); },
    streak() { tone(660, 0.09, "triangle", 0.07); tone(990, 0.12, "triangle", 0.07, 0.08); },
    danger() { tone(98, 0.22, "sawtooth", 0.05); tone(92, 0.3, "sawtooth", 0.05, 0.28); },
    win() { [523, 659, 784, 1046].forEach((f, n) => tone(f, 0.14, "triangle", 0.07, n * 0.09)); },
    lose() { tone(330, 0.25, "triangle", 0.08, 0, 160); tone(160, 0.35, "triangle", 0.08, 0.22, 90); },
  };
  root.TypingSound = Sound;
})(typeof globalThis !== "undefined" ? globalThis : this);
